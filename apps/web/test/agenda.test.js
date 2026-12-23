import { test } from "node:test";
import assert from "node:assert/strict";
import { chaveDoDia, diasDaVista, intervalo, porDia } from "../src/utils/agenda.js";
import { segundosAte } from "../src/utils/inatividade.js";

test("a semana começa na segunda, inclusive quando hoje é domingo", () => {
  const semana = diasDaVista(new Date(2026, 11, 27), "semana").map(chaveDoDia); // domingo
  assert.deepEqual([semana[0], semana[6], semana.length], ["2026-12-21", "2026-12-27", 7]);
});

test("o mês vem em semanas inteiras, e cabe no teto de 62 dias da API", () => {
  for (let m = 0; m < 24; m++) {
    const dias = diasDaVista(new Date(2026, m, 15), "mes");
    assert.equal(dias.length % 7, 0);
    assert.ok(dias.length <= 42);
    assert.equal(dias[0].getDay(), 1);
    assert.ok(dias.map(chaveDoDia).includes(chaveDoDia(new Date(2026, m, 1))));
    assert.ok(dias.map(chaveDoDia).includes(chaveDoDia(new Date(2026, m + 1, 0))));
  }
});

test("o compromisso cai no dia em que começa, no fuso de quem olha", () => {
  const c = { inicio: new Date(2026, 11, 21, 23, 30).toISOString() };
  assert.deepEqual(Object.keys(porDia([c])), ["2026-12-21"]);
});

test("fim antes do início é madrugada do dia seguinte", () => {
  const horas = (i) => (new Date(i.fim) - new Date(i.inicio)) / 3600e3;
  assert.equal(horas(intervalo("2026-12-21", "10:00", "11:00")), 1);
  assert.equal(horas(intervalo("2026-12-31", "22:00", "02:00")), 4);
});

test("a inatividade avisa no último minuto e vence no minuto exato", () => {
  assert.equal(segundosAte(0, 15, 14 * 60_000), 60);
  assert.equal(segundosAte(0, 15, 15 * 60_000 - 1), 1);
  assert.equal(segundosAte(0, 15, 15 * 60_000), 0);
});
