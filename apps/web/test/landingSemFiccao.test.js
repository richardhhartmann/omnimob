import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WHATSAPP_DA_OMNIMOB } from "../src/utils/whatsappDaOmnimob.js";

/* A página de vendas já teve 24 depoimentos fictícios, "+1.200 imóveis", "98% de
   satisfação" e um botão de WhatsApp que não abria conversa com ninguém. */

const ler = (caminho) => readFileSync(new URL(`../src/${caminho}`, import.meta.url), "utf8");
const landing = ler("pages/OmnimobLandingPage.jsx");

test("a landing não tem depoimento de exemplo nem número inventado", () => {
  assert.doesNotMatch(landing, /RELATOS_DEMO|Satisfação dos clientes|Imóveis publicados"/);
  assert.match(landing, /useState\(\[\]\);\s+useEffect\(\(\) => \{\s+let vivo = true;\s+api\.relatosDaParede/);
});

test("o WhatsApp comercial tem número, com o 55 na frente", () => {
  assert.match(WHATSAPP_DA_OMNIMOB, /^https:\/\/wa\.me\/55\d{11}$/);
  for (const texto of [landing, ler("pages/publicas/ContatoPage.jsx")]) {
    assert.doesNotMatch(texto, /https:\/\/wa\.me\/["'`]/);
  }
});
