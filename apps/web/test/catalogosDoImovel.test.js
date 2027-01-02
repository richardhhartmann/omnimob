import { test } from "node:test";
import assert from "node:assert/strict";
import { metragensPreenchidas } from "../src/utils/camposDeArea.js";
import { donoDoNegocio, opcoesDeResponsavel } from "../src/utils/flow.js";
import { contemBusca } from "../src/utils/mencoes.js";
import { contratoDoImovel } from "../src/utils/tiposContrato.js";

test("contrato: vale o nome da imobiliária, e sem ele o de fábrica", () => {
  assert.equal(contratoDoImovel({ tipoContrato: "VENDA", contrato: { nome: "Lançamento", descricao: "", cor: null } }).label, "Lançamento");
  assert.equal(contratoDoImovel({ tipoContrato: "VENDA", contrato: { nome: "Lançamento", cor: null } }).cor, contratoDoImovel({ tipoContrato: "VENDA" }).cor);
  assert.equal(contratoDoImovel({ tipoContrato: "VENDA" }).label, "Venda");
  assert.equal(contratoDoImovel({}), null);
});

test("metragens: a criada aparece com o nome dado, a excluída some e a vazia não vira zero", () => {
  const imovel = { areaTotal: 90, areaTerreno: 300, areaPrivativa: null, areasExtras: { varanda: 12 } };
  const campos = [{ chave: "areaTotal", nome: "Área" }, { chave: "areaPrivativa", nome: "Área privativa" }, { chave: "varanda", nome: "Varanda" }];
  assert.deepEqual(metragensPreenchidas(imovel, campos).map((m) => [m.nome, m.valor]), [["Área", 90], ["Varanda", 12]]);
  assert.deepEqual(metragensPreenchidas(imovel, []).map((m) => m.chave), ["areaTerreno", "areaTotal"]);
});

test("busca: sem acento, em qualquer campo, e vazia traz tudo", () => {
  assert.ok(contemBusca("locacao", [null, "Contrato de Locação"]));
  assert.ok(contemBusca(" 12 ", [12]));
  assert.ok(contemBusca("", []));
  assert.ok(!contemBusca("venda", ["Locação", undefined]));
});

test("responsáveis: um de cada, em ordem, e quem não tem dono entra no fim", () => {
  const negocios = [{ responsavel: { id: "b", nome: "Bia" } }, { responsavel: null }, { responsavel: { id: "a", nome: "Ana" } }, { responsavel: { id: "b", nome: "Bia" } }];
  assert.deepEqual(opcoesDeResponsavel(negocios).map((o) => o.value), ["", "a", "b", "sem"]);
  assert.deepEqual(negocios.map(donoDoNegocio), ["b", "sem", "a", "b"]);
});
