import assert from "node:assert/strict";
import test from "node:test";
import { redesenharAoVoltar } from "../src/components/landing/cidade.js";

test("o navegador que descartou o desenho o recebe de volta, com a medida e a cena que estavam na tela", () => {
  const canvas = new EventTarget();
  const feito = [];
  const peca = redesenharAoVoltar(canvas, { medir: (d) => { feito.push(d); return { largura: 10 }; }, desenhar: (cena) => { feito.push(cena); } });
  canvas.dispatchEvent(new Event("contextrestored")); // antes do primeiro desenho, nada a refazer
  assert.deepEqual(peca.medir(2), { largura: 10 });
  peca.desenhar("manhã");
  peca.desenhar("noite");
  canvas.dispatchEvent(new Event("contextrestored"));
  assert.deepEqual(feito, [2, "manhã", "noite", 2, "noite"]);
});
