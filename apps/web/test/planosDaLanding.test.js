import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PLANOS, RECURSOS_FLOW_PLANOS, RECURSOS_PLANOS } from "../src/utils/planos.js";
import { colunaDoPlano, Planos, seloDaEconomia } from "../src/components/landing/Planos.jsx";

/* O preço da página de vendas é o do provedor de cobrança. Um erro aqui anuncia um valor que não é o cobrado. */

const PLANO = { key: "PROFISSIONAL", nome: "Profissional", descricao: "" };
const PRECOS = {
  PROFISSIONAL: {
    mensal: { valor: 99 },
    anual: { valor: 990 },
    economia: { valor: 198, mesesGratis: 2 },
    flow: { mensal: { valor: 149 } },
  },
};
// O `toLocaleString` separa o "R$" com espaço que não quebra.
const coluna = (...args) => Object.fromEntries(
  Object.entries(colunaDoPlano(PLANO, ...args)).map(([k, v]) => [k, typeof v === "string" ? v.replace(/\s/g, " ") : v]),
);

test("sem resposta não há número, e sem preço cadastrado a coluna diz isso", () => {
  assert.deepEqual([coluna(null, "mensal", false).carregando, coluna(null, "mensal", false).price], [true, ""]);
  assert.equal(coluna({}, "mensal", false).price, "Sob consulta");
});

test("o anual mostra a média por mês e diz o total que será cobrado", () => {
  assert.equal(coluna(PRECOS, "mensal", false).price, "R$ 99");
  const anual = coluna(PRECOS, "anual", false);
  assert.equal(anual.price, "R$ 82,50");
  assert.match(anual.nota, /R\$ 990, cobrados uma vez por ano/);
  assert.match(anual.economia, /R\$ 198/);
});

test("com o Omniflow, o preço é o do pacote; sem anual do pacote, continua o mensal", () => {
  assert.equal(coluna(PRECOS, "mensal", false).extra, "+ R$ 50/mês");
  const semAnual = coluna(PRECOS, "anual", true);
  assert.deepEqual([semAnual.price, semAnual.nota, semAnual.economia], ["R$ 149", "Cobrado todo mês.", ""]);
});

test("o selo do anual anuncia a maior vantagem, e some quando não há nenhuma", () => {
  assert.equal(seloDaEconomia({ a: { economia: { mesesGratis: 1 } }, b: { economia: { mesesGratis: 2.5 } } }), "2,5 meses grátis");
  assert.equal(seloDaEconomia({ a: { economia: { mesesGratis: 0, percentual: 3 } } }), "3% de desconto");
  assert.equal(seloDaEconomia({ a: {} }), "");
  assert.equal(seloDaEconomia(null), "");
});

test("dez recursos à vista, e nenhum outro se perde no que abre em deslize", () => {
  const colunas = PLANOS.map((p) => colunaDoPlano(p, {}, "mensal", false));
  const html = renderToStaticMarkup(createElement(Planos, { colunas, periodo: "mensal", temFlow: true }));
  const linhas = (trecho) => trecho.match(/<th scope="row">/g).length;
  const [aVista, resto] = html.split('id="planos-resto"');
  const doHub = RECURSOS_PLANOS.filter((r) => !r.label.startsWith("Tudo do Plano")).length;
  assert.equal(linhas(aVista), 10);
  assert.equal(linhas(resto), doHub - 10 + RECURSOS_FLOW_PLANOS.length);
  assert.ok(html.includes(`Ver os outros ${linhas(resto)} recursos`));
});
