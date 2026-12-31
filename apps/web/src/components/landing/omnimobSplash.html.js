/* ────────────────────────────────────────────────────────────────────────────
   A abertura da landing, uma vez por aba: a primeira metade. O símbolo dourado
   aparece sozinho; o O é desenhado no vão dele e sai voando para a direita; as
   outras letras saem de trás do O, e o logo fica inteiro.

   O `vite.config.js` põe isto no `index.html`, em vez de um componente: assim ela
   começa antes de o código chegar, e a página carrega por baixo. É só `transform`
   e `opacity` em CSS, que andam mesmo com o navegador ocupado montando as cenas:
   por isso o traço do O são duas metades de anel girando, e não um
   `stroke-dashoffset`. A segunda metade, o voo, é o `omnimobSplash.js`.

   As medidas estão no espaço do logo do cabeçalho (`tipo_header_alt.png`, 2852×603).
   ──────────────────────────────────────────────────────────────────────────── */
import { LETRAS } from "./letras.js";

const BORDA_DO_O = 1018.5; // as letras nascem atrás dela
const DIREITAS = [1368, 1685, 1847, 2196.5, 2542.5, 2851.5]; // a borda direita de M, N, I, M, O, B
const letra = (d, resto) => `<svg viewBox="0 0 1009 100" ${resto}><path d="${d}"/></svg>`;
const ARCO = '<svg viewBox="0 0 215 215"><path d="M107.5 0A107.5 107.5 0 0 0 107.5 215V184A76.5 76.5 0 0 1 107.5 31Z"/></svg>';

// Imagem de fundo, e não `<img>`: escondida, ela não é baixada, e isto está em todas as páginas.
export const marcacao = `
<div class="s-fundo"><i></i></div>
<div class="s-voa"><div class="s-palco">
  <i class="s-simbolo"></i><i class="s-simbolo s-cheio"></i>
  <div class="s-atras">${LETRAS.slice(1).map((d, n) => letra(d, `style="--n:${n};--de:${BORDA_DO_O - 4 - DIREITAS[n]}"`)).join("")}</div>
  <div class="s-o">
    <div class="s-roda"><b>${ARCO}</b><b>${ARCO}</b></div>
    <i class="s-ponta"></i>
    ${letra(LETRAS[0], 'class="s-ouro"')}${letra(LETRAS[0], 'class="s-branco"')}
  </div>
</div></div>`;

/* Marcos: 0,38 → 1,43 s o traço do O · 1,43 → 2,10 s o O voa e o símbolo se fecha atrás dele · 1,92 → 2,92 s as letras.
   O O nasce concêntrico ao vão do símbolo, um círculo de centro (250,5; 422) e raio 109, com 0,82 do tamanho.
   As duas metades do traço dividem ao meio uma curva só, a `cubic-bezier(0.65, 0, 0.35, 1)`. */
export const estilo = `
html:has(#splash:not([hidden])) { background: #0a0a0b; scrollbar-gutter: stable; }
#splash {
  --u: calc(min(1200px, 94vw - 24px) / 2852); --solta: cubic-bezier(0.16, 1, 0.3, 1);
  position: fixed; inset: 0; z-index: 2147483647; display: grid; place-items: center; overflow: hidden; pointer-events: none;
}
#splash[hidden] { display: none; }
#splash:not(.s-anda) *, #splash:not(.s-anda) ::before { animation-play-state: paused !important; } /* o relógio só corre com a primeira imagem na tela: pintá-la leva até meio segundo */
#splash :is(.s-fundo, .s-palco *) { position: absolute; }
#splash .s-fundo { inset: 0; overflow: hidden; background: #0a0a0b; }
#splash .s-fundo i { position: absolute; --r: calc(2068 * var(--u)); left: calc(50% - var(--r)); top: calc(50% - var(--r)); width: calc(2 * var(--r)); height: calc(2 * var(--r)); background: radial-gradient(closest-side, rgb(212 175 55 / 0.13), transparent 70%); animation: s-brilho 2.9s ease-out both; }
#splash .s-voa { width: calc(2852 * var(--u)); height: calc(603 * var(--u)); transform-origin: 0 0; }
#splash .s-palco { position: relative; height: 100%; animation: s-desliza 0.67s 1.43s var(--solta) both; }
#splash .s-simbolo { left: 0; top: 0; width: calc(500 * var(--u)); height: 100%; background: url(/marca-simbolo.webp) 0 0 / 100% 100%; animation: s-surge 0.45s ease-out both; }
#splash .s-cheio { background-image: url(/landing/simbolo.webp); animation: s-surge 0.49s 1.43s ease-out both; }
#splash svg { overflow: visible; }
#splash :is(.s-atras > svg, .s-ouro, .s-branco) { width: calc(2047 * var(--u)); height: calc(203 * var(--u)); fill: #fff; }
#splash .s-atras { left: calc(${BORDA_DO_O} * var(--u)); top: calc(180 * var(--u)); width: calc(1900 * var(--u)); height: calc(240 * var(--u)); overflow: hidden; }
#splash .s-atras > svg { left: calc((804 - ${BORDA_DO_O}) * var(--u)); top: calc(19.4 * var(--u)); animation: s-sai 0.55s calc(1.92s + var(--n) * 0.09s) var(--solta) both; }
#splash .s-o { left: calc(803.5 * var(--u)); top: calc(193 * var(--u)); width: calc(215 * var(--u)); height: calc(215 * var(--u)); animation: s-voo 0.67s 1.43s var(--solta) both; }
#splash :is(.s-ouro, .s-branco) { left: 0; top: calc(6.4 * var(--u)); }
#splash .s-ouro { fill: #d4af37; animation: s-surge 0.01s 1.42s both; }
#splash .s-branco { animation: s-surge 0.45s 1.45s ease-in both; }
#splash .s-roda { inset: 0; transform: scaleY(0.958); fill: #d4af37; filter: drop-shadow(0 0 calc(10 * var(--u)) rgb(212 175 55 / 0.55)); animation: s-surge 0.01s 1.44s reverse both; }
#splash .s-roda b { top: 0; right: 0; width: 50%; height: 100%; overflow: hidden; animation: s-surge 0.01s 0.38s both; } /* antes de girar, o arco escondido ainda vazava um fio */
#splash .s-roda b + b { right: auto; left: 0; }
#splash .s-roda svg { top: 0; right: 0; width: 200%; height: 100%; animation: s-gira 0.525s 0.38s cubic-bezier(0.65, 0, 0.825, 0.5) both; }
#splash .s-roda b + b svg { right: auto; left: 0; --volta: 180deg; animation-delay: 0.905s; animation-timing-function: cubic-bezier(0.175, 0.5, 0.35, 1); }
#splash .s-ponta { inset: 0; animation: s-gira 1.05s 0.38s cubic-bezier(0.65, 0, 0.35, 1) both, s-pisca 1.05s 0.38s both; --meia: 360deg; }
#splash .s-ponta::before { content: ""; position: absolute; left: calc(50% - 13 * var(--u)); top: calc(2.5 * var(--u)); width: calc(26 * var(--u)); aspect-ratio: 1; border-radius: 50%; background: #ffe9a8; box-shadow: 0 0 calc(26 * var(--u)) calc(4 * var(--u)) rgb(255 214 110 / 0.95); }
@keyframes s-brilho {
  0% { opacity: 0; transform: scale(0.3); }
  15.5% { opacity: 1; transform: scale(0.42); }
  49.3% { opacity: 1; transform: scale(0.42); animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1); }
}
@keyframes s-surge { from { opacity: 0; } to { opacity: 1; } }
@keyframes s-desliza { from { transform: translateX(41.23%); } }
@keyframes s-gira { from { transform: rotate(var(--volta, 0deg)); } to { transform: rotate(calc(var(--volta, 0deg) + var(--meia, 180deg))); } }
@keyframes s-pisca { 0%, 100% { opacity: 0; } 8%, 85% { opacity: 1; } }
@keyframes s-voo { from { transform: translate(calc(-660.5 * var(--u)), calc(121.5 * var(--u))) scale(0.82); } }
@keyframes s-sai { from { opacity: 0; transform: translateX(calc(var(--de) * var(--u))); } }`;

/* Só para quem chega pela porta da frente da Omnimob, sem sessão e com animação. O endereço espelha
   `utils/dominioVitrine.js` (no domínio de uma imobiliária, a raiz é a vitrine dela), e as chaves, `session.js` e `capacidadeDaMaquina.js`. */
export const decide = `
(function () {
  try {
    var l = location, visto = "omnimob:splash-visto", sessao = "domus.session";
    if (l.pathname !== "/" || l.hash || /[?&]teste=/.test(l.search)) return;
    if (!/^(localhost|127\\.0\\.0\\.1|(www\\.)?omnimob\\.app|.*\\.vercel\\.app)$/.test(l.hostname)) return;
    if (sessionStorage.getItem(visto) || sessionStorage.getItem(sessao) || localStorage.getItem(sessao)) return;
    if (localStorage.getItem("omnimob_efeitos") === "minimo") return;
    if (!matchMedia("(prefers-reduced-motion: no-preference) and (min-height: 500px)").matches) return;
    sessionStorage.setItem(visto, "1");
    var splash = document.getElementById("splash"), andar = function () { splash.classList.add("s-anda"); };
    splash.hidden = false;
    setTimeout(andar, 600);
    setTimeout(function () { splash.remove(); }, 15000); /* se a página não vier, ou quebrar, ninguém fica preso atrás do logo */
    new PerformanceObserver(andar).observe({ type: "paint", buffered: true });
  } catch (e) { /* sem armazenamento, sem abertura */ }
})();`;
