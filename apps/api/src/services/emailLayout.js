/**
 * ─── Layout dos e-mails ──────────────────────────────────────────────────────
 * Corpo padrão de toda mensagem que a Omnimob manda, com a identidade da
 * landing (`web/src/components/landing/base.css`): folha branca sobre papel,
 * tinta roxo-escura, botão de latão, e a cidade no topo.
 *
 * POR QUE TABELA E ESTILO INLINE: cliente de e-mail não é navegador. Gmail
 * remove `<style>` em boa parte dos casos, Outlook desktop renderiza com o motor
 * do Word (sem flex, sem grid, sem border-radius de verdade). Então tudo aqui é
 * `<table>` aninhada com atributos e `style=""` em cada célula — feio de ler,
 * mas é o que chega inteiro do outro lado. O `<style>` do `<head>` só melhora o
 * que já funciona sem ele.
 *
 * Cada peça devolve string de HTML e é combinável: monte o miolo com as funções
 * e passe para `layoutEmail`.
 */

const COR = {
  fundo: "#f6f5fb",
  superficie: "#ffffff",
  superficie2: "#f6f5fb",
  linha: "#e4e2ec",
  forte: "#17132a",
  suave: "#514d62",
  apagado: "#6b677b",
  latao: "#d4af37",
  lataoClaro: "#fbf4dc",
  lataoFundo: "#856518",
  roxo: "#5f3bd2",
  noite: "#0b0a16",
};

/* A cidade da landing em três horas do dia: `cidade.js` desenhada em 1200×350,
   com o logo por cima. A hora é o tom da mensagem:
     · manha: boa notícia, coisa que começa;
     · entardecer: prazo que está acabando;
     · noite: todo o resto. */
const CENAS = "https://omnimob.app/email";

const FONTE =
  "'Schibsted Grotesk',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const MONO = "'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace";

/** Escapa texto vindo do usuário antes de entrar no HTML. */
export function esc(valor) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ─── Peças ───────────────────────────────────────────────────────────────────
// As que recebem `texto` escapam sozinhas; as que recebem `html`, não.

/** A linha curta acima do título, que diz de que assunto é a mensagem. */
export function etiqueta(texto) {
  return `<p style="margin:0 0 10px;font-family:${FONTE};font-size:14px;line-height:1.4;font-weight:600;color:${COR.lataoFundo};">${esc(
    texto,
  )}</p>`;
}

export function titulo(texto) {
  return `<h1 class="titulo" style="margin:0 0 16px;font-family:${FONTE};font-size:31px;line-height:1.1;font-weight:700;letter-spacing:-0.034em;color:${COR.forte};">${esc(
    texto,
  )}</h1>`;
}

export function paragrafo(html) {
  return `<p style="margin:0 0 18px;font-family:${FONTE};font-size:16px;line-height:1.6;color:${COR.suave};">${html}</p>`;
}

/** Observação de rodapé do miolo: o que vale saber, mas não é o assunto. */
export function nota(html) {
  return `<p style="margin:0 0 16px;font-family:${FONTE};font-size:14px;line-height:1.55;color:${COR.apagado};">${html}</p>`;
}

/** Destaque dentro de um parágrafo. */
export function forte(texto) {
  return `<strong style="color:${COR.forte};font-weight:650;">${esc(texto)}</strong>`;
}

/* Botão em tabela, não em <a> com padding: o Outlook ignora padding em link e o
   botão viraria só um texto sublinhado. */
export function botao(rotulo, href, { vazado = false } = {}) {
  const fundo = vazado ? COR.superficie : COR.latao;
  return `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 22px;">
    <tr>
      <td align="center" bgcolor="${fundo}" style="border-radius:10px;border:1.5px solid ${vazado ? "#c9c6d6" : COR.latao};">
        <a href="${esc(href)}" target="_blank"
           style="display:inline-block;padding:14px 24px;font-family:${FONTE};font-size:16px;line-height:1.2;font-weight:650;
                  letter-spacing:-0.01em;color:${vazado ? COR.forte : "#1a1405"};text-decoration:none;border-radius:10px;">${esc(rotulo)}</a>
      </td>
    </tr>
  </table>`;
}

/** Caixa de aviso. `atencao` é para o que tem prazo ou consequência. */
export function aviso(html, { atencao = false } = {}) {
  return `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 22px;">
    <tr>
      <td bgcolor="${atencao ? COR.lataoClaro : COR.superficie2}" style="border-radius:12px;padding:16px 18px;font-family:${FONTE};font-size:15px;line-height:1.55;color:${COR.suave};">${html}</td>
    </tr>
  </table>`;
}

/** O que outra pessoa escreveu, com as quebras de linha dela. */
export function citacao(texto) {
  return `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 22px;">
    <tr>
      <td bgcolor="${COR.superficie2}" style="border-radius:12px;padding:18px 20px;font-family:${FONTE};font-size:16px;line-height:1.6;color:${COR.forte};white-space:pre-wrap;word-break:break-word;">${esc(texto)}</td>
    </tr>
  </table>`;
}

/** Lista de pares rótulo/valor — usada para credenciais e resumos. */
export function dados(linhas) {
  const celulas = linhas
    .map(
      ({ rotulo, valor, mono = false }, n) => {
        const borda = n ? `border-top:1px solid ${COR.linha};` : "";
        return `
      <tr>
        <td class="rotulo" width="34%" style="${borda}padding:12px 14px 12px 0;font-family:${FONTE};font-size:14px;line-height:1.45;color:${COR.apagado};vertical-align:top;">${esc(rotulo)}</td>
        <td style="${borda}padding:12px 0;font-family:${mono ? MONO : FONTE};font-size:${mono ? 14 : 15}px;line-height:1.45;font-weight:${
          mono ? 400 : 600
        };color:${COR.forte};vertical-align:top;word-break:break-word;">${esc(valor)}</td>
      </tr>`;
      },
    )
    .join("");
  return `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 22px;">
    ${celulas}
  </table>`;
}

/** Lista de itens com marcador. */
export function itens(lista) {
  const linhas = lista
    .map(
      (t) => `
      <tr>
        <td width="24" valign="top" style="padding:0 0 9px;font-family:${FONTE};font-size:15px;line-height:1.5;font-weight:700;color:${COR.roxo};">&#10003;</td>
        <td style="padding:0 0 9px;font-family:${FONTE};font-size:15px;line-height:1.5;color:${COR.suave};">${esc(t)}</td>
      </tr>`,
    )
    .join("");
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 20px;">${linhas}</table>`;
}

/** Link cru, para quem não consegue clicar no botão. */
export function linkDeReserva(href) {
  return `
  <p style="margin:0 0 20px;font-family:${FONTE};font-size:13px;line-height:1.5;color:${COR.apagado};">
    Se o botão não funcionar, copie e cole este endereço no navegador:<br>
    <a href="${esc(href)}" style="color:${COR.roxo};text-decoration:underline;word-break:break-all;">${esc(href)}</a>
  </p>`;
}

export function divisor() {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:6px 0 24px;">
    <tr><td style="height:1px;background:${COR.linha};line-height:1px;font-size:0;">&nbsp;</td></tr>
  </table>`;
}

// ─── Envelope ────────────────────────────────────────────────────────────────

/**
 * Monta o e-mail completo.
 * @param {string|string[]} conteudo  HTML do miolo (use as peças acima)
 * @param {string} preheader Trecho que o cliente mostra ao lado do assunto.
 *                           Sem ele, aparece o começo do HTML — sempre feio.
 * @param {string} rodape    Texto puro; sai escapado.
 * @param {"noite"|"manha"|"entardecer"} cena  A hora do dia no topo.
 */
export function layoutEmail({ conteudo, preheader = "", rodape = "", cena = "noite" }) {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>Omnimob</title>
<!--[if mso]><style>* { font-family: Arial, sans-serif !important; }</style><![endif]-->
<!--[if !mso]><!--><link href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;600;700&display=swap" rel="stylesheet"><!--<![endif]-->
<style>
  :root { color-scheme: light; }
  @media (max-width: 520px) {
    .fora { padding: 0 0 28px !important; }
    .folha { border-radius: 0 !important; }
    .miolo { padding: 28px 22px 14px !important; }
    .titulo { font-size: 27px !important; }
    .rotulo { width: 38% !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${COR.fundo};">
  <!-- Preheader: visível na lista de mensagens, invisível no corpo aberto. -->
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;height:0;width:0;">
    ${esc(preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;
  </div>

  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${COR.fundo}">
    <tr>
      <td class="fora" align="center" style="padding:32px 16px;">

        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="600" style="width:100%;max-width:600px;">

          <tr>
            <td class="folha" bgcolor="${COR.superficie}" style="border-radius:20px;overflow:hidden;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <!-- O fundo e a letra são para quem bloqueia imagem: aparece o nome sobre a noite. -->
                  <td bgcolor="${COR.noite}" style="font-family:${FONTE};font-size:22px;font-weight:700;color:#ffffff;">
                    <img src="${CENAS}/${cena}.jpg" width="600" alt="Omnimob" style="display:block;width:100%;height:auto;border:0;">
                  </td>
                </tr>
                <tr>
                  <td class="miolo" style="padding:34px 40px 18px;">
                    ${[conteudo].flat().join("")}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td align="center" style="padding:22px 20px 0;font-family:${FONTE};font-size:13px;line-height:1.6;color:${COR.apagado};">
              ${esc(rodape || "Omnimob, gestão imobiliária e vitrine digital.")}<br>
              <a href="https://omnimob.app" style="color:${COR.apagado};text-decoration:underline;">omnimob.app</a>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export const CORES_EMAIL = COR;
