import { prisma } from "../db.js";
import { emailDoUsuario, sendEmail } from "./notificationService.js";
import {
  emailCancelamento, emailCompromissoMarcado, emailLeadRepassado, emailPagamentoRecebido, emailPagamentoRecusado, emailSenhaAlterada,
} from "./emailTemplates.js";

/* Os e-mails que saem na hora de um acontecimento. Nenhum deles lança nem é
   aguardado: quem pagou, cancelou ou trocou a senha já teve a resposta. Os que
   dependem do relógio moram em `emailsAgendados.js`. */

export const baseDoPainel = () => process.env.APP_URL || "";

/**
 * Toma o envio no banco ANTES de mandar: o webhook que chega três vezes, ou duas
 * instâncias na mesma rodada, mandam um e-mail só. Falhou de sair, a marca é
 * devolvida e a próxima chamada tenta de novo.
 */
export async function enviarUmaVez(tenantId, chave, to, montar) {
  if (!to) return false;
  const { count } = await prisma.emailAutomatico.createMany({ data: [{ tenantId, chave }], skipDuplicates: true });
  if (!count) return false;
  let saiu = false;
  try {
    saiu = (await sendEmail({ to, ...montar() }))?.status !== "failed";
  } finally {
    if (!saiu) await prisma.emailAutomatico.deleteMany({ where: { tenantId, chave } });
  }
  return saiu;
}

const semDerrubar = (nome, fn) => async (...args) => {
  try { return await fn(...args); } catch (erro) { console.error(`[email] ${nome}:`, erro.message); return false; }
};

const imobiliaria = (id) => prisma.tenant.findUnique({ where: { id }, select: { id: true, name: true, email: true } });

/* Só o que acabou de cair. Reprocessar uma fatura antiga não é "recebemos o seu
   pagamento", e a cortesia dada à mão não é pagamento. */
const RECENTE_MS = 3 * 86400000;

export const avisarPagamento = semDerrubar("pagamento recebido", async (p) => {
  if (!p || p.status !== "PAGO" || p.provedor === "MANUAL" || Date.now() - p.pagoEm.getTime() > RECENTE_MS) return false;
  const tenant = await imobiliaria(p.tenantId);
  return enviarUmaVez(tenant.id, `pagamento:${p.id}`, tenant.email, () => emailPagamentoRecebido({ ...p, imobiliaria: tenant.name, base: baseDoPainel() }));
});

export const avisarPagamentoRecusado = semDerrubar("pagamento recusado", async (tenantId, { faturaId, valor }) => {
  const tenant = await imobiliaria(tenantId);
  return enviarUmaVez(tenantId, `recusado:${faturaId}`, tenant.email, () => emailPagamentoRecusado({ imobiliaria: tenant.name, valor, base: baseDoPainel() }));
});

export const avisarCancelamento = semDerrubar("cancelamento", async (tenantId, validoAte) => {
  const tenant = await imobiliaria(tenantId);
  const ate = validoAte ? new Date(validoAte) : null;
  return enviarUmaVez(tenantId, `cancelamento:${ate ? ate.toISOString().slice(0, 10) : "sem-data"}`, tenant.email, () => emailCancelamento({ imobiliaria: tenant.name, validoAte: ate, base: baseDoPainel() }));
});

/** `usuario` vem com `tenant`. Quem está criando a primeira senha não é avisado. */
export const avisarSenhaAlterada = semDerrubar("senha alterada", async (usuario) => {
  const to = emailDoUsuario(usuario);
  return to ? sendEmail({ to, ...emailSenhaAlterada({ nome: usuario.nome, imobiliaria: usuario.tenant?.name, base: baseDoPainel() }) }) : false;
});

const DESTINO = { nome: true, email: true, googleEmail: true, ativo: true };

/** Quem passou o lead para si mesmo não precisa de aviso: a rota nem chama. */
export const avisarLeadRepassado = semDerrubar("lead repassado", async ({ lead, responsavelId, quem }) => {
  const pessoa = await prisma.usuario.findFirst({ where: { id: responsavelId, tenantId: lead.tenantId }, select: DESTINO });
  const to = pessoa?.ativo && emailDoUsuario(pessoa);
  return to ? sendEmail({ to, ...emailLeadRepassado({ nome: pessoa.nome, quem, lead, imovel: lead.property?.title, base: baseDoPainel() }) }) : false;
});

export const avisarCompromisso = semDerrubar("compromisso marcado", async ({ compromisso, quem }) => {
  if (compromisso.status !== "MARCADO" || compromisso.fim < new Date()) return false;
  const pessoa = await prisma.usuario.findFirst({ where: { id: compromisso.usuarioId, tenantId: compromisso.tenantId }, select: DESTINO });
  const to = pessoa?.ativo && emailDoUsuario(pessoa);
  return to ? sendEmail({ to, ...emailCompromissoMarcado({ nome: pessoa.nome, quem, compromisso, base: baseDoPainel() }) }) : false;
});
