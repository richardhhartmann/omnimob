import test from "node:test";
import assert from "node:assert/strict";
import { MODELO_INICIAL, conferirModelo, gerarContrato } from "../src/services/flow/minutas.js";

/* O autônomo grava o CPF na coluna `cnpj`. O contrato não pode chamar um do
   outro, nem travar para sempre pedindo um CNPJ que não existe. */
const gerar = (corpo, cnpj) => gerarContrato({ corpo, negocio: {}, tenant: { name: "X", cnpj } });
const FRASE = "{{imobiliaria.documento}}";
const ANTIGO = "CNPJ sob o nº {{imobiliaria.cnpj}}";

test("o contrato diz CPF para o autônomo e CNPJ para a imobiliária", () => {
  for (const v of ["12345678909", "123.456.789-09"]) {
    assert.equal(gerar(FRASE, v).texto, "inscrito(a) no CPF sob o nº 123.456.789-09");
  }
  for (const v of ["12345678000195", "12.345.678/0001-95"]) {
    assert.equal(gerar(FRASE, v).texto, "inscrita no CNPJ sob o nº 12.345.678/0001-95");
    assert.equal(gerar(ANTIGO, v).texto, "CNPJ sob o nº 12.345.678/0001-95");
  }
});

test("documento ausente ou pela metade é pendência, e CPF nunca sai como CNPJ", () => {
  for (const v of [null, "", "123"]) assert.equal(gerar(FRASE, v).pendencias.length, 1);
  assert.equal(gerar(ANTIGO, "123.456.789-09").pendencias[0].chave, "imobiliaria.cnpj");
});

test("o modelo que toda conta recebe serve aos dois", () => {
  assert.deepEqual(conferirModelo(MODELO_INICIAL.corpo).desconhecidos, []);
  const faltas = gerar(MODELO_INICIAL.corpo, "12345678909").pendencias.map((p) => p.chave);
  assert.ok(!faltas.some((c) => c === "imobiliaria.cnpj" || c === "imobiliaria.documento"));
});
