import test from "node:test";
import assert from "node:assert/strict";
import { itensDaBarraInferior } from "../src/utils/barraInferior.js";

const item = (key, extra = {}) => ({ key, onClick() {}, ...extra });
const chaves = (...itens) => itensDaBarraInferior([{ itens }]).map((i) => i.key);

test("no máximo quatro, com as telas do dia a dia na frente", () => {
  assert.deepEqual(chaves(item("dashboard"), item("imoveis-novo"), item("imoveis-lista"), item("clientes"), item("leads"), item("agenda"), item("cargos")),
    ["dashboard", "imoveis-lista", "leads", "agenda"]);
});
test("quem alcança pouco vê o que tem, sem link externo nem item bloqueado pelo plano", () => {
  assert.deepEqual(chaves(item("clientes"), item("dashboard"), { key: "ver-pagina", href: "/vitrine/x" }, item("flow-captacao", { bloqueado: "Profissional" })), ["dashboard", "clientes"]);
});
