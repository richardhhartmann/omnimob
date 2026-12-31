import { useEffect, useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { trocando } from "../../utils/transicaoDePagina.js";
import { useEfeitos } from "../Efeitos.jsx";
import { criarCidade } from "./cidade.js";
import { ensaiar } from "./ensaio.js";
import { falta } from "./omnimobSplash.js";
import "./rolagem.css";

gsap.registerPlugin(ScrollTrigger);

/* ────────────────────────────────────────────────────────────────────────────
   A rolagem é o relógio. Cada parte da história é uma seção com um `.lp-palco`,
   que gruda na tela, e uma linha do tempo. Quanto a pessoa rola para cada unidade
   dela é o `RITMO`, um só para a página inteira. A altura da seção sai da linha do
   tempo (`--curso`), então mudar o tempo de uma cena é mudar um número no roteiro.

   Sem movimento (animações em "Nenhuma", `prefers-reduced-motion` ou celular
   deitado) nada disto é montado: o CSS sozinho mostra cada cena já pronta.
   ──────────────────────────────────────────────────────────────────────────── */

/** O andamento: maior é mais devagar. Uma unidade da linha do tempo são `vh` da tela, e nunca menos que `px`: a roda do mouse
 *  anda sempre os mesmos 100px, e num notebook a história passaria voando. */
const RITMO = { vh: 1.6, px: 15 };
/** No celular a barra do navegador some e volta, e o `vh` do script não é o do CSS: o passo é só em px. E o dedo anda menos que a roda. */
const NO_CELULAR = 11;
const CELULAR = "(max-width: 899px) and (min-height: 500px)"; // deitado não cabe a cena: fica o estado final
const passo = () => (window.matchMedia(CELULAR).matches ? NO_CELULAR : Math.max((RITMO.vh * window.innerHeight) / 100, RITMO.px));
/** De unidades para px de rolagem, e o contrário. */
export const emPx = (unidades) => unidades * passo();
export const emUnidades = (px) => px / passo();

/** Quanto a cena pronta ainda segura a tela, para ninguém passar por ela sem ler. */
export const RESPIRO = 36;

/** O fim de uma fase: a cena cede um pouco, como um elástico, e segura. É só mais chão: a roda continua da pessoa. */
export const respirar = (tl, alvo, em = ">", duration = RESPIRO) => tl.to(alvo, { y: -18, duration, ease: "power3.out" }, em);

/** Pelo Tab, um controle recebe o foco antes de a cena mostrá-lo: a página desce até ele. `em` é quando ele já está à vista. */
export function descobrir(ev, em) {
  const secao = ev.currentTarget.closest("section");
  const y = secao.offsetTop + emPx(em);
  if ("animada" in secao.dataset && ev.target.matches(":focus-visible") && window.scrollY < y) window.scrollTo(0, y);
}

/** O desenho no `.lp-cidade` da seção: a cidade ou, na página Sobre, a maquete. `estado` é o que a rolagem altera
 *  (ver `cidade.js`); parada, custa zero. */
function porCidade(secao, ceu, densidade, criar) {
  const tela = secao.querySelector(".lp-cidade");
  const pintura = criar(tela);
  const estado = { ...ceu };
  const desenhar = (extra) => pintura.desenhar({ ...estado, ...extra });
  // `quadro` redesenha quando a janela muda de tamanho; a cena que tem mais o que medir põe o dela.
  const cidade = { estado, desenhar, densidade, quadro: desenhar, tamanho: pintura.medir(densidade) };
  cidade.medir = () => { cidade.tamanho = pintura.medir(cidade.densidade); cidade.quadro(); };
  const observador = new ResizeObserver(cidade.medir);
  observador.observe(tela);
  const comFonte = () => cidade.quadro(); // o que o desenho escreve espera a fonte chegar
  document.fonts.addEventListener("loadingdone", comFonte);
  cidade.parar = () => { observador.disconnect(); document.fonts.removeEventListener("loadingdone", comFonte); };
  return cidade;
}

function montarCena(secao, montar, cidade, celular) {
  secao.dataset.animada = ""; // antes de montar: o roteiro mede as peças no palco
  const tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });
  const desfazer = montar(tl, gsap.utils.selector(secao), cidade, celular);
  secao.style.setProperty("--curso", `calc(${tl.labels.saida ?? tl.duration()} * ${celular ? `${NO_CELULAR}px` : `max(${RITMO.vh}vh, ${RITMO.px}px)`})`);
  return { tl, desfazer: () => { desfazer?.(); delete secao.dataset.animada; } };
}

/* ── A vez de cada cena ── Montar uma cena para a tela por um instante, até 0,3 s. Na primeira visita só a de cima se monta
   na hora: as outras vão uma a uma enquanto o logo da abertura acende, esperam enquanto ele voa e a cidade acorda, e acabam
   depois. Quem clica ou tecla antes disso recebe todas: um link do menu precisa da página na altura certa.
   Quem vem de outra página do site também recebe a de cima na hora, e as outras durante a viagem (`transicaoDePagina.js`). */
const fila = [];
let andando = false;
const viajando = () => Boolean(document.documentElement.dataset.andar);
const tocou = () => { if (!document.querySelector('[data-chegando="marca"]')) while (fila.length) fila.shift()(); };
function andar() {
  const cabe = viajando() || falta() > 300;
  if (cabe || !document.querySelector("[data-chegando]")) fila.shift()?.();
  andando = fila.length > 0;
  if (andando) setTimeout(andar, cabe ? 0 : 100);
}
/** Devolve quem desiste da vez. */
function naVez(secao, montar) {
  const abaixo = viajando() && !window.location.hash && secao.offsetTop > window.innerHeight;
  if (!abaixo && !document.querySelector('[data-chegando="marca"]')) { montar(); return () => {}; }
  fila.push(montar);
  if (!andando) { andando = true; requestAnimationFrame(() => setTimeout(andar)); } // `falta` só anda a cada quadro
  ["pointerdown", "keydown"].forEach((ev) => window.addEventListener(ev, tocou, true));
  return () => { if (fila.includes(montar)) fila.splice(fila.indexOf(montar), 1); };
}

/** `montar(tl, q, cidade, celular)` enche a linha do tempo da seção e pode devolver uma função que desfaz o que o GSAP não
 *  desfaz. `ceu` é o estado do desenho sem animação, para a seção que tem um, e `criar`, quem o pinta. O rótulo `saida` na linha do tempo
 *  solta a tela ali, e o que vem depois acontece com a seção indo embora. */
export function useCena(raiz, montar, ceu, criar = criarCidade) {
  const { podeWebGL, podeQuadroAQuadro } = useEfeitos();
  const densidade = podeWebGL ? 2 : 1;
  const daSecao = useRef(null);
  useLayoutEffect(() => {
    const secao = raiz.current;
    const cidade = ceu && porCidade(secao, ceu, densidade, criar);
    daSecao.current = cidade;
    const telas = gsap.matchMedia(secao);
    const desistir = podeQuadroAQuadro && naVez(secao, () => {
      // No celular, a rua das vitrines não tem roteiro: ela se empurra com o dedo.
      telas.add({ grande: "(min-width: 900px)", ...(!secao.matches(".pp-avenida") && { celular: CELULAR }) }, ({ conditions: { celular } }) => {
        const copia = !celular && secao.cloneNode(true); // para o ensaio, antes de o roteiro esconder as peças
        const { tl, desfazer } = montarCena(secao, montar, cidade, celular);
        const rolagem = ScrollTrigger.create({ trigger: secao, start: "top top", end: () => `+=${emPx(tl.duration())}`, animation: tl, scrub: 1 });
        // Preço que chega, fonte que troca, dúvida que abre: tudo o que muda a altura da página muda onde a seção começa.
        let onde = secao.offsetTop;
        const observador = new ResizeObserver(() => {
          if (secao.offsetTop === onde) return;
          onde = secao.offsetTop;
          rolagem.refresh();
        });
        observador.observe(document.body);
        const cancelar = copia && ensaiar(copia, () => { // o engasgo que ele evita é do computador
          const outra = ceu && porCidade(copia, ceu, cidade.densidade, criar);
          const cena = montarCena(copia, montar, outra);
          return { tl: cena.tl, parar: () => { cena.desfazer(); cena.tl.kill(); outra?.parar(); } };
        });
        return () => { if (cancelar) cancelar(); observador.disconnect(); desfazer(); };
      });
    });
    const desmontar = () => { telas.revert(); cidade?.parar(); };
    return () => {
      if (desistir) desistir();
      // Na troca de página a seção vai embora: desfazer os estilos dela depois que saiu do documento não custa nada; antes, 1 s.
      if (trocando()) setTimeout(desmontar);
      else desmontar();
    };
  }, [podeQuadroAQuadro]);
  // A máquina que se mostrou lenta perde nitidez, e não a cena: remontar tudo tiraria a página do lugar.
  useEffect(() => {
    const cidade = daSecao.current;
    if (!cidade || cidade.densidade === densidade) return;
    cidade.densidade = densidade;
    cidade.medir();
  }, [densidade]);
}
