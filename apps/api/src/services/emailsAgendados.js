import { Prisma } from "@prisma/client";
import { prisma } from "../db.js";
import { enderecoDaVitrine } from "./dominioService.js";
import { emailDoUsuario } from "./notificationService.js";
import { hojeEmBrasilia } from "./relatorios.js";
import { slugsProtegidos } from "./tenantProtegido.js";
import { acessoAte, diasDeGraca } from "./trialService.js";
import { dataLocal, diasAte } from "./avisoVencimento.js";
import { baseDoPainel, enviarUmaVez } from "./avisosPorEmail.js";
import { emailAgendaDoDia, emailContasDaSemana, emailPlanoVencido, emailPrimeiroImovel, emailTesteAcabando, emailUltimoAviso } from "./emailTemplates.js";

/* Os e-mails que dependem do relógio. Uma rodada a cada meia hora, sem variável
   para ligar nem trava de instância: cada envio é tomado no banco
   (`enviarUmaVez`), como nos relatórios agendados. */

const DIA_MS = 86400000;
const DIAS_ANTES_DO_FIM = 3;
const DIAS_ANTES_DE_APAGAR = 7;
/* O resumo é da manhã: a API que ficou fora até o almoço não manda "bom dia" à tarde. */
const MANHA = [7, 11];

const horaEmBrasilia = (agora) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", hour12: false }).format(agora));

async function testeAcabando({ agora, tenant, mandar }) {
  const lista = await prisma.tenant.findMany({
    where: { ...tenant, statusPagamento: "TRIAL", proximoVencimento: { gt: agora, lt: new Date(agora.getTime() + (DIAS_ANTES_DO_FIM + 1) * DIA_MS) } },
    select: { id: true, name: true, email: true, proximoVencimento: true, _count: { select: { properties: true } } },
  });
  for (const t of lista) {
    const dias = diasAte(t.proximoVencimento, agora);
    if (dias > DIAS_ANTES_DO_FIM) continue;
    await mandar(t.id, `teste-acabando:${dataLocal(t.proximoVencimento)}`, t.email, () => emailTesteAcabando({
      imobiliaria: t.name, dias, vence: t.proximoVencimento, imoveis: t._count.properties, diasGuardados: diasDeGraca("TRIAL"), base: baseDoPainel(),
    }));
  }
}

async function primeiroImovel({ agora, tenant, mandar }) {
  const lista = await prisma.tenant.findMany({
    where: { ...tenant, statusPagamento: "TRIAL", properties: { none: {} }, createdAt: { gt: new Date(agora.getTime() - 5 * DIA_MS), lt: new Date(agora.getTime() - 2 * DIA_MS) } },
  });
  for (const t of lista) {
    await mandar(t.id, "primeiro-imovel", t.email, () => emailPrimeiroImovel({ imobiliaria: t.name, base: baseDoPainel(), urlVitrine: enderecoDaVitrine(t, baseDoPainel()) }));
  }
}

/** O Pix que ninguém renovou: no dia seguinte ao vencimento e na véspera do último dia de acesso. */
async function planoVencido({ agora, tenant, mandar }) {
  const lista = await prisma.tenant.findMany({
    where: { ...tenant, statusPagamento: "EM_DIA", proximoVencimento: { lt: agora } },
    select: { id: true, name: true, email: true, statusPagamento: true, proximoVencimento: true, assinaturaId: true, cobrancaProvedor: true },
  });
  for (const t of lista) {
    const ate = acessoAte(t);
    const dias = ate && diasAte(ate, agora);
    if (ate === null || dias < 0 || diasAte(t.proximoVencimento, agora) >= 0) continue;
    await mandar(t.id, `plano-vencido:${dataLocal(t.proximoVencimento)}:${dias <= 1 ? "fim" : "inicio"}`, t.email, () => emailPlanoVencido({
      imobiliaria: t.name, vence: t.proximoVencimento, acessoAte: ate, base: baseDoPainel(),
    }));
  }
}

/** A mesma data que a faxina obedece: da suspensão, mais o prazo de graça. */
async function ultimoAviso({ agora, tenant, mandar }) {
  const lista = await prisma.tenant.findMany({
    where: { ...tenant, ativo: false, statusPagamento: { in: ["TRIAL", "ATRASADO"] }, suspensoEm: { not: null } },
    select: { id: true, name: true, email: true, statusPagamento: true, suspensoEm: true },
  });
  for (const t of lista) {
    const removidoEm = new Date(t.suspensoEm.getTime() + diasDeGraca(t.statusPagamento) * DIA_MS);
    const dias = diasAte(removidoEm, agora);
    if (dias < 1 || dias > DIAS_ANTES_DE_APAGAR) continue;
    await mandar(t.id, `remocao:${dataLocal(removidoEm)}`, t.email, () => emailUltimoAviso({ imobiliaria: t.name, dias, removidoEm, base: baseDoPainel() }));
  }
}

const EM_USO = { ativo: true, statusPagamento: { not: "CANCELADO" } };

async function agendaDoDia({ hoje, tenant, mandar }) {
  const inicio = new Date(`${hoje}T00:00:00-03:00`);
  const compromissos = await prisma.compromisso.findMany({
    where: { status: "MARCADO", inicio: { gte: inicio, lt: new Date(inicio.getTime() + DIA_MS) }, usuario: { ativo: true }, tenant: { ...tenant, ...EM_USO } },
    include: {
      usuario: { select: { id: true, nome: true, email: true, googleEmail: true } }, tenant: { select: { name: true } },
      cliente: { select: { nome: true } }, lead: { select: { name: true } }, property: { select: { title: true, address: true } },
    },
    orderBy: { inicio: "asc" },
  });
  const porPessoa = new Map();
  for (const c of compromissos) porPessoa.set(c.usuarioId, [...(porPessoa.get(c.usuarioId) || []), c]);
  for (const [usuarioId, dela] of porPessoa) {
    const { usuario, tenant: t, tenantId } = dela[0];
    await mandar(tenantId, `agenda:${usuarioId}:${hoje}`, emailDoUsuario(usuario), () => emailAgendaDoDia({ nome: usuario.nome, imobiliaria: t.name, compromissos: dela, base: baseDoPainel() }));
  }
}

/** Vai só para quem o cargo deixa ver o financeiro, e não para o e-mail da imobiliária. */
async function contasDaSemana({ hoje, tenant, mandar }) {
  const ate = new Date(new Date(hoje).getTime() + 6 * DIA_MS);
  const lista = await prisma.tenant.findMany({
    where: { ...tenant, ...EM_USO, lancamentos: { some: { pagoEm: null, vencimento: { lte: ate } } } },
    select: {
      id: true, name: true,
      lancamentos: { where: { pagoEm: null, vencimento: { lte: ate } }, orderBy: { vencimento: "asc" }, select: { tipo: true, valor: true, vencimento: true, descricao: true } },
      usuarios: { where: { ativo: true, cargo: { gerenciarFinanceiro: true } }, select: { id: true, email: true, googleEmail: true } },
    },
  });
  for (const t of lista) {
    const totais = { PAGAR: new Prisma.Decimal(0), RECEBER: new Prisma.Decimal(0) };
    for (const c of t.lancamentos) totais[c.tipo] = totais[c.tipo].plus(c.valor);
    for (const u of t.usuarios) {
      await mandar(t.id, `contas:${u.id}:${hoje}`, emailDoUsuario(u), () => emailContasDaSemana({ imobiliaria: t.name, contas: t.lancamentos, hoje, totais, base: baseDoPainel() }));
    }
  }
}

/**
 * Uma rodada. `somenteIds` é do teste, que divide o banco com outras suítes.
 * @returns {Promise<{tenantId: string, chave: string, to: string}[]>} o que saiu
 */
export async function enviarEmailsAgendados({ agora = new Date(), somenteIds } = {}) {
  const enviados = [];
  const mandar = async (tenantId, chave, to, montar) => {
    try {
      if (await enviarUmaVez(tenantId, chave, to, montar)) enviados.push({ tenantId, chave, to });
    } catch (erro) { console.error(`[emails-agendados] ${chave}:`, erro.message); }
  };
  const hoje = hojeEmBrasilia(agora);
  const tenant = { slug: { notIn: slugsProtegidos() }, ...(somenteIds ? { id: { in: somenteIds } } : {}) };
  const contexto = { agora, hoje, mandar, tenant };

  const hora = horaEmBrasilia(agora);
  const deManha = hora >= MANHA[0] && hora < MANHA[1];
  /* De dia: ninguém lê bem "seus dados serão apagados" às três da manhã. */
  const deDia = hora >= 8 && hora < 20;
  const segunda = new Date(hoje).getUTCDay() === 1;
  const rodada = [
    ...(deDia ? [(c) => testeAcabando({ ...c, tenant: { ...tenant, ativo: true } }), (c) => primeiroImovel({ ...c, tenant: { ...tenant, ativo: true } }), (c) => planoVencido({ ...c, tenant: { ...tenant, ativo: true } }), ultimoAviso] : []),
    ...(deManha ? [agendaDoDia] : []),
    ...(deManha && segunda ? [contasDaSemana] : []),
  ];
  for (const envio of rodada) {
    try { await envio(contexto); } catch (erro) { console.error(`[emails-agendados] ${envio.name || "rodada"}:`, erro.message); }
  }
  if (!somenteIds) await prisma.emailAutomatico.deleteMany({ where: { criadoEm: { lt: new Date(agora.getTime() - 120 * DIA_MS) } } });
  return enviados;
}

export function iniciarEmailsAgendados() {
  const rodar = () => enviarEmailsAgendados().then(
    (r) => { if (r.length) console.log(`[emails-agendados] ${r.length} enviado(s).`); },
    (e) => console.error("[emails-agendados] falhou:", e.message),
  );
  setTimeout(rodar, 150_000).unref();
  setInterval(rodar, 30 * 60_000).unref();
}
