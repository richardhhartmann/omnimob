import assert from "node:assert/strict";
import test from "node:test";
import { readdirSync, readFileSync } from "node:fs";

/* `@property` vale para a página inteira, e o CSS de uma rota continua carregado na seguinte: a rua das Vitrines registrou
   `--p` como número, e o Contato, que usava `--p` como tamanho, abria desmontado depois dela. */
test("medida registrada com @property só é usada na folha que a registra", () => {
  const src = new URL("../src/", import.meta.url);
  const folhas = readdirSync(src, { recursive: true }).filter((a) => a.endsWith(".css")).map((a) => [a, readFileSync(new URL(a.replaceAll("\\", "/"), src), "utf8")]);
  const registros = folhas.flatMap(([arquivo, css]) => [...css.matchAll(/@property\s+(--[\w-]+)/g)].map((m) => [m[1], arquivo]));
  assert.ok(registros.length);
  for (const [nome, dona] of registros) {
    const fora = folhas.filter(([arquivo, css]) => arquivo !== dona && new RegExp(`${nome}(?![\\w-])`).test(css)).map(([a]) => a);
    assert.deepEqual(fora, [], `${nome}, de ${dona}`);
  }
});
