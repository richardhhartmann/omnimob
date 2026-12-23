import { ladoDoPonteiro } from "./intencaoDeAgrupar.js";

/* ────────────────────────────────────────────────────────────────────────────
   ONDE A PEÇA VAI CAIR.

   Uma conta só para os dois jeitos de pôr uma peça na página: arrastar e
   colocar com um clique. O que ela responde é o que a prévia desenha e, na peça
   vinda da gaveta, é também onde ela fica ao soltar.

   ── A PRÉVIA MUDA A PÁGINA, E A CONTA É FEITA SOBRE A PÁGINA SEM ELA ──

   Abrir a vaga empurra o que vem depois. Ler as caixas com ela aberta fazia a
   decisão depender do que ela mesma causou: a prévia abria, a peça sob o
   ponteiro passava a ser outra, a prévia fechava, e piscava. As caixas são
   medidas ANTES da prévia (`caixas`), e o ponteiro é que é traduzido para lá
   (`semAVaga`): sobre a vaga, nada muda; abaixo dela, desconta-se a altura
   aberta. Assim o alvo é sempre a peça que a pessoa está VENDO sob o ponteiro.
   ──────────────────────────────────────────────────────────────────────────── */

/* Até quantos pixels FORA de uma peça o ponteiro ainda mira a borda dela. O
   respiro entre peças é de 28px (`--vitrine-espaco`); com folga para a
   margem própria de cada uma, sem chegar a "puxar" de longe. */
const FRESTA_MAXIMA = 48;

/** A peça imediatamente acima ou abaixo, pulando o que não é peça (o marcador
 *  do dnd-kit, a linha do Puck). */
export function pecaVizinha(el, posicao) {
  let atual = el;
  do {
    atual = posicao === "antes" ? atual.previousElementSibling : atual.nextElementSibling;
  } while (atual && (!atual.hasAttribute("data-puck-component") || atual.hasAttribute("data-dnd-placeholder")));
  return atual;
}

/** O ponteiro nas coordenadas da ponte, que não mudam quando a página rola. */
export function naPonte(raiz, { x, y }) {
  const base = raiz.getBoundingClientRect();
  return { x: x - base.left, y: y - base.top };
}

/**
 * As caixas de todas as peças, com a página sem prévia aberta, nas coordenadas
 * da ponte (`raiz`).
 *
 * Por geometria, e não por `elementsFromPoint`: durante o arrasto o Puck cobre a
 * prancheta com a própria sobreposição, e a pilha vinha cheia de elementos dele
 * e sem nenhuma peça. O marcador do dnd-kit (`data-dnd-placeholder`) é uma cópia
 * da arrastada com o mesmo id, e não conta; nem a própria arrastada (`foraId`),
 * que anda com o ponteiro e seria sempre a resposta.
 */
export function medirPecas(raiz, foraId = null) {
  const base = raiz.getBoundingClientRect();
  const caixas = [];
  for (const el of raiz.querySelectorAll("[data-puck-component]:not([data-dnd-placeholder])")) {
    if (foraId && el.getAttribute("data-puck-component") === foraId) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const left = r.left - base.left;
    const top = r.top - base.top;
    caixas.push({ el, r: { left, top, width: r.width, height: r.height, right: left + r.width, bottom: top + r.height } });
  }
  return caixas;
}

/** Onde o ponteiro estaria se a vaga não estivesse aberta; `null` = sobre ela. */
export function semAVaga(y, { posicao, rect, vaga }) {
  const topo = posicao === "antes" ? rect.top : rect.bottom;
  if (y < topo) return y;
  return y <= topo + vaga ? null : y - vaga;
}

/* A MENOR caixa que contém o ponto: a peça de dentro de uma seção vence a seção,
   que contém o mesmo ponto. Na fresta entre duas peças nenhuma contém, e vale a
   borda mais próxima — é ali que se solta para pôr ENTRE as duas. */
function pecaSob(x, y, caixas) {
  let achada = null;
  let menor = Infinity;
  for (const c of caixas) {
    const { r } = c;
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
    if (r.width * r.height < menor) { menor = r.width * r.height; achada = c; }
  }
  if (achada) return { ...achada, naFresta: false };
  menor = FRESTA_MAXIMA;
  for (const c of caixas) {
    const { r } = c;
    if (x < r.left || x > r.right) continue;
    const distancia = y < r.top ? r.top - y : y - r.bottom;
    if (distancia < menor) { menor = distancia; achada = c; }
  }
  return achada && { ...achada, naFresta: true };
}

/**
 * O destino do ponteiro. Devolve a PRÓPRIA `mira` quando nada mudou, `null`
 * quando não há peça ali, ou a mira nova:
 *
 *   { modo: "colunas",  el, rect, caixas, lado }      na faixa lateral da peça
 *   { modo: "empilhar", el, rect, caixas, posicao }   acima ou abaixo dela
 *
 * @param {object|null} mira  a mira no ar, com a `vaga` que a prévia abriu
 * @param {Array} caixas      de `medirPecas`; só é lida quando não há mira
 * @param {(el) => boolean} cabe  a peça aceita outra ao lado?
 * @param {(el) => Element} subir  a peça acima/abaixo da qual se empilha
 */
export function mirar({ x, y }, mira, caixas, { cabe = () => true, subir = (el) => el } = {}) {
  const ladoEm = (el, r) => {
    const lado = ladoDoPonteiro(r, x);
    return lado && cabe(el) ? lado : null;
  };

  if (mira) {
    const r = mira.rect;
    const naLargura = x >= r.left && x <= r.right;
    const lado = naLargura && y >= r.top && y <= r.bottom ? ladoEm(mira.el, r) : null;
    if (mira.modo === "colunas") {
      if (lado) return lado === mira.lado ? mira : { ...mira, lado };
    } else if (!lado) {
      const semVaga = semAVaga(y, mira);
      if (semVaga !== null) y = semVaga;
      else if (naLargura) return mira;
    }
    caixas = mira.caixas;
  }

  const sob = pecaSob(x, y, caixas);
  if (!sob) return null;
  const lado = sob.naFresta ? null : ladoEm(sob.el, sob.r);
  if (lado) return { modo: "colunas", el: sob.el, rect: sob.r, caixas, lado };

  const el = subir(sob.el);
  const rect = caixas.find((c) => c.el === el)?.r || sob.r;
  const posicao = y < rect.top + rect.height / 2 ? "antes" : "depois";
  /* "Depois desta" e "antes da próxima" são a mesma vaga: trocar uma pela outra
     fecharia e reabriria a prévia no mesmo lugar. */
  if (mira?.modo === "empilhar" && (mira.el === el
    ? mira.posicao === posicao
    : mira.posicao !== posicao && pecaVizinha(mira.el, mira.posicao) === el)) return mira;
  return { modo: "empilhar", el, rect, caixas, posicao };
}
