import { prisma } from "../db.js";
import { montarRelatorio, podeVerRelatorio, hojeEmBrasilia } from "./relatorios.js";
import { planoInfo } from "../middlewares/planoMiddleware.js";
import { emailRelatorioAgendado } from "./emailTemplates.js";
import { sendEmail } from "./notificationService.js";

/* Relatório por e-mail, de tempo em tempo, para quem pediu.

   Diferente dos outros agendadores, este não precisa de variável para ligar nem
   de instância única: cada envio é TOMADO antes de sair (o `updateMany` com a
   data antiga na condição), então duas instâncias não mandam o mesmo. */

export const FREQUENCIAS = ["DIARIO", "SEMANAL", "MENSAL"];
const DIA_MS = 864e5;

/** A próxima vez depois de `agora`: amanhã, a próxima segunda ou o próximo dia 1. */
export function proximaVez(frequencia, hora, agora = new Date()) {
  const hoje = hojeEmBrasilia(agora);
  const em = (dia) => new Date(`${dia}T${String(hora).padStart(2, "0")}:00:00-03:00`);
  let dia = new Date(hoje); // meia-noite UTC do dia de Brasília: só para somar dias
  const serve = () => frequencia === "DIARIO" || (frequencia === "SEMANAL" ? dia.getUTCDay() === 1 : dia.getUTCDate() === 1);
  while (!serve() || em(dia.toISOString().slice(0, 10)) <= agora) dia = new Date(dia.getTime() + DIA_MS);
  return em(dia.toISOString().slice(0, 10));
}

/** O período que cada envio cobre: sempre fechado, terminando ontem. */
export function periodoDoEnvio(frequencia, agora = new Date()) {
  const hoje = new Date(hojeEmBrasilia(agora));
  const iso = (d) => d.toISOString().slice(0, 10);
  const ontem = new Date(hoje.getTime() - DIA_MS);
  if (frequencia === "DIARIO") return { de: iso(ontem), ate: iso(ontem) };
  if (frequencia === "SEMANAL") return { de: iso(new Date(hoje.getTime() - 7 * DIA_MS)), ate: iso(ontem) };
  return { de: iso(new Date(Date.UTC(ontem.getUTCFullYear(), ontem.getUTCMonth(), 1))), ate: iso(ontem) };
}

export async function enviarAgendados(agora = new Date()) {
  const vencidos = await prisma.relatorioAgendado.findMany({
    where: { ativo: true, proximoEm: { lte: agora } },
    include: { usuario: { include: { cargo: true } }, tenant: true },
    orderBy: { proximoEm: "asc" },
    take: 200,
  });
  const resultado = { enviados: 0, falhas: 0 };
  for (const a of vencidos) {
    const tomado = await prisma.relatorioAgendado.updateMany({
      where: { id: a.id, proximoEm: a.proximoEm },
      data: { proximoEm: proximaVez(a.frequencia, a.hora, agora) },
    });
    if (!tomado.count) continue;
    let erro = null;
    try {
      if (!a.usuario.ativo || !a.tenant.ativo) erro = "Acesso desativado.";
      else if (!a.usuario.email) erro = "Seu usuário não tem e-mail cadastrado.";
      else if (!a.usuario.cargo.exportarDados || !podeVerRelatorio(a.relatorio, a.usuario.cargo) || planoInfo(a.tenant.plano).nivel < 1) erro = "Seu cargo ou plano não abre mais este relatório.";
      else {
        const periodo = periodoDoEnvio(a.frequencia, agora);
        const relatorio = await montarRelatorio(a.relatorio, a.tenant, periodo);
        const envio = await sendEmail({ to: a.usuario.email, ...emailRelatorioAgendado({ nome: a.usuario.nome, imobiliaria: a.tenant.name, relatorio, periodo, base: process.env.APP_URL || "" }) });
        if (envio?.status === "failed") erro = "O e-mail não saiu. Tentaremos no próximo horário.";
      }
    } catch (e) {
      console.error(`[relatorio-agendado] ${a.id}:`, e);
      erro = "Não consegui montar o relatório. Tentaremos no próximo horário.";
    }
    resultado[erro ? "falhas" : "enviados"] += 1;
    await prisma.relatorioAgendado.updateMany({ where: { id: a.id }, data: { ultimoErro: erro, ...(erro ? {} : { ultimoEm: agora }) } });
  }
  return resultado;
}

export function iniciarRelatoriosAgendados() {
  const rodar = () => enviarAgendados().then(
    (r) => { if (r.enviados || r.falhas) console.log(`[relatorio-agendado] ${r.enviados} enviado(s), ${r.falhas} falha(s).`); },
    (e) => console.error("[relatorio-agendado] falhou:", e.message),
  );
  setTimeout(rodar, 60_000).unref();
  setInterval(rodar, 10 * 60_000).unref();
}
