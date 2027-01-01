/* A tabela de um relatório (`GET /api/relatorios/:chave/dados`) em planilha ou
   em PDF. O servidor manda valores crus e o tipo de cada coluna; formatar é aqui.

   A planilha é escrita à mão, em cima do `jszip` que já vem com o gerador de
   PPTX: é um .zip com seis XMLs pequenos, e uma biblioteca de Excel pesaria
   mais que o painel. O PDF é a impressão do navegador, com "Salvar como PDF". */

const FUSO = "America/Sao_Paulo";
const MAX_LINHAS_PDF = 2000;

const ENTIDADE = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
// Caractere de controle ou meio emoji quebra o XML: o Excel recusaria o arquivo.
// eslint-disable-next-line no-control-regex
const PROIBIDOS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
const esc = (v) => String(v).replace(PROIBIDOS, "").replace(/[&<>"]/g, (c) => ENTIDADE[c]);

export function formatarCelula(valor, tipo) {
  if (valor === null || valor === undefined || valor === "") return "";
  if (tipo === "moeda") return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  if (tipo === "percentual") return `${Math.round(valor * 100)}%`;
  if (tipo === "data") return new Date(valor).toLocaleDateString("pt-BR", { timeZone: "UTC" });
  if (tipo === "datahora") return new Date(valor).toLocaleString("pt-BR", { timeZone: FUSO, dateStyle: "short", timeStyle: "short" });
  if (tipo === "numero") return Number(valor).toLocaleString("pt-BR");
  return String(valor);
}

/* O número de série do Excel: dias desde 30/12/1899. A planilha não tem fuso,
   então a hora já vai a de Brasília. */
const serial = (valor, tipo) => (Date.parse(valor) - (tipo === "datahora" ? 3 * 3600_000 : 0)) / 864e5 + 25569;
const ESTILO = { moeda: 2, data: 3, datahora: 4, percentual: 5 };

export function celula(valor, tipo) {
  if (valor === null || valor === undefined || valor === "") return "<c/>";
  if (tipo === "data" || tipo === "datahora") return `<c s="${ESTILO[tipo]}"><v>${serial(valor, tipo)}</v></c>`;
  if (["numero", "moeda", "percentual"].includes(tipo)) return `<c s="${ESTILO[tipo] || 0}"><v>${Number(valor)}</v></c>`;
  // `inlineStr` é sempre texto: um nome que começa com "=" não vira fórmula.
  return `<c t="inlineStr"><is><t xml:space="preserve">${esc(String(valor).slice(0, 32000))}</t></is></c>`;
}

const coluna = (n) => (n < 26 ? "" : String.fromCharCode(64 + Math.floor(n / 26))) + String.fromCharCode(65 + (n % 26));

export function folha({ colunas, linhas }) {
  const largura = (c, i) => Math.min(60, Math.max(12, c.titulo.length + 4, ...linhas.slice(0, 200).map((l) => formatarCelula(l[i], c.tipo).length + 2)));
  const cabecalho = colunas.map((c) => `<c s="1" t="inlineStr"><is><t>${esc(c.titulo)}</t></is></c>`).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${colunas.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${largura(c, i)}" customWidth="1"/>`).join("")}</cols><sheetData><row>${cabecalho}</row>${linhas.map((l) => `<row>${colunas.map((c, i) => celula(l[i], c.tipo)).join("")}</row>`).join("")}</sheetData><autoFilter ref="A1:${coluna(colunas.length - 1)}${linhas.length + 1}"/></worksheet>`;
}

const ESTILOS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="3"><numFmt numFmtId="164" formatCode="&quot;R$&quot;\\ #,##0.00"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/><numFmt numFmtId="166" formatCode="dd/mm/yyyy\\ hh:mm"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="9" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`;

export async function montarExcel(relatorio, tipo = "blob") {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const pacote = "http://schemas.openxmlformats.org/package/2006";
  const planilha = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  // Nome de aba: até 31 caracteres e sem os sete que o Excel proíbe.
  const aba = esc(relatorio.titulo.replace(/[\\/?*[\]:]/g, " ").slice(0, 31));
  zip.file("[Content_Types].xml", `${xml}<Types xmlns="${pacote}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${planilha}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${planilha}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${planilha}.styles+xml"/></Types>`);
  zip.file("_rels/.rels", `${xml}<Relationships xmlns="${pacote}/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  zip.file("xl/workbook.xml", `${xml}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets><sheet name="${aba}" sheetId="1" r:id="rId1"/></sheets></workbook>`);
  zip.file("xl/_rels/workbook.xml.rels", `${xml}<Relationships xmlns="${pacote}/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`);
  zip.file("xl/styles.xml", ESTILOS);
  zip.file("xl/worksheets/sheet1.xml", folha(relatorio));
  return zip.generateAsync({ type: tipo, compression: "DEFLATE" });
}

export async function baixarExcel(relatorio) {
  const url = URL.createObjectURL(await montarExcel(relatorio));
  Object.assign(document.createElement("a"), { href: url, download: `${relatorio.chave}-${new Date().toLocaleDateString("en-CA")}.xlsx` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function paginaDeImpressao({ titulo, colunas, linhas }, { imobiliaria = "", periodo = "" } = {}) {
  const direita = (t) => (["numero", "moeda", "percentual"].includes(t) ? ' class="n"' : "");
  const mostradas = linhas.slice(0, MAX_LINHAS_PDF);
  const emitido = `emitido em ${new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}`;
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>
@page { size: A4 ${colunas.length > 6 ? "landscape" : "portrait"}; margin: 12mm; }
body, :host { font: 10px/1.4 system-ui, sans-serif; color: #111; margin: 0; } h1 { font-size: 17px; margin: 0 0 2px; } p { margin: 0 0 12px; color: #555; }
table { width: 100%; border-collapse: collapse; } thead { display: table-header-group; } tr { break-inside: avoid; }
th, td { text-align: left; padding: 4px 6px; border-bottom: 1px solid #ddd; vertical-align: top; overflow-wrap: anywhere; } th { border-bottom: 1.5px solid #111; } .n { text-align: right; white-space: nowrap; }
</style></head><body><h1>${esc(titulo)}</h1><p>${[imobiliaria, periodo, emitido].filter(Boolean).map(esc).join(" · ")}</p>
<table><thead><tr>${colunas.map((c) => `<th${direita(c.tipo)}>${esc(c.titulo)}</th>`).join("")}</tr></thead><tbody>${mostradas.map((l) => `<tr>${colunas.map((c, i) => `<td${direita(c.tipo)}>${esc(formatarCelula(l[i], c.tipo))}</td>`).join("")}</tr>`).join("")}</tbody></table>
${linhas.length > mostradas.length ? `<p style="margin-top:12px">Mostrando as primeiras ${MAX_LINHAS_PDF.toLocaleString("pt-BR")} de ${linhas.length.toLocaleString("pt-BR")} linhas. O Excel traz todas.</p>` : ""}</body></html>`;
}

/* O Safari do iPhone e do iPad (que se apresenta como Mac) não imprime um quadro: sai a página em
   volta dele, ou uma folha em branco. Lá a folha entra na própria página, e o CSS só a mostra no papel
   (`.folha-de-impressao`). O aviso de fim chega antes da hora, então quem a tira é o próximo toque. */
function imprimirNaPagina(html) {
  const pagina = new DOMParser().parseFromString(html, "text/html");
  const folha = Object.assign(document.createElement("div"), { className: "folha-de-impressao" });
  folha.attachShadow({ mode: "open" }).append(pagina.querySelector("style"), ...pagina.body.childNodes);
  document.body.append(folha);
  window.print();
  window.addEventListener("pointerdown", () => folha.remove(), { once: true, capture: true });
}

/* Num quadro escondido, e não numa janela nova: depois da espera do servidor o
   navegador bloquearia a janela. */
export function imprimir(relatorio, contexto) {
  const html = paginaDeImpressao(relatorio, contexto);
  if (/iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) return imprimirNaPagina(html);
  const quadro = document.createElement("iframe");
  quadro.setAttribute("aria-hidden", "true");
  quadro.style.cssText = "position:fixed;width:0;height:0;border:0;visibility:hidden";
  quadro.srcdoc = html;
  quadro.onload = () => {
    quadro.contentWindow.onafterprint = () => setTimeout(() => quadro.remove(), 500);
    quadro.contentWindow.focus();
    quadro.contentWindow.print();
  };
  document.body.appendChild(quadro);
}
