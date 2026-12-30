import test from "node:test";
import assert from "node:assert/strict";
import { dividir, lerPorcentagem, lerPreco, numero } from "../src/components/landing/Comissao.jsx";

/* A calculadora da página de vendas: o visitante digita, e as partes têm de somar o total. */

test("a conta do exemplo, e as partes que fecham com qualquer número", () => {
  assert.deepEqual(dividir(890000, 6, 40), { total: 53400, corretor: 21360, casa: 32040 });
  for (const [preco, p, parte] of [[847351, 5.55, 33.33], [99999999, 100, 50], [123, 7, 0], [1, 1, 100], [0, 6, 40], [890000, 0, 40]]) {
    const { total, corretor, casa } = dividir(preco, p, parte);
    assert.equal(corretor + casa, total, `${p}% de ${preco}, ${parte}% do corretor`);
  }
});

test("o preço ganha os pontos enquanto é digitado, e aceita um valor colado", () => {
  assert.equal(lerPreco("1500000"), "1.500.000");
  assert.equal(lerPreco("R$ 1.250.000,00"), "1.250.000");
  assert.equal(lerPreco("0890"), "890");
  assert.equal(lerPreco("abc"), "");
  assert.equal(lerPreco("123456789"), null); // nove dígitos não entram
});

test("a porcentagem aceita vírgula ou ponto e para em 100", () => {
  assert.equal(lerPorcentagem("5.5%"), "5,5");
  assert.equal(lerPorcentagem("5,"), "5,"); // no meio da digitação ainda é 5
  assert.equal(numero("5,"), 5);
  for (const naoEntra of ["150", "5,555", ",", "1,2,3"]) assert.equal(lerPorcentagem(naoEntra), null, naoEntra);
});
