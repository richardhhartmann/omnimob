import { gsap } from "gsap";
import { camera, JANELA } from "./cidade.js";
import { POUSA, quandoPronto, splashNaTela, voar } from "./omnimobSplash.js";
import { respirar } from "./rolagem.js";

const mistura = (a, b, t) => a + (b - a) * t;
const QUASE = 0.004;

// Posição dentro de `ate` pela cadeia de offsets: ignora os transforms em curso.
function caixa(el, ate) {
  let x = 0;
  let y = 0;
  for (let n = el; n && n !== ate; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

/* ────────────────────────────────────────────────────────────────────────────
   A abertura, em três fases: a câmera sai da rua e entra pela janela do 142; a sala
   pousa na ficha do imóvel, que se preenche; e a foto vazia ganha os móveis.

   A janela do 142 e a foto da ficha são a MESMA imagem. `e.foto` diz onde ela
   está: 0 é a janela do prédio, 1 é a ficha, e no meio ela voa.
   ──────────────────────────────────────────────────────────────────────────── */
export function mergulhar(tl, q, cidade, celular) {
  const { estado: e, desenhar } = cidade;
  const um = (s) => q(s)[0];
  const palco = um(".lp-palco");
  const secao = palco.parentElement;
  const pagina = secao.closest(".lp");
  const cadastro = um(".lp-cadastro");
  const mobilia = um(".lp-mobilia");
  const mesa = um(".lp-cadastro .lp-mesa");
  const foto = um(".lp-foto");
  const folha = um(".lp-ficha__folha");
  const pouso = um(".lp-ficha__foto");
  const marcador = um(".lp-marcador");
  const cursor = um(".lp-cursor");
  const parado = { ...e };
  const chegando = { janelas: 1, luz: 1 }; // só a entrada da página mexe aqui
  Object.assign(e, { com142: false, foto: 0, perto: 1, olha: 0 });
  let W = 0;
  let H = 0;
  let k = 1;
  let ficha;
  let claro;
  let entrada;
  let desistir;
  const pular = () => entrada?.timeScale(6);
  const ouvintes = new AbortController();

  function quadro() {
    if (e.mergulho > 0.01) pular(); // quem já desceu não espera a luz acender
    const agora = { ...e, acesas: e.acesas * chegando.janelas, luz: e.luz * chegando.luz };
    desenhar({ ...agora, fachada: e.mergulho < 1 });
    const cam = camera({ largura: W, altura: H, ...agora });
    cam.x -= e.olha * JANELA.w * cam.z; // na tela em pé cabe um terço da sala: a câmera passeia por ela
    const w0 = JANELA.w * cam.z * e.perto;
    const h0 = JANELA.h * cam.z * e.perto;
    const t = e.foto;
    // O tamanho muda em escala geométrica: linear, a foto encolheria toda no começo.
    const w = w0 * (ficha.w / w0) ** t;
    const h = h0 * (ficha.h / h0) ** t;
    const voo = Math.sin(Math.PI * t);
    Object.assign(foto.style, {
      visibility: t === 1 ? "hidden" : "visible",
      width: `${w}px`,
      height: `${h}px`,
      borderRadius: `${ficha.r * t}px`,
      boxShadow: t ? `0 ${34 * voo * k}px ${60 * voo * k}px ${-14 * k}px rgb(23 10 60 / ${0.55 * voo})` : "none",
      transform: `translate(${mistura(cam.x, ficha.x, t) - w / 2}px, ${mistura(cam.y, ficha.y, t) - h / 2 - voo * 30 * k}px) rotate(${voo * 2.4}deg)`,
    });
    pouso.style.visibility = t === 1 ? "" : "hidden";
    marcador.style.transform = `translate(${cam.x - w0 / 2 - 5}px, ${cam.y}px) translate(-100%, -50%)`;
    // No mergulho, quem clareia o alto da tela é a foto, e não a hora: vale quando ela já passou por baixo do menu.
    const dia = cam.x - w0 / 2 < W * 0.14 && cam.y - h0 / 2 < 20 * k;
    if (dia !== claro) { claro = dia; pagina.dataset.ceu = dia ? "claro" : "escuro"; }
  }

  function medir() {
    // A abertura foi montada para a janela de antes. Ainda à espera do voo, não: acabada ali, ninguém levaria o logo embora.
    if (W && W !== cidade.tamanho.largura && !entrada?.paused()) entrada?.progress(1);
    ({ largura: W, altura: H } = cidade.tamanho);
    const m = mesa.getBoundingClientRect();
    k = m.width / mesa.offsetWidth; // o `--k` do CSS
    const meio = m.top + m.height / 2 - palco.getBoundingClientRect().top - gsap.getProperty(mesa, "y");
    const c = caixa(pouso, mesa);
    ficha = { x: W / 2 + (c.x + (c.w - mesa.offsetWidth) / 2) * k, y: meio + (c.y + (c.h - mesa.offsetHeight) / 2) * k, w: c.w * k, h: c.h * k, r: 10 * k };
    quadro();
  }

  tl.eventCallback("onUpdate", quadro);

  // ── Da rua para dentro da sala, com o dia clareando enquanto ela cobre a tela ──
  tl.to(e, { mergulho: 1, duration: 66, ease: "sine.inOut" }, 0)
    .to(e, { hora: 6.2, duration: 66 }, 0)
    .to(e, { hora: 7.6, duration: 22 }, 66)
    .to(e, { hora: 8.4, passeio: 0.16, duration: 250 }, 124)
    .to(q(".lp-heroi > *"), { autoAlpha: 0, y: -46, duration: 18, ease: "power1.in" }, 0)
    .fromTo(marcador, { autoAlpha: 1 }, { autoAlpha: 0, duration: 6 }, 2) // o começo à mão: a entrada pode ainda estar com ele apagado
    .to(um(".lp-foto__caixilho"), { autoAlpha: 0, duration: 22 }, 28)
    .to(e, { perto: 1.07, duration: 60, ease: "sine.out" }, 64); // lá dentro, a câmera ainda anda um pouco
  // As etiquetas acendem uma a uma: o ponto no objeto, a haste que sobe dele e a placa que se abre na ponta.
  q(".lp-vista").forEach((vista, n) => {
    const [ponto, haste, placa] = vista.children;
    const em = 60 + n * 7;
    tl.from(ponto, { autoAlpha: 0, scale: 0, duration: 3, ease: "back.out(3)" }, em)
      .from(haste, { scaleY: 0, duration: 4, ease: "power2.out" }, em + 2)
      .from(placa, { autoAlpha: 0, duration: 1 }, em + 5)
      .from(placa, { scale: 0.5, duration: 6, ease: "back.out(1.8)" }, em + 5)
      .fromTo(placa, { "--abre": 0 }, { "--abre": 1, duration: 7, ease: "power3.out" }, em + 6);
  });
  tl.to(um(".lp-foto__vistas"), { autoAlpha: 0, duration: 6 }, 120);
  if (celular) {
    tl.to(e, { olha: -0.3, duration: 24, ease: "sine.inOut" }, 42)
      .to(e, { olha: 0.28, duration: 36, ease: "sine.inOut" }, 77)
      .to(e, { olha: 0, duration: 18, ease: "sine.inOut" }, 122);
  }

  // ── Da sala para a ficha, que se abre a partir da foto ──
  const c = caixa(pouso, folha);
  const daFoto = [c.y, folha.offsetWidth - c.x - c.w, folha.offsetHeight - c.y - c.h, c.x].map((n) => `${n}px`).join(" ");
  const [texto, texto2] = [um(".lp-cadastro .lp-texto"), um(".lp-mobilia .lp-texto")];
  gsap.set([cadastro, mobilia, cursor], { autoAlpha: 0 });
  tl.set(cadastro, { autoAlpha: 1 }, 123)
    .to(e, { foto: 1, duration: 36, ease: "sine.inOut" }, 122)
    .fromTo(folha, { clipPath: `inset(${daFoto} round 10px)` }, { clipPath: "inset(0px 0px 0px 0px round 16px)", duration: 32, ease: "power3.inOut" }, 134)
    .from(um(".lp-ficha__sombra"), { autoAlpha: 0, duration: 10 }, 160)
    .from(texto, { opacity: 0, y: 26, duration: 18, ease: "power2.out" }, 141);

  // A ficha se preenche sozinha.
  const digitar = (el, em, duration) => {
    const inteiro = (el.dataset.texto ??= el.textContent);
    const p = { n: 0 };
    el.textContent = "";
    tl.to(p, { n: inteiro.length, duration, onUpdate: () => { el.textContent = inteiro.slice(0, Math.round(p.n)); } }, em);
  };
  const [titulo, descricao, preco] = q(".lp-ficha .lp-digita");
  tl.from(q(".lp-ficha__mini > *"), { autoAlpha: 0, scale: 0.6, duration: 7, stagger: 2.5, ease: "back.out(1.7)" }, 160)
    .from(um(".lp-ficha__ia"), { autoAlpha: 0, x: -10, duration: 6 }, 168)
    .from(q(".lp-ficha__quatro b"), { color: "transparent", duration: 4, stagger: 2 }, 174)
    .from(q(".lp-ficha__detalhes span"), { autoAlpha: 0, scale: 0.7, duration: 5, stagger: 2.2, ease: "back.out(1.7)" }, 189)
    .from(q(".lp-ficha__topo li i"), { scale: 0, duration: 4, stagger: 11, ease: "back.out(2)" }, 169);
  digitar(titulo, 165, 11);
  digitar(descricao, 176, 18);
  digitar(preco, 194, 7);

  // ── A ficha pronta segura a tela enquanto o ponteiro chega, devagar, ao "Mobiliar com IA" ──
  const mobiliar = um(".lp-ficha__mobiliar");
  const m = caixa(mobiliar, mesa);
  const clicar = (botao, em) => tl.to([cursor, botao], { scale: 0.92, duration: 1.6, yoyo: true, repeat: 1 }, em);
  gsap.set(cursor, { x: mesa.offsetWidth * 0.39, y: mesa.offsetHeight - 10 });
  tl.from(mobiliar, { autoAlpha: 0, y: 8, duration: 6, ease: "power2.out" }, 196)
    .to(cursor, { autoAlpha: 1, duration: 5 }, 202)
    .to(cursor, { x: m.x + m.w * 0.8, y: m.y + m.h * 0.5, duration: 28, ease: "power2.inOut" }, 202);
  clicar(mobiliar, 232);

  // ── A foto cresce por cima da ficha, e o ponteiro puxa a cortina de um lado ao outro ──
  const cortina = um(".lp-cortina");
  const puxador = um(".lp-cortina__puxador");
  const depois = um(".lp-cortina__depois");
  const g = caixa(cortina, mobilia.querySelector(".lp-mesa"));
  const f = caixa(pouso, mesa);
  // Se a foto da ficha é mais baixa que a da cortina (no celular), a cortina parte com o alto e o pé cortados.
  const escala = f.w / g.w;
  const sobra = Math.max(0, (g.h - f.h / escala) / 2);
  const corte = (n) => (celular ? { clipPath: `inset(${n}px 0px ${n}px 0px round 18px)` } : {});
  const naFicha = { x: f.x - g.x, y: f.y - g.y - sobra * escala, scale: escala, ...corte(sobra) };
  const pega = g.y + g.h * 0.58 + 6;
  tl.set(mobilia, { autoAlpha: 1 }, 235)
    .fromTo(cortina, naFicha, { x: 0, y: 0, scale: 1, ...corte(0), duration: 17, ease: "power2.inOut" }, 235)
    .to(texto, { autoAlpha: 0, y: -26, duration: 9, ease: "power1.in" }, 235)
    .from(texto2, { opacity: 0, y: 26, duration: 14, ease: "power2.out" }, 243)
    .to(cursor, { x: g.x + 4, y: pega, duration: 15, ease: "power2.inOut" }, 237)
    .fromTo(puxador, { x: -g.w / 2, autoAlpha: 0 }, { autoAlpha: 1, duration: 4 }, 249)
    .fromTo(depois, { x: 0, xPercent: -100 }, { xPercent: 0, duration: 44 }, 255)
    .fromTo(depois.firstElementChild, { x: 0, xPercent: 100 }, { xPercent: 0, duration: 44 }, 255)
    .to(puxador, { x: g.w / 2, duration: 44 }, 255)
    .to(cursor, { x: g.x + g.w + 4, duration: 44 }, 255)
    .to(puxador, { autoAlpha: 0, duration: 3 }, 299)
    .set(um(".lp-ficha__vazia"), { autoAlpha: 0 }, 299)
    .set(mobiliar, { autoAlpha: 0 }, 299);
  respirar(tl, [cortina, texto2], 299, 34);

  // ── E volta para o lugar dela na ficha, mobiliada, e os outros cômodos também aparecem com móveis. Publicar ──
  const publicar = um(".lp-ficha__publicar");
  const [ainda, publicado] = publicar.children;
  const b = caixa(publicar, mesa);
  tl.to(cortina, { ...naFicha, duration: 15, ease: "power2.inOut" }, 333)
    .set(cortina, { autoAlpha: 0 }, 348)
    .to(q(".lp-ficha__mini .lp-ficha__vazia"), { autoAlpha: 0, duration: 4, stagger: 2.5 }, 346)
    .to(cursor, { x: b.x + b.w * 0.88, y: b.y + b.h * 0.62, duration: 15, ease: "power2.inOut" }, 333);
  clicar(publicar, 355);
  tl.to(ainda, { autoAlpha: 0, duration: 2 }, 356.5)
    .from(publicado, { autoAlpha: 0, duration: 2 }, 356.5);
  respirar(tl, [mesa, um(".lp-mao")], 353, 30);
  tl.to(texto2, { y: -36, duration: 30, ease: "power3.out" }, 353);

  // Quem chega pelo topo vê a cidade acordar (o ensaio não tem topo). Na primeira vez da aba, o logo se montou antes.
  const topo = window.scrollY < 40 && pagina.querySelector(".lp-topo");
  const splash = topo && splashNaTela();
  if (topo) {
    secao.dataset.chegando = splash ? "marca" : "";
    Object.assign(chegando, { janelas: 0, luz: 0 });
    entrada = gsap.timeline({ id: "abertura", paused: !!splash, onUpdate: quadro, onComplete: () => { entrada = null; delete secao.dataset.chegando; ouvintes.abort(); } })
      .to(chegando, { janelas: 1, duration: 1.1, ease: "power1.in" }, 0.15)
      .to(chegando, { luz: 1, duration: 0.35, ease: "power2.out" }, 1.3)
      .to({}, { duration: 0.9 });
    ["pointerdown", "keydown"].forEach((ev) => window.addEventListener(ev, pular, ouvintes)); // e quem clica não espera o fim
  }
  medir();
  cidade.quadro = medir;
  if (splash) {
    // O fundo não fica em 1, nem o que ainda não apareceu em 0 (`QUASE`): o navegador só pintaria a página na hora de
    // mostrá-la, e o voo travaria.
    splash.querySelector(".s-fundo").style.opacity = 1 - QUASE;
    const [marca, ...menu] = topo.children;
    const texto = q(".lp-heroi .lp-texto > *, .lp-rola i");
    entrada
      .set(secao, { attr: { "data-chegando": "" } }, 0.01)
      .fromTo(marca, { opacity: QUASE }, { opacity: 1, duration: 0.01 }, POUSA)
      .fromTo(menu, { opacity: QUASE }, { opacity: 1, duration: 0.4, stagger: 0.06 }, POUSA - 0.2)
      .fromTo(texto, { opacity: QUASE, y: 26 }, { opacity: 1, y: 0, duration: 0.7, ease: "power3.out", stagger: 0.07 }, 0.42)
      .set([marca, menu, texto], { clearProps: "opacity,transform" }, 1.6);
    desistir = quandoPronto(() => { voar(entrada, splash, marca); entrada.play(); });
  }

  return () => {
    cidade.quadro = desenhar;
    desistir?.();
    entrada?.kill();
    ouvintes.abort();
    delete secao.dataset.chegando;
    if (splash) setTimeout(() => "animada" in secao.dataset || splash.remove()); // a cena foi embora antes de o logo pousar
    [titulo, descricao, preco].forEach((el) => { el.textContent = el.dataset.texto; });
    pouso.style.visibility = "";
    pagina.dataset.ceu = "escuro";
    Object.assign(e, parado);
    desenhar();
  };
}
