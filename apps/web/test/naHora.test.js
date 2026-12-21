import test from "node:test";
import assert from "node:assert/strict";
import { naHora } from "../src/utils/naHora.js";

/* Um `useState` de mentira: o que importa é a ordem das mudanças. */
function estado(inicial) {
  const e = { lista: inicial, set: (f) => { e.lista = f(e.lista); } };
  return e;
}
const ids = (e) => e.lista.map((x) => x.id).join("");
const recusa = () => Promise.reject(new Error("não pode"));

test("a linha muda antes de o servidor responder, e a resposta volta para a tela", async () => {
  const e = estado([{ id: "a", ativo: true }]);
  const espera = naHora(e.set, "a", { ativo: false }, async () => "ok");
  assert.equal(e.lista[0].ativo, false);
  assert.equal(await espera, "ok");
});

test("recusada, a exclusão volta para o mesmo lugar", async () => {
  const e = estado([{ id: "a" }, { id: "b" }, { id: "c" }]);
  const espera = naHora(e.set, "b", null, recusa);
  assert.equal(ids(e), "ac");
  await assert.rejects(espera, /não pode/);
  assert.equal(ids(e), "abc");
});

test("desfaz só o que ESTA mudança mexeu", async () => {
  const e = estado([{ id: "a", ativo: true, nome: "Ana" }]);
  const espera = naHora(e.set, "a", { ativo: false }, recusa);
  e.set((l) => l.map((x) => ({ ...x, nome: "Ana Maria" }))); // outra gravação, no meio do caminho
  await assert.rejects(espera);
  assert.deepEqual(e.lista[0], { id: "a", ativo: true, nome: "Ana Maria" });
});
