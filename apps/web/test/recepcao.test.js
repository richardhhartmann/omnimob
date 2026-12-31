import assert from "node:assert/strict";
import test from "node:test";
import { fichaPreenchida, recepcaoPendente } from "../src/utils/recepcao.js";

const nova = { emTrial: true, assinaturaAtiva: false, boasVindasVistas: [], endereco: { linha: "", cidade: "" } };
const comFicha = { ...nova, endereco: { linha: "Rua das Flores, 10", cidade: "" } };

test("a conta nova é recebida, e uma vez só", () => {
  assert.equal(recepcaoPendente(nova), "teste");
  assert.equal(recepcaoPendente({ ...nova, boasVindasVistas: ["teste"] }), null);
});

test("quem já salvou a ficha não a reencontra em outro aparelho, mesmo sem ter ido até o fim", () => {
  assert.equal(recepcaoPendente(comFicha), null);
});

test("a cidade não é obrigatória na ficha: em branco, ela não faz a ficha contar como vazia", () => {
  assert.equal(fichaPreenchida(comFicha), true);
  assert.equal(fichaPreenchida(nova), false);
});

test("quem assina é recebido como assinante, com ou sem ficha", () => {
  const assinante = { ...comFicha, emTrial: false, assinaturaAtiva: true, boasVindasVistas: ["teste"] };
  assert.equal(recepcaoPendente(assinante), "assinante");
  assert.equal(recepcaoPendente({ ...assinante, boasVindasVistas: ["teste", "assinante"] }), null);
});

test("sem teste nem assinatura, ou sem resposta, não há recepção", () => {
  assert.equal(recepcaoPendente({ ...nova, emTrial: false }), null);
  assert.equal(recepcaoPendente(null), null);
});
