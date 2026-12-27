import test from "node:test";
import assert from "node:assert/strict";
import "./helpers.js";
import { lerDiagnostico } from "../src/services/healthService.js";

test("o diagnóstico separa pooler de distância, e aponta os dois quando há os dois", () => {
  assert.match(lerDiagnostico(185, 890), /5 idas.*mesma região/);
  assert.doesNotMatch(lerDiagnostico(185, 190), /idas/);
  assert.doesNotMatch(lerDiagnostico(20, 200), /mesma região/);
  assert.match(lerDiagnostico(2, 8), /dentro do esperado/);
});
