import test from "node:test";
import assert from "node:assert/strict";
import { chaveDaTela } from "../src/utils/chaveDaTela.js";

/* A chave recria a tela quando muda. Entre a lista e o cadastro ela NÃO pode
   mudar: o formulário que o clique em "Editar" preencheu seria jogado fora e
   reapareceria vazio, com cara de cadastro novo. */
test("a lista e o cadastro da mesma tela dividem a chave", () => {
  for (const tela of ["/usuarios", "/cargos", "/clientes", "/tipos-imovel"]) {
    assert.equal(chaveDaTela(tela), tela);
    assert.equal(chaveDaTela(`${tela}/novo`), tela);
    assert.equal(chaveDaTela(`${tela}/cmc123/atributos/novo`), tela);
  }
});

test("as outras telas continuam recriadas a cada endereço", () => {
  assert.notEqual(chaveDaTela("/imoveis/novo"), chaveDaTela("/imoveis/portfolio"));
  assert.notEqual(chaveDaTela("/suporte/12"), chaveDaTela("/suporte/13"));
  assert.equal(chaveDaTela("/usuarios-antigos"), "/usuarios-antigos");
});
