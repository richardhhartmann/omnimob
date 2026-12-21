import test from "node:test";
import assert from "node:assert/strict";
import { lerSegredo } from "../src/services/segredos.js";
import { problemaDaSenha } from "../src/services/regraDeSenha.js";
import { ipDoCliente } from "../src/middlewares/ipDoCliente.js";

/* Regras puras, sem banco: o segredo padrão está num repositório público, e o IP
   errado faz todo limite por pessoa valer para a internet inteira de uma vez. */

test("segredo: produção não sobe com o valor de desenvolvimento", () => {
  assert.equal(lerSegredo({}), "omnimob-dev-secret");
  assert.throws(() => lerSegredo({ NODE_ENV: "production" }), /JWT_SECRET/);
  assert.throws(() => lerSegredo({ RENDER: "true" }), /JWT_SECRET/);
  assert.throws(() => lerSegredo({ RENDER: "true", JWT_SECRET: "omnimob-dev-secret" }), /JWT_SECRET/);
  assert.equal(lerSegredo({ NODE_ENV: "production", JWT_SECRET: "um-segredo-de-verdade" }), "um-segredo-de-verdade");
});

test("senha nova: tamanho e as óbvias", () => {
  assert.match(problemaDaSenha("1234567"), /8 caracteres/);
  assert.match(problemaDaSenha(undefined), /8 caracteres/);
  assert.ok(problemaDaSenha("Senha123"));
  assert.equal(problemaDaSenha("casa-azul-42"), null);
});

test("ip: o cabeçalho do Cloudflare só vale no Render", () => {
  const antes = process.env.RENDER;
  const pedir = () => { const req = { ip: "10.0.0.1", headers: { "cf-connecting-ip": "203.0.113.9" } }; ipDoCliente(req, null, () => {}); return req.ip; };
  delete process.env.RENDER;
  assert.equal(pedir(), "10.0.0.1", "fora do Render o cabeçalho vem do próprio cliente");
  process.env.RENDER = "true";
  assert.equal(pedir(), "203.0.113.9");
  if (antes === undefined) delete process.env.RENDER; else process.env.RENDER = antes;
});
