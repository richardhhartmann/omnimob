import assert from "node:assert/strict";
import test from "node:test";
import { economiaDoAnual, tabelaDePrecos } from "../src/services/pagamentoService.js";

/* Um valor errado aqui é um valor errado na fatura de todo cliente novo. Não toca no banco nem no Stripe. */
test("os doze preços saem do mensal, e o ano dá sempre três meses grátis", () => {
  const tabela = tabelaDePrecos({ BASICO: 99, PROFISSIONAL: 199, PREMIUM: 299 }, 50);
  const valor = (plano, pacote) => ["mensal", "anual"].map((periodo) => tabela.find((t) => t.plano === plano && t.pacote === pacote && t.periodo === periodo).valor);
  assert.equal(tabela.length, 12);
  assert.deepEqual(valor("BASICO", "HUB"), [99, 891]);
  assert.deepEqual(valor("PROFISSIONAL", "HUB"), [199, 1791]);
  assert.deepEqual(valor("PREMIUM", "HUB"), [299, 2691]);
  assert.deepEqual(valor("BASICO", "HUB_FLOW"), [149, 1341]);
  assert.deepEqual(valor("PROFISSIONAL", "HUB_FLOW"), [249, 2241]);
  assert.deepEqual(valor("PREMIUM", "HUB_FLOW"), [349, 3141]);
  for (const { plano, pacote } of tabela) assert.equal(economiaDoAnual(...valor(plano, pacote)).mesesGratis, 3);
});

/* As variáveis são lidas quando o módulo carrega: o `?` no import dá uma cópia nova, com o ambiente do teste. */
async function diagnosticar(t, variaveis) {
  const ambiente = { ...process.env };
  const fetchDeVerdade = globalThis.fetch;
  t.after(() => {
    process.env = ambiente;
    globalThis.fetch = fetchDeVerdade;
  });
  for (const nome of Object.keys(process.env)) if (nome.startsWith("STRIPE_")) delete process.env[nome];
  process.env.STRIPE_SECRET_KEY = "sk_test_falsa";
  // O id de cada preço é o nome da própria variável: a linha trocada aparece na comparação.
  for (const nome of variaveis) process.env[nome] = nome;
  globalThis.fetch = async (url) => {
    const interval = String(url).endsWith("_ANUAL") ? "year" : "month";
    return Response.json({ id: "acct_falsa", active: true, unit_amount: 9900, currency: "brl", recurring: { interval } });
  };
  const { diagnosticarPagamento } = await import(`../src/services/pagamentoService.js?diagnostico=${variaveis.length}`);
  return diagnosticarPagamento();
}

const DO_HUB_MENSAL = ["BASICO", "PROFISSIONAL", "PREMIUM"].map((plano) => `STRIPE_PRICE_${plano}`);

test("o diagnóstico mostra os doze preços, cada um lido da própria variável", async (t) => {
  const r = await diagnosticar(t, DO_HUB_MENSAL.flatMap((v) => [v, `${v}_ANUAL`, `${v}_FLOW`, `${v}_FLOW_ANUAL`]));
  const ids = Object.fromEntries(Object.entries(r.planos).map(([rotulo, p]) => [rotulo, p.precoId]));
  assert.deepEqual(ids, Object.fromEntries(["BASICO", "PROFISSIONAL", "PREMIUM"].flatMap((plano) => [
    [`${plano}/HUB/mensal`, `STRIPE_PRICE_${plano}`],
    [`${plano}/HUB/anual`, `STRIPE_PRICE_${plano}_ANUAL`],
    [`${plano}/HUB_FLOW/mensal`, `STRIPE_PRICE_${plano}_FLOW`],
    [`${plano}/HUB_FLOW/anual`, `STRIPE_PRICE_${plano}_FLOW_ANUAL`],
  ])));
  assert.ok(Object.values(r.planos).every((p) => p.ok && !p.alerta));
  assert.match(r.leitura, /mesma conta/);
});

test("sem o anual e sem o Flow, o diagnóstico diz a variável que falta e não acusa erro", async (t) => {
  const r = await diagnosticar(t, DO_HUB_MENSAL);
  assert.ok(Object.values(r.planos).every((p) => p.ok || p.opcional));
  assert.match(r.planos["PREMIUM/HUB_FLOW/anual"].detalhe, /STRIPE_PRICE_PREMIUM_FLOW_ANUAL/);
  assert.match(r.leitura, /mesma conta/);
});
