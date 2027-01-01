import test from "node:test";
import assert from "node:assert/strict";
import { compartilhar } from "../src/utils/shareWhatsapp.js";
import { numeroDoWhatsApp } from "../src/utils/masks.js";

/* O iPhone só abre a folha de compartilhar logo depois de um toque, e juntar as
   fotos demora mais que isso: a recusa dele pede um segundo toque, e não um erro. */
async function comShare(respostas, acao) {
  const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const chamadas = [];
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { share: async (d) => { chamadas.push(d); const erro = respostas.shift(); if (erro) throw Object.assign(new Error(erro), { name: erro }); } },
  });
  try { await acao(); } finally { Object.defineProperty(globalThis, "navigator", original); }
  return chamadas.length;
}

test("recusado por falta de toque, pede outro e tenta de novo uma vez", async () => {
  let pedidos = 0;
  const n = await comShare(["NotAllowedError"], () => compartilhar({ text: "oi" }, async () => { pedidos += 1; return true; }));
  assert.deepEqual([n, pedidos], [2, 1]);
});

test("quem desiste no segundo toque não vê a folha; cancelar e falhar continuam subindo", async () => {
  assert.equal(await comShare(["NotAllowedError"], () => compartilhar({ text: "oi" }, async () => false)), 1);
  await comShare(["AbortError"], () => assert.rejects(compartilhar({ text: "oi" }, async () => true), { name: "AbortError" }));
  await comShare(["NotAllowedError"], () => assert.rejects(compartilhar({ text: "oi" }), { name: "NotAllowedError" }));
});

test("o número vai com o 55, sem repetir em quem já tem, e o de fora fica como está", () => {
  assert.equal(numeroDoWhatsApp("(11) 98888-7777"), "5511988887777");
  assert.equal(numeroDoWhatsApp("011 3333-4444"), "551133334444");
  assert.equal(numeroDoWhatsApp("+55 11 98888-7777"), "5511988887777");
  assert.equal(numeroDoWhatsApp("+351 912 345 678"), "351912345678");
  assert.equal(numeroDoWhatsApp(""), "");
});
