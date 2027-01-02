import test, { after } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import express from "express";

/* ── O que esta suíte guarda ─────────────────────────────────────────────────

   Quem TROCA de forma de pagamento. Cartão e Pix moram em provedores que não se
   conhecem, e cada defeito aqui é dinheiro: cobrar duas vezes, esconder o botão
   de cancelar de quem está sendo cobrado, ou trancar fora quem acabou de pagar.

   O Stripe e o Mercado Pago são simulados; o banco e as rotas são de verdade.
   ────────────────────────────────────────────────────────────────────────── */

process.env.STRIPE_SECRET_KEY = "sk_test_falsa";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_teste";
process.env.STRIPE_PRICE_BASIC = "price_basico";
process.env.STRIPE_PRICE_BASICO_FLOW = "price_basico_flow";
process.env.MERCADOPAGO_ACCESS_TOKEN = "TEST-falso";

const { subirApi, criarImobiliariaDeTeste, apagarImobiliaria } = await import("./helpers.js");
const { prisma } = await import("../src/db.js");
const { tenantRouter } = await import("../src/routes/tenantRoutes.js");
const { stripeWebhookRouter } = await import("../src/routes/stripeWebhookRoutes.js");
const { aplicarCobrancaAprovada } = await import("../src/services/pagamentoMercadoPago.js");
const { renovaSozinho } = await import("../src/services/pagamentos.js");

const DIA = 86400000;
const fetchDeVerdade = globalThis.fetch;
const responder = (corpo, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { "content-type": "application/json" } });

let assinaturas = []; // as que o Stripe de mentira tem
let pedidos = []; // o que mandamos a ele
let pixPedidos = [];

globalThis.fetch = async (url, opcoes = {}) => {
  const alvo = String(url);
  const metodo = opcoes.method || "GET";

  if (alvo.startsWith("https://api.mercadopago.com/")) {
    pixPedidos.push(JSON.parse(opcoes.body));
    return responder({ id: 1, status: "pending", point_of_interaction: { transaction_data: { qr_code: "000201" } } });
  }
  if (!alvo.startsWith("https://api.stripe.com/v1")) return fetchDeVerdade(url, opcoes);

  const caminho = alvo.slice("https://api.stripe.com/v1".length);
  const dados = new URLSearchParams(opcoes.body || "");
  pedidos.push({ metodo, caminho, dados, chave: opcoes.headers?.["Idempotency-Key"] });

  if (caminho === "/customers") return responder({ id: "cus_1" });
  if (caminho.startsWith("/prices/")) {
    const comFlow = caminho.endsWith("_flow");
    return responder({ unit_amount: comFlow ? 14900 : 9900, currency: "brl", recurring: { interval: "month" } });
  }
  if (caminho === "/subscriptions" && metodo === "POST") {
    const nova = {
      id: `sub_nova_${assinaturas.length}`, status: "active",
      metadata: { slug: dados.get("metadata[slug]"), tenantId: dados.get("metadata[tenantId]") },
      items: { data: [{ id: "si_1", current_period_end: Math.floor((Date.now() + 30 * DIA) / 1000), price: { id: "price_basico", unit_amount: 9900 } }] },
    };
    assinaturas.push(nova);
    return responder(nova);
  }
  if (caminho.startsWith("/subscriptions?")) {
    /* Como o de verdade: o filtro de estado, e uma página por vez. */
    const q = new URLSearchParams(caminho.split("?")[1]);
    const vivas = assinaturas.filter((s) => (q.get("status") ? s.status === q.get("status") : s.status !== "canceled"));
    const inicio = q.get("starting_after") ? vivas.findIndex((s) => s.id === q.get("starting_after")) + 1 : 0;
    const limite = Number(q.get("limit"));
    return responder({ data: vivas.slice(inicio, inicio + limite), has_more: vivas.length > inicio + limite });
  }
  if (caminho.startsWith("/subscriptions/search")) {
    return responder({ data: assinaturas.filter((s) => decodeURIComponent(caminho).includes(s.metadata.tenantId)) });
  }
  const sub = assinaturas.find((s) => caminho === `/subscriptions/${s.id}`);
  if (sub && metodo === "DELETE") sub.status = "canceled";
  if (sub && metodo === "POST" && dados.get("cancel_at_period_end") === "true") sub.cancel_at_period_end = true;
  return sub ? responder(sub) : responder({ error: { message: "não existe" } }, 404);
};

const criadas = [];
let api;

test.before(async () => {
  api = await subirApi({ "/api/tenants": tenantRouter });
});

test.beforeEach(() => { assinaturas = []; pedidos = []; pixPedidos = []; });

after(async () => {
  globalThis.fetch = fetchDeVerdade;
  await api?.fechar?.();
  await Promise.all(criadas.map((id) => apagarImobiliaria(id)));
  await prisma.$disconnect();
});

async function imobiliaria(dados = {}) {
  const t = await criarImobiliariaDeTeste();
  criadas.push(t.tenant.id);
  await prisma.tenant.update({
    where: { id: t.tenant.id },
    data: { statusPagamento: "EM_DIA", plano: "BASICO", modulos: ["HUB"], ...dados },
  });
  return { ...t, id: t.tenant.id, como: api.comoTenant({ token: t.token, slug: t.slug }) };
}

const ler = (t) => prisma.tenant.findUnique({ where: { id: t.id } });
const daqui = (dias) => new Date(Date.now() + dias * DIA);
const assinaturaDe = (t, id, status = "active") => ({
  id, status, metadata: { slug: t.slug, tenantId: t.id },
  items: { data: [{ id: "si", current_period_end: Math.floor(daqui(20) / 1000), price: { id: "price_basico", recurring: { interval: "month" } } }] },
});
const pixDe = (t, id = "pix") => ({
  status: "aprovado", tenantId: t.id, cobrancaId: `${id}-${t.id}`, periodo: "mensal",
  plano: "BASICO", pacote: "HUB", valor: 99, aprovadoEm: new Date(),
});

/* O webhook responde ANTES de gravar; `ate` espera o efeito, e o tempo curto do
   caso em que nada pode mudar é o mesmo para o código certo e para o errado. */
async function avisoDoStripe(type, object) {
  const app = express();
  app.use("/", express.raw({ type: "*/*" }), stripeWebhookRouter);
  const servidor = await new Promise((ok) => { const s = app.listen(0, "127.0.0.1", () => ok(s)); });
  const corpo = JSON.stringify({ id: "evt_1", type, data: { object } });
  const ts = Math.floor(Date.now() / 1000);
  const v1 = crypto.createHmac("sha256", "whsec_teste").update(`${ts}.${corpo}`).digest("hex");
  const r = await fetchDeVerdade(`http://127.0.0.1:${servidor.address().port}/`, {
    method: "POST", headers: { "content-type": "application/json", "stripe-signature": `t=${ts},v1=${v1}` }, body: corpo,
  });
  assert.equal(r.status, 200);
  await new Promise((ok) => setTimeout(ok, 400));
  await new Promise((ok) => servidor.close(ok));
}

test("quem pagava por Pix e assina no cartão passa a renovar sozinho", async () => {
  const t = await imobiliaria({ cobrancaProvedor: "MERCADO_PAGO", cobrancaId: "antigo" });

  const r = await t.como.post("/api/tenants/me/assinar", { plano: "BASICO", periodo: "mensal", pacote: "HUB", tokenPagamento: "pm_1" });

  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(renovaSozinho(await ler(t)), true, "o cartão é cobrado todo mês e a tela diz que nada renova");
});

test("a fatura do cartão conserta a conta que já tinha ficado marcada como Pix", async () => {
  const t = await imobiliaria({ cobrancaProvedor: "MERCADO_PAGO", assinaturaId: "sub_a" });

  await avisoDoStripe("invoice.paid", { id: `in_${t.id}`, subscription: "sub_a", metadata: { tenantId: t.id }, amount_paid: 9900, period_end: Math.floor(daqui(30) / 1000) });

  assert.equal(renovaSozinho(await ler(t)), true);
});

test("o Pix encerra o cartão recusado, que seguiria sendo tentado", async () => {
  const t = await imobiliaria({ statusPagamento: "ATRASADO", assinaturaId: "sub_velha", proximoVencimento: daqui(-3) });
  const outra = await imobiliaria();
  assinaturas = [assinaturaDe(outra, "sub_da_outra", "past_due"), assinaturaDe(t, "sub_velha", "past_due")];

  await aplicarCobrancaAprovada(pixDe(t));

  assert.equal(assinaturas[1].status, "canceled", "o cartão ainda pode ser cobrado depois do Pix");
  assert.equal(assinaturas[0].status, "past_due", "mexeu na assinatura de outra imobiliária");

  // E o aviso de que ela acabou não pode trancar fora quem acabou de pagar.
  await avisoDoStripe("customer.subscription.deleted", assinaturas[1]);
  await avisoDoStripe("invoice.payment_failed", { id: "in_velha", subscription: "sub_velha", metadata: { tenantId: t.id } });
  assert.equal((await ler(t)).statusPagamento, "EM_DIA");
});

test("o Pix de quem ainda tem cartão em dia só impede a próxima cobrança", async () => {
  const t = await imobiliaria({ assinaturaId: "sub_boa", proximoVencimento: daqui(20) });
  assinaturas = [assinaturaDe(t, "sub_boa")];

  await aplicarCobrancaAprovada(pixDe(t));

  assert.equal(assinaturas[0].status, "active");
  assert.equal(assinaturas[0].cancel_at_period_end, true);
});

test("o Stripe fora do ar não desfaz o Pix pago", async () => {
  const t = await imobiliaria({ proximoVencimento: daqui(5) });
  const falso = globalThis.fetch;
  globalThis.fetch = (url, o) => (String(url).includes("api.stripe.com") ? Promise.reject(new Error("sem rede")) : falso(url, o));
  const r = await aplicarCobrancaAprovada(pixDe(t)).finally(() => { globalThis.fetch = falso; });
  assert.equal(r.aplicado, true);
});

test("voltar com outro cartão encerra a assinatura antiga e mantém a nova", async () => {
  const t = await imobiliaria({ statusPagamento: "ATRASADO", assinaturaId: "sub_velha", proximoVencimento: daqui(-3) });
  assinaturas = [assinaturaDe(t, "sub_velha", "past_due")];

  const r = await t.como.post("/api/tenants/me/assinar", { plano: "BASICO", pacote: "HUB", tokenPagamento: "pm_2" });
  assert.equal(r.status, 200, JSON.stringify(r.json));

  const [velha, nova] = assinaturas;
  assert.equal(velha.status, "canceled");
  assert.equal(nova.status, "active");
  assert.ok(!nova.cancel_at_period_end, "encerrou a assinatura que acabou de nascer");

  await avisoDoStripe("customer.subscription.deleted", velha);
  const depois = await ler(t);
  assert.equal(depois.statusPagamento, "EM_DIA", "o fim da antiga derrubou quem acabou de assinar");
  assert.equal(depois.assinaturaId, nova.id);
});

test("o fim da assinatura em vigor continua cancelando a conta", async () => {
  const t = await imobiliaria({ assinaturaId: "sub_x", proximoVencimento: daqui(0) });
  await avisoDoStripe("customer.subscription.deleted", assinaturaDe(t, "sub_x", "canceled"));
  const depois = await ler(t);
  assert.equal(depois.statusPagamento, "CANCELADO");
  assert.equal(renovaSozinho(depois), false);
});

test("o cartão recusado de quem paga no cartão continua marcando atraso", async () => {
  const t = await imobiliaria({ assinaturaId: "sub_x", proximoVencimento: daqui(0) });
  await avisoDoStripe("invoice.payment_failed", { id: `in_f_${t.id}`, subscription: "sub_x", metadata: { tenantId: t.id } });
  assert.equal((await ler(t)).statusPagamento, "ATRASADO");
});

test("depois de uma recusa, a segunda tentativa com outro cartão é um pedido novo", async () => {
  const t = await imobiliaria();
  for (const tokenPagamento of ["pm_recusado", "pm_bom", "pm_bom"]) {
    await t.como.post("/api/tenants/me/assinar", { plano: "BASICO", pacote: "HUB", tokenPagamento });
  }
  const [um, dois, tres] = pedidos.filter((p) => p.caminho === "/subscriptions" && p.metodo === "POST").map((p) => p.chave);
  assert.notEqual(um, dois, "o Stripe recusa a mesma chave com outro cartão, por 24 horas");
  assert.equal(dois, tres, "o clique duplo criaria duas assinaturas");
});

test("quem cancelou deixa de ler que o plano renova sozinho, e trocar de plano não desfaz", async () => {
  const t = await imobiliaria({ assinaturaId: "sub_c", proximoVencimento: daqui(20) });
  assinaturas = [assinaturaDe(t, "sub_c")];

  const r = await t.como.post("/api/tenants/me/cancelar-assinatura", { confirmar: true });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(assinaturas[0].cancel_at_period_end, true);
  const troca = await t.como.post("/api/tenants/me/plano", { plano: "PROFISSIONAL", confirmar: true });
  assert.equal(troca.status, 200, JSON.stringify(troca.json));
  const depois = await ler(t);
  assert.equal(renovaSozinho(depois), false);
  assert.equal(depois.statusPagamento, "EM_DIA", "quem cancelou usa até o fim do período pago");
});

test("quem está com o cartão recusado consegue cancelar, mesmo depois da centésima assinatura", async () => {
  const t = await imobiliaria({ statusPagamento: "ATRASADO", assinaturaId: "sub_p", proximoVencimento: daqui(-2) });
  const resto = Array.from({ length: 100 }, (_, i) => assinaturaDe({ id: "x", slug: "outra" }, `sub_${i}`));
  assinaturas = [...resto, assinaturaDe(t, "sub_p", "past_due")];

  const r = await t.como.post("/api/tenants/me/cancelar-assinatura", { confirmar: true });

  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(assinaturas[100].status, "canceled");
  assert.equal(r.json.validoAte, null, "prometeu acesso até uma data que já passou");
  assert.ok(resto.every((s) => s.status === "active" && !s.cancel_at_period_end));
});

test("adiantar o Pix de quem tem o Omniflow cobra o pacote inteiro e não tira o módulo", async () => {
  const t = await imobiliaria({ modulos: ["HUB", "FLOW"], cobrancaProvedor: "MERCADO_PAGO", proximoVencimento: daqui(5) });

  // O pedido da tela de Cobrança, que não diz o pacote.
  const r = await t.como.post("/api/tenants/me/cobranca-pix", { plano: "BASICO", periodo: "mensal" });

  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.pacote, "HUB_FLOW");
  assert.equal(pixPedidos[0].transaction_amount, 149);
});
