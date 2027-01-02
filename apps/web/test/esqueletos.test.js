import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

/* Tela que espera o servidor mostra a forma do que vem (`components/Skeleton.jsx`),
   e não um texto. O Registro de Atividade e o super-admin inteiro ficaram sem isso
   até alguém reparar; aqui a próxima tela aparece antes. */
const src = new URL("../src/", import.meta.url);

/* Fora da regra: baixam um pedaço de código ou uma foto 360°, e não dados. */
const LIVRES = /landing|publicas|novidades|Panorama360|ShowcasePropertyGrid/;

test("nenhuma tela espera com texto no lugar do esqueleto", () => {
  const telas = readdirSync(src, { recursive: true }).map((f) => f.replaceAll("\\", "/"))
    .filter((f) => /^(pages|components)\/.*\.jsx$/.test(f) && !LIVRES.test(f));
  assert.ok(telas.length > 100, "a varredura precisa achar as telas");
  const textos = telas.filter((f) => /<(p|div|span)[^>]*>\s*(\/\/ )?(carregando|lendo as?|medindo)\b[^<{]*(…|\.\.\.)\s*<\//i.test(readFileSync(new URL(f, src), "utf8")));
  assert.deepEqual(textos, []);
});

test("no Omniflow, a falha do servidor não vira convite para cadastrar o primeiro", () => {
  const pasta = new URL("pages/flow/", src);
  const comConvite = readdirSync(pasta).filter((f) => readFileSync(new URL(f, pasta), "utf8").includes("<ConviteDeCriacao"));
  assert.ok(comConvite.length >= 3, "a varredura precisa achar as telas com convite");
  assert.deepEqual(comConvite.filter((f) => !/const semNenhuma? = [^;]*!falhou/.test(readFileSync(new URL(f, pasta), "utf8"))), []);
});
