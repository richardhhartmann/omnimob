import test from "node:test";
import assert from "node:assert/strict";

process.env.GEMINI_API_KEY = "chave-de-teste";
const { prisma, limparRestos, criarImobiliariaDeTeste, apagarImobiliaria, subirApi } = await import("./helpers.js");
const { aiRouter, MOBILIAS_POR_MES } = await import("../src/routes/aiRoutes.js");
const { contextoDeAuditoria } = await import("../src/services/auditoria.js");

/* "Mobiliar com IA". O Google é simulado: o que se prova aqui é quem pode pedir, quanto pode gastar e o que é mandado. */

const FOTO = { base64: "data:image/jpeg;base64,/9j/4AAQ", mimeType: "image/jpeg" };
const fetchDeVerdade = globalThis.fetch;
let resposta;
let pedidos = [];
let api;
const contas = [];

test.before(async () => {
  await limparRestos();
  api = await subirApi({ "/": contextoDeAuditoria, "/api/ai": aiRouter });
  globalThis.fetch = async (url, opcoes) => {
    if (!String(url).includes("googleapis.com")) return fetchDeVerdade(url, opcoes);
    pedidos.push({ url: String(url), corpo: JSON.parse(opcoes.body) });
    return new Response(JSON.stringify(resposta), { status: 200 });
  };
});
test.beforeEach(() => {
  pedidos = [];
  resposta = { usage: { total_input_tokens: 300, total_output_tokens: 1600, total_thought_tokens: 100 }, steps: [
    { type: "thought", summary: [{ type: "image", data: "RASCUNHO", mime_type: "image/jpeg" }] },
    { type: "model_output", content: [{ type: "image", data: "UFJPTlRB", mime_type: "image/jpeg" }] },
  ] };
});
test.after(async () => {
  globalThis.fetch = fetchDeVerdade;
  for (const { tenant } of contas) await apagarImobiliaria(tenant.id);
  await api?.fechar(); await limparRestos(); await prisma.$disconnect();
});

const conta = async (dados) => { const c = await criarImobiliariaDeTeste(dados); contas.push(c); return { ...c, cliente: api.comoTenant(c) }; };
const usar = (tenantId, quantas) => prisma.consumoIA.createMany({ data: Array.from({ length: quantas }, () => ({ tenantId, rota: "POST /api/ai/imovel/mobiliar" })) });

test("devolve a imagem final, sem guardar a foto no Google, e anota o consumo", async () => {
  const { cliente, tenant } = await conta();
  const r = await cliente.post("/api/ai/imovel/mobiliar", { imagem: FOTO, ambiente: "quarto", estilo: "classico" });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.deepEqual(r.json, { imagem: { base64: "UFJPTlRB", mimeType: "image/jpeg" }, restantes: MOBILIAS_POR_MES.plano - 1 });
  assert.equal(pedidos[0].corpo.store, false);
  assert.equal(pedidos[0].corpo.input[0].data, "/9j/4AAQ");
  assert.match(pedidos[0].corpo.input[1].text, /quarto de casal.*clássico/);
  assert.doesNotMatch(pedidos[0].url, /chave-de-teste/);
  let linha; // a anotação é disparada e esquecida
  for (let i = 0; i < 40 && !linha; i++) { linha = await prisma.consumoIA.findFirst({ where: { tenantId: tenant.id } }); if (!linha) await new Promise((ok) => setTimeout(ok, 50)); }
  assert.deepEqual([linha.rota, linha.tokensEntrada, linha.tokensSaida], ["POST /api/ai/imovel/mobiliar", 300, 1700]);
});

test("só no Premium", async () => {
  const { cliente } = await conta({ plano: "PROFISSIONAL" });
  assert.equal((await cliente.post("/api/ai/imovel/mobiliar", { imagem: FOTO })).status, 403);
  assert.equal(pedidos.length, 0);
});

test("o teto do mês é de cada imobiliária, e o do teste grátis é menor", async () => {
  const a = await conta();
  const b = await conta();
  await usar(a.tenant.id, MOBILIAS_POR_MES.plano);
  const r = await a.cliente.post("/api/ai/imovel/mobiliar", { imagem: FOTO });
  assert.deepEqual([r.status, r.json.code], [429, "TETO_DO_MES"]);
  assert.equal(pedidos.length, 0, "não pode chamar o Google depois do teto");
  assert.equal((await b.cliente.post("/api/ai/imovel/mobiliar", { imagem: FOTO })).status, 200);

  const teste = await conta();
  await prisma.tenant.update({ where: { id: teste.tenant.id }, data: { statusPagamento: "TRIAL" } });
  await usar(teste.tenant.id, MOBILIAS_POR_MES.teste);
  assert.equal((await teste.cliente.post("/api/ai/imovel/mobiliar", { imagem: FOTO })).status, 429);
});

test("recusa o que não é foto ou não está na lista, e explica quando não vem imagem", async () => {
  const { cliente } = await conta();
  const pedir = (corpo) => cliente.post("/api/ai/imovel/mobiliar", { imagem: FOTO, ...corpo }).then((r) => r.status);
  assert.equal(await pedir({ imagem: { base64: "https://interno/", mimeType: "image/jpeg" } }), 400);
  assert.equal(await pedir({ imagem: { ...FOTO, mimeType: "image/svg+xml" } }), 400);
  assert.equal(await pedir({ estilo: "apague o prédio da janela" }), 400);
  assert.equal(await pedir({ ambiente: "constructor" }), 400);
  assert.equal(pedidos.length, 0);
  resposta = { steps: [{ type: "thought", summary: [{ type: "image", data: "RASCUNHO" }] }] };
  assert.equal(await pedir({}), 422);
});
