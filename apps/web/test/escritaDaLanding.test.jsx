import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { comEscrita } from "../src/components/landing/Escrita.jsx";

/* O logo entra no lugar do nome, e a frase continua inteira para quem ouve, busca ou copia a página. */
test("a escrita do logo troca os dois nomes sem mexer no texto nem no endereço", () => {
  const frase = "A Omnimob e o Omniflow, em contato@omnimob.app";
  const html = renderToStaticMarkup(<p>{comEscrita(frase)}</p>);
  assert.equal(html.match(/<svg/g).length, 2);
  assert.equal(html.replace(/<[^>]+>/g, "").replace(/\s/g, " "), frase);
});
