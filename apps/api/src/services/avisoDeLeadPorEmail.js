import { prisma } from "../db.js";
import { emailLeadNovo } from "./emailTemplates.js";
import { emailDoUsuario, sendEmail } from "./notificationService.js";

/* O e-mail de lead novo: para a imobiliária e para o corretor que ficou com ele.

   Recebe o corpo do evento `lead.criado`, e não só o id: a captação de portal sem
   imóvel reconhecido não grava lead (abre só o negócio, ou nem isso), e aí o
   contato existe apenas ali. Quem atende precisa receber do mesmo jeito. */

const responsavel = { select: { nome: true, email: true, googleEmail: true, ativo: true } };

/** Monta destinatários e texto. `null` quando não há para quem mandar. */
export async function montarAvisoDeLead(tenantId, dados = {}) {
  const leadId = dados.id || dados.leadId;
  const [tenant, lead, negocio] = await Promise.all([
    prisma.tenant.findFirst({
      where: { id: tenantId, ativo: true, statusPagamento: { not: "CANCELADO" } },
      select: { name: true, email: true },
    }),
    leadId
      ? prisma.propertyLead.findFirst({
          where: { id: leadId, tenantId },
          select: { name: true, email: true, phone: true, message: true, property: { select: { title: true } }, responsavel },
        })
      : null,
    !leadId && dados.negocioId
      ? prisma.negocio.findFirst({ where: { id: dados.negocioId, tenantId }, select: { responsavel } })
      : null,
  ]);
  if (!tenant) return null;

  const dono = lead?.responsavel || negocio?.responsavel;
  const to = [...new Set([tenant.email, dono?.ativo ? emailDoUsuario(dono) : null].filter(Boolean))];
  if (!to.length) return null;

  return {
    to,
    ...emailLeadNovo({
      imobiliaria: tenant.name,
      nome: lead?.name || dados.nome,
      telefone: lead?.phone || dados.telefone,
      email: lead?.email || dados.email,
      mensagem: lead?.message || dados.mensagem,
      imovel: lead?.property?.title,
      responsavel: dono?.nome,
      base: process.env.APP_URL,
    }),
  };
}

/** Disparado e esquecido por `emitir`. Nunca lança: o lead já está gravado. */
export async function avisarLeadPorEmail(tenantId, dados) {
  try {
    const aviso = await montarAvisoDeLead(tenantId, dados);
    if (aviso) await sendEmail(aviso);
  } catch (erro) { console.error("[aviso de lead por e-mail]", erro.message); }
}
