/* A abertura da landing: a segunda metade. A primeira, o logo se montando, já veio no HTML
   (`omnimobSplash.html.js`). Aqui ele voa para o cabeçalho, e o fundo se abre para a cidade (`mergulho.js`). */

/** A abertura, se está na tela. Quem decide é o script do HTML. */
export const splashNaTela = () => document.querySelector("#splash:not([hidden])");

const PAUSA = 200; // o logo inteiro, parado um instante antes de voar
const LIMITE = 6000; // a montagem leva 3 s: passado o dobro, algo a segurou, e o logo parte como estiver

/** Quanto falta, em ms, para o logo poder partir. */
export function falta() {
  const ultima = splashNaTela()?.querySelector(".s-atras svg:last-child").getAnimations()[0];
  if (!ultima) return 0;
  if (ultima.startTime == null) return Infinity; // ainda não começou
  return ultima.effect.getComputedTiming().endTime + PAUSA - (ultima.timeline.currentTime - ultima.startTime);
}

/** Espera o logo acabar de se montar e a página tomar fôlego, no máximo meio segundo: no meio da montagem, o voo travaria.
 *  Devolve quem cancela. */
export function quandoPronto(fazer) {
  let desde = performance.now();
  let antes = desde;
  let calma = desde;
  let inicio;
  let pedido = requestAnimationFrame(function ver(agora) {
    if (agora - antes > 40) calma = agora;
    antes = agora;
    inicio ??= agora; // o primeiro quadro, e não a chamada: numa aba em segundo plano eles param
    if (falta() > 0 && agora - inicio < LIMITE) desde = agora;
    else if (agora - calma > 50 || agora - desde > 500) { fazer(); return; }
    pedido = requestAnimationFrame(ver);
  });
  return () => cancelAnimationFrame(pedido);
}

/** Quando o logo pousa, em segundos. */
export const POUSA = 0.64;

/** O logo da abertura tem a proporção do logo do cabeçalho: basta alinhar os cantos e encolher. */
export function voar(tl, splash, cabecalho) {
  const logo = splash.querySelector(".s-voa");
  const de = logo.getBoundingClientRect();
  const para = cabecalho.getBoundingClientRect();
  tl.to(splash.querySelector(".s-fundo"), { opacity: 0, duration: 0.46, ease: "sine.inOut" }, 0)
    .to(logo, { x: para.x - de.x, y: para.y - de.y, scale: para.width / de.width, duration: POUSA, ease: "power2.inOut" }, 0)
    .to(logo, { opacity: 0, duration: 0.12 }, POUSA)
    .call(() => splash.remove(), null, POUSA + 0.14);
}
