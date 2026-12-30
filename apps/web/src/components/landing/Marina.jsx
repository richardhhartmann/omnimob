import { Fragment, useRef } from "react";
import { gsap } from "gsap";
import { Ipe, Perna } from "./Calcada.jsx";
import { Ondas } from "./Ondas.jsx";
import { Cabeca, CREME, em, LATAO, peleDe, PRETO, ROXO, T } from "./Pessoas.jsx";
import { respirar, useCena } from "./rolagem.js";

/* A visita numa frase só, que acende palavra por palavra conforme a página rola, com as imagens no meio dela. Embaixo,
   na calçada do prédio, acontece o que ela conta: o e-mail chega, a noite passa, e no sábado a chave está na porta. */

const SABADO = { hora: 33.6, passeio: 0.5, acesas: 0.2 }; // a manhã seguinte (ver `cidade.js`)
const PASSADA = 185; // quanto ela anda num ciclo das pernas, em `--u`
const NA_PORTA = [890, 286]; // de onde ela para com o celular até a porta, em `--u`: no computador e no celular

const Rosto = ({ quem }) => <i className={`is-rosto is-${quem}`}><svg viewBox="-23 -23 46 46"><Cabeca quem={quem} /></svg></i>;
const Chave = () => (
  <>
    <path fill={LATAO} fillRule="evenodd" d="M10 12a8 8 0 1 1 7.500 7.600V33h7v4h-4v3h3v4h-6v5h-4V19.600A8 8 0 0 1 10 12zM15.500 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" />
    <T w="1.200" cor={PRETO} d="M12 16 3 25" /><path fill="#fff" d="M-13 23H3l4 6.500L3 36h-16z" /><text x="-11" y="32.600" fontSize="8.500" fontWeight="750" fill={PRETO}>142</text>
  </>
);

const FALA = [
  "Marina", <Rosto quem="marina" />, "viu o 142", <img src="/landing/sala-p.webp" alt="" />, "no seu site às 14h02. No mesmo minuto, o Rafael", <Rosto quem="atendente" />,
  "recebeu um e-mail", <i className="is-carta"><Carta /></i>, "com o nome, o telefone e o imóvel. Se ele esquecesse dela por 48 horas, o painel", <i className="is-aviso">Parado há 2 dias</i>,
  "avisaria. Não precisou: a visita foi para a agenda", <i className="is-folhinha"><b>sáb</b>10h</i>, "num clique,", "e no sábado ele já esperava com a chave",
  <i className="is-chave"><svg viewBox="0 0 56 32"><path fill={LATAO} fillRule="evenodd" d="M15 6a10 10 0 0 1 9.500 7H50v6h-3v6h-5v-6h-4v4h-5v-4h-8.500A10 10 0 1 1 15 6zM12 12.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z" /></svg></i>, "na mão.",
];

function Carta() {
  return (
    <svg viewBox="0 0 60 42">
      <rect width="60" height="42" rx="5" fill="#fff" /><T w="1.800" cor="#b9abea" d="m4 38 19-17M56 38 37 21" />
      <path fill={CREME} stroke="#cdbb86" strokeWidth="1.500" strokeLinejoin="round" d="M2 3h56L33 24q-3 2.500-6 0z" /><circle cx="30" cy="22" r="6" fill={LATAO} />
    </svg>
  );
}

function visitar(tl, q, cidade, celular) {
  const { estado: e } = cidade;
  const [secao] = q(".lp-marina__texto").map((el) => el.closest("section"));
  const pagina = secao.closest(".lp");
  const [marina] = q(".lp-passante");
  const [rafael] = q(".lp-portaria");
  const [carta] = q(".lp-marina__voa");
  const partes = q(".lp-marina__fala > *");
  const [foto, email, folhinha] = ["img", ".is-carta", ".is-folhinha"].map((s) => partes.findIndex((p) => p.matches(s)));

  // A frase para no "num clique", espera a noite passar e continua no sábado.
  const corte = folhinha + 2;
  const quando = (n) => n * 1.35 + (n > corte ? 21 : 0);
  const noite = quando(corte) + 6;
  partes.forEach((p, n) => {
    if (p.tagName === "SPAN") tl.fromTo(p, { opacity: 0.2 }, { opacity: 1, duration: 5 }, quando(n));
    else tl.from(p, { scale: 0, rotate: -25, duration: 6, ease: "back.out(2)" }, quando(n) + 1);
  });

  Object.assign(e, { hora: 13.6, passeio: 0.1, acesas: 0.1 });
  tl.to(e, { hora: 15, passeio: 0.2, duration: noite }, 0)
    .to(e, { hora: 19.6, passeio: 0.3, acesas: 0.7, duration: 9 }, noite)
    .to(e, { hora: 29.2, passeio: 0.36, acesas: 0.25, duration: 6 }, noite + 9)
    .to(e, { hora: 33.6, passeio: 0.5, duration: 12 }, noite + 15);

  // Ela vê o anúncio, e o e-mail atravessa a rua até ele.
  gsap.set(marina, { "--x": 0, "--ombro": -22, "--cotovelo": -92, "--fone": 1 });
  gsap.set(rafael, { "--ombro": 0, "--cotovelo": 8, "--fone": 1 });
  const envia = quando(email) - 6;
  tl.fromTo(carta, { "--voo": 0 }, { "--voo": 1, duration: 15, ease: "sine.inOut" }, envia)
    .fromTo(carta, { "--tam": 0 }, { keyframes: { "--tam": [0, 1, 1, 1, 0] }, duration: 15 }, envia)
    .to(rafael, { "--ombro": 18, "--cotovelo": 96, duration: 4, ease: "power2.out" }, envia + 12)
    .fromTo(marina, { "--cotovelo": -92 }, { keyframes: { "--cotovelo": [-92, -104, -92] }, duration: 4 }, quando(foto));

  // Vai para casa, a portaria apaga, e de manhã os dois voltam.
  const volta = noite + 14;
  const chega = volta + 34;
  tl.fromTo(marina, { "--fora": 0 }, { "--fora": 1, duration: 9 }, noite)
    .to(marina, { "--ombro": 0, "--cotovelo": -14, "--fone": 0, duration: 3 }, noite)
    .fromTo(rafael, { "--escuro": 0 }, { "--escuro": 1, duration: 4 }, noite + 5)
    .set(rafael, { "--ombro": 0, "--cotovelo": 8, "--fone": 0 }, noite + 11)
    .to(rafael, { "--escuro": 0, duration: 5 }, noite + 16)
    .to(marina, { "--fora": 0, "--x": NA_PORTA[celular ? 1 : 0], duration: chega - volta }, volta)
    .to(rafael, { "--ombro": 58, "--cotovelo": 78, duration: 6, ease: "back.out(1.6)" }, chega - 9)
    .to(marina, { "--ombro": -128, "--cotovelo": -26, duration: 5, ease: "back.out(1.6)" }, chega - 2);
  respirar(tl, q(".lp-marina__texto"), chega + 4);

  // As pernas andam com ela, para o lado em que for. Parou a rolagem, param.
  let onde = 0;
  let passos = 0;
  let escuro = false;
  const parar = gsap.to(marina, { "--vai": 0, duration: 0.28, paused: true, delay: 0.1 });
  tl.eventCallback("onUpdate", () => {
    cidade.desenhar();
    // Do entardecer ao nascer do sol o texto e o menu são claros.
    if (escuro !== (e.hora > 16.5 && e.hora < 30.9)) {
      escuro = !escuro;
      const de = secao.dataset.topo;
      secao.dataset.topo = escuro ? "noturno" : "lilas";
      if (pagina.dataset.topo === de) pagina.dataset.topo = secao.dataset.topo;
    }
    const agora = gsap.getProperty(marina, "--x") - gsap.getProperty(marina, "--fora") * 460;
    const andou = (agora - onde) / PASSADA;
    onde = agora;
    if (!andou) return;
    passos += Math.abs(andou);
    gsap.set(marina, { "--passos": passos, "--vai": 1, "--lado": Math.sign(andou) });
    parar.restart(true);
  });
  return () => {
    parar.kill();
    [marina, rafael, carta].forEach((el) => el.removeAttribute("style"));
    secao.dataset.topo = "lilas";
    Object.assign(e, SABADO);
    cidade.desenhar();
  };
}

/** O braço da frente, em dois pedaços: `--ombro` e `--cotovelo` são os ângulos, e o que está na mão fica sempre em pé. */
const Braco = ({ x, y, manga, pele, children }) => (
  <g className="lp-braco" style={em(x, y)}>
    <g className="lp-antebraco" style={em(x, y + 28)}>
      <T w="9" cor={pele} d={`M${x} ${y + 28}v23`} /><g className="lp-na-mao" style={em(x, y + 53)}>{children}</g>
      <circle cx={x} cy={y + 53} r="5.500" fill={pele} /><T w="11.500" cor={manga} d={`M${x} ${y + 28}v13`} />
    </g>
    <T w="13" cor={manga} d={`M${x} ${y}v28`} />
  </g>
);
const Celular = ({ x, y }) => <g className="lp-fone"><rect x={x - 9} y={y - 26} width="18" height="32" rx="4" fill={PRETO} /><rect x={x - 6.500} y={y - 22} width="13" height="24" rx="2" fill="#ffd38a" /></g>;

const Passante = () => (
  <svg className="lp-passante" viewBox="0 0 160 250">
    <ellipse cx="82" cy="242" rx="44" ry="6" fill="#0b0720" opacity="0.4" />
    <g className="lp-braco-de-tras" style={em(80, 82)}><T w="9" cor="#b57e56" d="M80 116v22" /><T w="12" cor="#4a2bb0" d="M80 82v34" /></g>
    <g transform="translate(-10 -2)"><Perna f={0.5} cor="#dccda6" /></g><g transform="translate(4 0)"><Perna f={0} cor={CREME} /></g>
    <path fill="#5f3bd2" d="M58 90q0-24 20-24h7q20 0 20 24l3 64H55z" /><path fill={CREME} d="M80 66h14l-3 18z" />
    <T w="3.500" cor="#8f6f14" d="M96 70 60 126" /><path fill={LATAO} d="M44 122h30l3 27H41z" /><path fill="#b8942a" d="M44 122h30l1 8H43z" />
    <g transform="translate(83 42) scale(1.42)"><Cabeca quem="marina" /></g>
    <Braco x={84} y={84} manga="#6d49e2" pele={peleDe("marina")}><Celular x={84} y={137} /></Braco>
  </svg>
);

const Portaria = () => (
  <svg className="lp-portaria" viewBox="0 0 300 280">
    <path fill="#4a378f" d="M14 34h1600v246H14z" /><path fill="#5d47ad" d="M14 34h272v246H14z" /><path fill="#8d79d6" d="M0 18h1614v18H0z" /><path fill="#3a2a78" d="M14 36h1600v8H14z" />
    <text x="122" y="66" textAnchor="middle" fontSize="17" fontWeight="700" letterSpacing="-0.300" fill="#ffe7ad">Edifício Ipê</text>
    <path fill="#2b2153" d="M42 78h160v202H42z" /><path fill="#ffd68b" d="M49 85h146v195H49z" /><path fill="#e59b4a" d="M49 262h146v18H49z" />
    <path fill="#c98134" d="M166 210h24v52h-24z" /><path fill="#4a35a8" d="M178 212q-24-10-22-40 20 8 22 40 0-32 16-44v36z" />
    <g transform="translate(66 91)">
      <T w="14" cor={PRETO} d="M38 118v62M53 118v62" /><path fill="#241835" d="M25 189v-3q1-7 9-7h12v10zM46 189v-10h12q8 0 9 7v3z" />
      <T w="11" cor="#e3d6b4" d="m62 74 7 27-9 14" />
      <path fill={CREME} d="M25 74q0-17 15-17h11q15 0 15 17v50H25z" /><path fill={ROXO} d="M43 57h8l2 32-6 7-6-7z" />
      <g transform="translate(46 39) scale(1.120)"><Cabeca quem="atendente" olha={-1} /></g>
      <Braco x={31} y={74} manga={CREME} pele={peleDe("atendente")}>
        <Celular x={31} y={127} /><g className="lp-a-chave" transform="translate(16 117)"><Chave /></g>
      </Braco>
    </g>
    <path className="lp-portaria__noite" fill="#120d26" d="M49 85h146v195H49z" />
    <path fill="#fff" opacity="0.2" d="M160 85h35v195h-35z" /><path fill="#2b2153" d="M156 85h6v195h-6z" />
    <path className="lp-portaria__facho" fill="#ffd994" d="M238 92h20l26 74h-72z" opacity="0.4" /><path fill={PRETO} d="M236 80h24v13h-24z" />
    <rect x="232" y="150" width="32" height="48" rx="4" fill={LATAO} /><circle cx="248" cy="164" r="6" fill="#8f6f14" /><path fill="#8f6f14" d="M239 178h18v3h-18zM239 185h18v3h-18z" />
  </svg>
);

/** O interessado. */
export function Marina() {
  const raiz = useRef(null);
  useCena(raiz, visitar, SABADO);

  return (
    <section className="lp-marina" id="interessados" data-topo="lilas" ref={raiz}>
      <div className="lp-palco lp-cena">
        <canvas className="lp-cidade" aria-hidden="true" />
        <div className="lp-marina__rua" aria-hidden="true">
          <Ipe className="lp-marina__ipe" />
          <Portaria />
          <span className="lp-calcada" />
          <Passante />
          <span className="lp-marina__voa"><Carta /></span>
        </div>
        <div className="lp-texto lp-marina__texto">
          <time>Dia 2, 14h</time>
          <h2>Marina quer visitar.</h2>
          <p className="lp-marina__fala">
            {FALA.map((parte, n) => (typeof parte === "string"
              ? parte.split(" ").map((palavra, i) => <Fragment key={`${n}-${i}`}><span>{palavra}</span>{" "}</Fragment>)
              : <Fragment key={n}>{parte}{" "}</Fragment>))}
          </p>
        </div>
      </div>
      <Ondas de="roxo" />
      <span className="lp-abertura__saida" data-topo="manha" />
    </section>
  );
}
