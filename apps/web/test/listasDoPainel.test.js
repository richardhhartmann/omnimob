import test from "node:test";
import assert from "node:assert/strict";
import { teclasDoMenu } from "../src/utils/teclasDoMenu.js";
import { ordenar } from "../src/utils/ordenar.js";

const teclas = (...rotulos) => Object.fromEntries(teclasDoMenu(rotulos.map(([key, rotulo]) => ({ key, rotulo }))));

test("as letras de editar e excluir são as mesmas em toda tela", () => {
  // "Desativar" vem antes, e mesmo assim não toma o D do "Excluir".
  assert.deepEqual(teclas(["editar", "Editar"], ["situacao", "Desativar"], ["excluir", "Excluir"]), { editar: "e", excluir: "d", situacao: "s" });
});

test("cada ação ganha uma letra só sua, e a reservada não é dada a outra", () => {
  const t = teclas(["editar", "Editar"], ["convite", "Reenviar convite"], ["reativar", "Reativar"], ["excluir", "Excluir"]);
  assert.equal(new Set(Object.values(t)).size, 4);
  assert.equal(teclas(["conta", "Clonar conta"]).conta === "c", false);
});

test("ordena como gente lê, com os vazios no fim nos dois sentidos", () => {
  const nomes = ["Item 10", "ágata", null, "Item 9", "Bruno", ""];
  assert.deepEqual(ordenar(nomes, (n) => n).slice(0, 4), ["ágata", "Bruno", "Item 9", "Item 10"]);
  assert.deepEqual(ordenar(nomes, (n) => n, true).slice(0, 4), ["Item 10", "Item 9", "Bruno", "ágata"]);
  assert.deepEqual(ordenar([3, 0, 12], (n) => n), [0, 3, 12]);
});
