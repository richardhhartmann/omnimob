import crypto from "node:crypto";
import { prisma } from "../db.js";

/* Aviso de lead novo no navegador (Web Push), mesmo com o painel fechado.

   O aviso vai SEM conteúdo: quem escreve "Você recebeu um lead novo" é o
   service worker. Assim nome e telefone de cliente nunca passam pelos servidores
   do Google e da Mozilla, e não é preciso cifrar corpo nenhum — só assinar o
   pedido (VAPID), que o `crypto` do Node faz.

   Sem `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY` a opção não aparece na tela.
   Gerar o par: `npm run vapid`. */

/* O endereço vem do navegador da pessoa: sem esta lista, qualquer um mandaria o
   servidor chamar um endereço interno. */
const SERVICOS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/;

export const chavePublica = () => (process.env.VAPID_PRIVATE_KEY && process.env.VAPID_PUBLIC_KEY) || null;

export function enderecoValido(endpoint) {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && !u.port && SERVICOS.test(u.hostname) && endpoint.length <= 1000;
  } catch { return false; }
}

const b64 = (v) => Buffer.from(v).toString("base64url");

export function autorizacao(endpoint, agora = Date.now()) {
  const publica = Buffer.from(process.env.VAPID_PUBLIC_KEY, "base64url");
  const chave = crypto.createPrivateKey({ format: "jwk", key: {
    kty: "EC", crv: "P-256", d: process.env.VAPID_PRIVATE_KEY, x: b64(publica.subarray(1, 33)), y: b64(publica.subarray(33, 65)),
  } });
  const corpo = `${b64(JSON.stringify({ typ: "JWT", alg: "ES256" }))}.${b64(JSON.stringify({
    aud: new URL(endpoint).origin, exp: Math.floor(agora / 1000) + 12 * 3600, sub: process.env.APP_URL || "https://omnimob.app",
  }))}`;
  const assinatura = crypto.sign("sha256", Buffer.from(corpo), { key: chave, dsaEncoding: "ieee-p1363" });
  return `vapid t=${corpo}.${b64(assinatura)}, k=${process.env.VAPID_PUBLIC_KEY}`;
}

/** Avisa quem vai atender: o responsável, ou toda a equipe que vê leads quando
 *  ele caiu na caixa comum. Nunca lança. */
export async function avisarLeadNovo(tenantId, leadId) {
  // Sem id, o Prisma ignoraria o filtro e acharia um lead qualquer da imobiliária.
  if (!chavePublica() || !leadId) return;
  try {
    const lead = await prisma.propertyLead.findFirst({ where: { id: leadId, tenantId }, select: { responsavelId: true } });
    if (!lead) return;
    const inscricoes = await prisma.inscricaoPush.findMany({
      where: { usuario: { tenantId, ativo: true, cargo: { verRelatorios: true }, ...(lead.responsavelId ? { id: lead.responsavelId } : {}) } },
      take: 200,
    });
    await Promise.all(inscricoes.map(async ({ id, endpoint }) => {
      const r = await fetch(endpoint, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(10_000),
        headers: { TTL: "86400", Urgency: "high", Authorization: autorizacao(endpoint) },
      }).catch(() => null);
      // O navegador desinstalou ou recusou: o endereço não volta a valer.
      if (r && [404, 410].includes(r.status)) await prisma.inscricaoPush.deleteMany({ where: { id } });
    }));
  } catch (erro) { console.error("[aviso no navegador]", erro.message); }
}
