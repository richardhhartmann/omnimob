import test from "node:test";
import assert from "node:assert/strict";
import { formatCpfCnpj } from "../src/utils/masks.js";

test("CPF até 11 dígitos, CNPJ depois, dígito a dígito e sem perder nada", () => {
  let v = "";
  for (const d of "12345678909") v = formatCpfCnpj(v + d);
  assert.equal(v, "123.456.789-09");
  for (const d of "123") v = formatCpfCnpj(v + d);
  assert.equal(v, "12.345.678/9091-23");
  assert.equal(formatCpfCnpj(v.slice(0, -4)), "123.456.789-09");
  assert.equal(formatCpfCnpj(null), "");
});
