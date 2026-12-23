import test from "node:test";
import assert from "node:assert/strict";
import { mirar, semAVaga } from "../src/puck/mira.js";

/* Três peças de 100px, uma embaixo da outra, com 28px de respiro. */
const peca = (id, top) => ({
  el: { id, hasAttribute: (a) => a === "data-puck-component" },
  r: { left: 0, right: 1000, width: 1000, top, bottom: top + 100, height: 100 },
});
const caixas = [peca("a", 0), peca("b", 128), peca("c", 256)];
caixas.forEach((c, i) => {
  c.el.previousElementSibling = caixas[i - 1]?.el || null;
  c.el.nextElementSibling = caixas[i + 1]?.el || null;
});
const [a, b, c] = caixas.map((x) => x.el);
const em = (x, y, mira = null, regras) => mirar({ x, y }, mira, caixas, regras);
const resumo = (m) => m && [m.modo, m.el.id, m.posicao || m.lado];

test("metade de cima é antes, a de baixo é depois, e a lateral vira colunas", () => {
  assert.deepEqual(resumo(em(500, 140)), ["empilhar", "b", "antes"]);
  assert.deepEqual(resumo(em(500, 220)), ["empilhar", "b", "depois"]);
  assert.deepEqual(resumo(em(20, 180)), ["colunas", "b", "esquerda"]);
  assert.deepEqual(resumo(em(980, 180)), ["colunas", "b", "direita"]);
  assert.equal(em(500, 900), null);
});

test("a vaga aberta não muda a decisão, e o alvo é a peça que se vê", () => {
  const aberta = { ...em(500, 140), vaga: 300 };
  assert.equal(em(500, 400, aberta), aberta, "sobre a vaga, nada muda");
  assert.deepEqual(resumo(em(500, 220 + 300, aberta)), ["empilhar", "b", "depois"]);
  assert.deepEqual(resumo(em(500, 20, aberta)), ["empilhar", "a", "antes"]);
});

test("'depois de A' e 'antes de B' são a mesma vaga", () => {
  const depoisDeA = { ...em(500, 90), vaga: 300 };
  assert.deepEqual(resumo(depoisDeA), ["empilhar", "a", "depois"]);
  assert.equal(em(500, 140 + 300, depoisDeA), depoisDeA);
});

test("sem lugar ao lado, a faixa lateral empilha; e a de dentro sobe para a seção", () => {
  assert.deepEqual(resumo(em(20, 140, null, { cabe: () => false })), ["empilhar", "b", "antes"]);
  assert.deepEqual(resumo(em(500, 140, null, { subir: () => c })), ["empilhar", "c", "antes"]);
});

test("semAVaga desconta só o que está abaixo dela", () => {
  const m = { posicao: "depois", rect: caixas[0].r, vaga: 300 };
  assert.equal(semAVaga(50, m), 50);
  assert.equal(semAVaga(250, m), null);
  assert.equal(semAVaga(450, m), 150);
});
