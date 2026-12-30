import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { WHATSAPP_DA_OMNIMOB } from "../src/utils/whatsappDaOmnimob.js";

/* A página de vendas já teve 24 depoimentos fictícios, "+1.200 imóveis", "98% de
   satisfação" e um botão de WhatsApp que não abria conversa com ninguém. */

const ler = (caminho) => readFileSync(new URL(`../src/${caminho}`, import.meta.url), "utf8");
// A página e as cenas dela. Cena nova entra sozinha.
const CENAS = readdirSync(new URL("../src/components/landing/", import.meta.url)).filter((a) => /\.jsx?$/.test(a));
const DA_LANDING = ["pages/OmnimobLandingPage.jsx", ...CENAS.map((a) => `components/landing/${a}`)];
const PUBLICAS = ["components/publicas", "pages/publicas"].flatMap((pasta) => readdirSync(new URL(`../src/${pasta}/`, import.meta.url)).filter((a) => /\.jsx?$/.test(a) && !/^(Termos|Privacidade)/.test(a)).map((a) => `${pasta}/${a}`)); // o contrato descreve, não promete
const landing = DA_LANDING.map(ler).join("\n");

test("a landing não tem depoimento de exemplo nem número inventado", () => {
  assert.doesNotMatch(landing, /RELATOS_DEMO|Satisfação dos clientes|Imóveis publicados"/);
  assert.match(landing, /useState\(\[\]\);\s+useEffect\(\(\) => \{\s+let vivo = true;\s+api\.relatosDaParede/);
});

/* Cada nome abaixo sai daqui quando funcionar para QUALQUER imobiliária. */
test("a página de vendas não promete o que ainda não funciona", () => {
  const semComentario = (t) => t.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
  const falta = /Mercado Livre|DocuSign|parcelamento|layout independente|Publicação em Facebook|(publicação|divulgação)( automática)? (nas|em) redes|minuta[^"]*por IA/i;
  for (const arquivo of [
    ...DA_LANDING, "utils/planos.js", "utils/esquemaDaOmnimob.js", "../index.html",
    "components/BoasVindasModal.jsx", "components/TrialAviso.jsx", "components/PaginaPublica.jsx", ...PUBLICAS,
  ]) {
    assert.doesNotMatch(semComentario(ler(arquivo)), falta, arquivo);
  }
});

test("o WhatsApp comercial tem número, com o 55 na frente", () => {
  assert.match(WHATSAPP_DA_OMNIMOB, /^https:\/\/wa\.me\/55\d{11}$/);
  for (const texto of [landing, ler("pages/publicas/ContatoPage.jsx")]) {
    assert.doesNotMatch(texto, /https:\/\/wa\.me\/["'`]/);
  }
});
