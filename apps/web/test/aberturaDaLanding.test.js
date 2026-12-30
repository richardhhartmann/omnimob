import assert from "node:assert/strict";
import test from "node:test";
import { decide } from "../src/components/landing/omnimobSplash.html.js";

/* A abertura cobre a tela inteira e vai no HTML de TODAS as páginas: fora da porta da frente da Omnimob ela não pode aparecer. */
function abre(endereco, { guardado = {}, serve = true } = {}) {
  const { pathname, hash, search, hostname } = new URL(endereco);
  const splash = { hidden: true, classList: { add() {} } };
  const guarda = { getItem: (k) => guardado[k] ?? null, setItem: (k, v) => { guardado[k] = v; } };
  new Function("location", "sessionStorage", "localStorage", "matchMedia", "document", decide)(
    { pathname, hash, search, hostname }, guarda, guarda, () => ({ matches: serve }), { getElementById: () => splash },
  );
  return !splash.hidden;
}

test("aparece na entrada, e uma vez só por aba", () => {
  const guardado = {};
  assert.equal(abre("https://omnimob.app/", { guardado }), true);
  assert.equal(abre("https://omnimob.app/", { guardado }), false);
});

test("não cobre a vitrine do cliente, as outras páginas, os links diretos nem quem já entrou", () => {
  for (const endereco of ["https://casa-nobre.omnimob.app/", "https://www.casanobre.com.br/", "https://omnimob.app/login", "https://omnimob.app/#planos", "https://omnimob.app/?teste=1"]) {
    assert.equal(abre(endereco), false, endereco);
  }
  assert.equal(abre("https://omnimob.app/", { guardado: { "domus.session": "{}" } }), false);
  assert.equal(abre("https://omnimob.app/", { guardado: { omnimob_efeitos: "minimo" } }), false);
  assert.equal(abre("https://omnimob.app/", { serve: false }), false); // celular ou menos movimento
});
