import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/* O service worker roda sozinho, longe da tela: aqui ele roda num `self` de mentira. */
function subir(abas = []) {
  const ouvintes = {}; const mostrados = []; const abertas = [];
  const self = {
    addEventListener: (nome, f) => { ouvintes[nome] = f; },
    registration: { showNotification: async (titulo, opcoes) => { mostrados.push({ titulo, ...opcoes }); } },
    clients: { matchAll: async () => abas, openWindow: async (url) => { abertas.push(url); } },
  };
  new Function("self", readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"))(self);
  const disparar = (nome, extra) => new Promise((ok) => { ouvintes[nome]({ waitUntil: (p) => ok(p), ...extra }); });
  return { disparar, mostrados, abertas };
}

test("o aviso chega vazio e aparece com texto próprio, sem dado de cliente", async () => {
  const sw = subir();
  await sw.disparar("push", { data: null });
  assert.equal(sw.mostrados[0].titulo, "Lead novo");
});

test("o clique abre os leads sem navegar a aba que está com outro trabalho", async () => {
  const outra = { url: "https://omnimob.app/imoveis/novo", focus: () => assert.fail("não mexa nesta aba") };
  const sw = subir([outra]);
  await sw.disparar("notificationclick", { notification: { close() {} } });
  assert.deepEqual(sw.abertas, ["/relatorios?ver=leads"]);
});

test("com os leads já abertos, só traz a aba para a frente", async () => {
  let focada = false;
  const sw = subir([{ url: "https://omnimob.app/relatorios?ver=leads", focus: () => { focada = true; } }]);
  await sw.disparar("notificationclick", { notification: { close() {} } });
  assert.equal(focada, true);
  assert.deepEqual(sw.abertas, []);
});
