import test from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { celula, formatarCelula, montarExcel, paginaDeImpressao } from "../src/utils/exportar.js";
import { restaurar } from "../src/utils/filtrosLembrados.js";
import { lerValor } from "../src/utils/dinheiro.js";

const RELATORIO = {
  chave: "vendas", titulo: "Vendas: 1/2",
  colunas: [{ titulo: "Data", tipo: "data" }, { titulo: "Cliente", tipo: "texto" }, { titulo: "Valor", tipo: "moeda" }],
  linhas: [["2026-12-21T00:00:00.000Z", '=HYPERLINK("http://x") <b>&', 1234.5], [null, "Ana \u0001\uD83D", null]],
};

test("a planilha é um .xlsx com os valores crus, e texto nunca vira fórmula", async () => {
  const zip = await JSZip.loadAsync(await montarExcel(RELATORIO, "nodebuffer"));
  const folha = await zip.file("xl/worksheets/sheet1.xml").async("string");
  assert.match(folha, /<c s="3"><v>46377<\/v><\/c>/, "21/12/2026 é o dia 46377 do Excel");
  assert.match(folha, /<v>1234\.5<\/v>/);
  assert.match(folha, /t="inlineStr"[^>]*><is><t xml:space="preserve">=HYPERLINK\(&quot;http:\/\/x&quot;\) &lt;b&gt;&amp;/);
  assert.ok(!folha.includes("<f>"));
  assert.ok(!/[\u0001\uD800-\uDFFF]/.test(folha), "caractere inválido em XML faria o Excel recusar o arquivo");
  assert.match(await zip.file("xl/workbook.xml").async("string"), /name="Vendas  1 2"/, "nome de aba sem : e /");
});

test("data não anda de dia, hora sai em Brasília", () => {
  assert.equal(formatarCelula("2026-12-21T00:00:00.000Z", "data"), "21/12/2026");
  assert.match(formatarCelula("2026-12-21T01:30:00.000Z", "datahora"), /20\/12\/2026.*22:30/);
  assert.match(celula("2026-12-21T03:00:00.000Z", "datahora"), /<v>46377<\/v>/);
  assert.equal(formatarCelula(0.873, "percentual"), "87%");
});

test("o PDF escapa o que o cliente digitou", () => {
  const html = paginaDeImpressao(RELATORIO, { imobiliaria: "<script>" });
  assert.ok(!html.includes("<script>") && !html.includes("<b>&"));
});

test("filtro lembrado: 'até hoje' anda com o calendário, 'desde o dia 1º' não", () => {
  const padrao = { de: "2026-01-01", ate: "2026-12-21", estagio: "" };
  const de = (filtros) => restaurar(padrao, { dia: "2026-12-01", filtros }, "2026-12-21");
  assert.deepEqual(de({ de: "2026-11-02", ate: "2026-12-01", estagio: "NOVO", velho: 1 }), { de: "2026-11-22", ate: "2026-12-21", estagio: "NOVO" });
  assert.deepEqual(de({ de: "2026-01-01", ate: "2026-12-01" }), { de: "2026-01-01", ate: "2026-12-21", estagio: "" });
  // Período fechado de propósito fica como está; tipo trocado não entra.
  assert.deepEqual(de({ de: "2026-03-05", ate: "2026-04-04", estagio: 7 }), { de: "2026-03-05", ate: "2026-04-04", estagio: "" });
  assert.equal(restaurar(padrao, null), padrao);
});

test("valor digitado vira número, e o que não é valor é recusado", () => {
  assert.equal(lerValor("R$ 1.234,56"), 1234.56);
  assert.equal(lerValor("300.000"), 300000);
  assert.equal(lerValor("12.50"), 12.5);
  assert.equal(lerValor(" "), null);
  for (const ruim of ["-10", "1,234.56", "abc", "1.23.4"]) assert.ok(Number.isNaN(lerValor(ruim)), ruim);
});
