import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sentido } from "../src/utils/transicaoDePagina.js";

const TELAS = { "/": 1, "/vitrines": 1, "/sobre": 1 };

test("a viagem segue a ordem do menu, e fora do site não há viagem", () => {
  assert.equal(sentido("/", "/sobre", TELAS), "sobe");
  assert.equal(sentido("/sobre", "/vitrines", TELAS), "desce");
  assert.equal(sentido("/", "/", TELAS), null); // âncora da mesma página
  assert.equal(sentido("/leads", "/sobre", TELAS), null);
  assert.equal(sentido("/sobre", "/vitrine/centro", TELAS), null);
});

/* Com sessão, `/` é o painel e `/login` redireciona: segurar a página antiga ali atrasaria a entrada. */
test("com sessão, o painel e o login ficam fora dos andares", () => {
  const app = readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
  const doSite = app.match(/const PAGINAS_DO_SITE = \{(.+)\}/)[1];
  assert.doesNotMatch(doSite, /"\/"|"\/login"/);
  assert.match(app, /session \? PAGINAS_DO_SITE : SITE_DO_VISITANTE/);
});
