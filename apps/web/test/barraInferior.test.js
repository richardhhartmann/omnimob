import test from "node:test";
import assert from "node:assert/strict";
import { itensDaBarraInferior } from "../src/utils/barraInferior.js";

const item = (key, extra = {}) => ({ key, onClick() {}, ...extra });
const chaves = (...itens) => itensDaBarraInferior([{ itens }]).map((i) => i.key);

/* Na barra lateral os leads são um relatório: moram dentro de "Relatórios" (chave `leads`). */
const relatorios = (...filhos) => item("leads", { badge: 3, subitens: filhos.map((k) => item(k)) });

test("no máximo quatro, com as telas do dia a dia na frente", () => {
  assert.deepEqual(chaves(item("dashboard"), item("imoveis-novo"), item("imoveis-lista"), item("clientes"), relatorios("rel-leads", "rel-marketing"), item("agenda"), item("cargos")),
    ["dashboard", "imoveis-lista", "rel-leads", "agenda"]);
});
test("o atalho dos leads vai direto a eles e leva o contador; sem acesso a eles, sobra o índice", () => {
  const [leads] = itensDaBarraInferior([{ itens: [relatorios("rel-leads")] }]);
  assert.deepEqual([leads.key, leads.label, leads.badge], ["rel-leads", "Leads", 3]);
  assert.deepEqual(chaves(relatorios("rel-marketing")), ["leads"]);
});
test("quem alcança pouco vê o que tem, sem link externo nem item bloqueado pelo plano", () => {
  assert.deepEqual(chaves(item("clientes"), item("dashboard"), { key: "ver-pagina", href: "/vitrine/x" }, item("flow-captacao", { bloqueado: "Profissional" })), ["dashboard", "clientes"]);
});
