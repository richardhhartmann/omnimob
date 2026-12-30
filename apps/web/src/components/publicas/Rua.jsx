import { useRef } from "react";
import { Link } from "react-router-dom";
import { gsap } from "gsap";
import { urlNaLargura } from "../../utils/imagemResponsiva";
import { Ipe, Perna } from "../landing/Calcada.jsx";
import { Fachada, Interior } from "../landing/Fachada.jsx";
import { Cabeca, CREME, em, LATAO, peleDe, PRETO, ROXO, T } from "../landing/Pessoas.jsx";
import { emPx, emUnidades, respirar, useCena } from "../landing/rolagem.js";
import "./rua.css";

/* ────────────────────────────────────────────────────────────────────────────
   A rua das vitrines: a página desce e a rua anda de lado. Cada imobiliária publicada é uma
   loja, com a placa, a cor, a foto e o endereço dela; a última está fechada até a pessoa
   chegar, e é a de quem está lendo.
   ──────────────────────────────────────────────────────────────────────────── */

const TARDE = { hora: 19.1, passeio: 0.3, acesas: 0.5 };
const PASSADA = 165; // quanto a rua anda num ciclo das pernas, em `--u`
const FIM = 30; // depois de chegar: a loja dela aberta e o convite à vista
/** Daí em diante, em lista: uma rua com sessenta lojas ninguém termina de andar. */
export const NA_RUA = 8;

function passear(tl, q, cidade) {
  const { estado: e } = cidade;
  const [fila] = q(".pp-fila");
  const [gente] = q(".pp-passeio");
  const lotes = q(".pp-lote");
  const sua = lotes.at(-1);
  const u = Math.min(window.innerWidth / 1440, window.innerHeight / 800);
  const rua = fila.offsetWidth - window.innerWidth;
  const chega = emUnidades(rua); // 1px de rolagem é 1px de rua
  const acender = { keyframes: { "--luz": [0, 0.9, 0.25, 1] }, duration: 9 };

  Object.assign(e, { hora: 18.6, passeio: 0, acesas: 0.15 });
  tl.fromTo(fila, { "--rua": 0 }, { "--rua": 1, duration: chega }, 0)
    .to(e, { hora: 19.6, passeio: (0.3 * rua) / (380 * u), acesas: 0.7, duration: chega }, 0);
  for (const lote of lotes.slice(0, -1)) {
    const entra = ((lote.offsetLeft - window.innerWidth * 0.84) / rua) * chega;
    if (entra > 0) tl.fromTo(lote, { "--luz": 0 }, acender, entra);
  }
  tl.fromTo(sua, { "--erguida": 0 }, { "--erguida": 1, duration: 20, ease: "power1.inOut" }, chega - 2)
    .fromTo(gente, { "--ergue": 0 }, { "--ergue": 1, duration: 9, ease: "power2.out" }, chega - 4)
    .fromTo(sua, { "--luz": 0 }, acender, chega + 12)
    .from(q(".pp-convite > *"), { opacity: 0, y: 26, duration: 10, stagger: 3, ease: "power2.out" }, chega - 2);
  respirar(tl, q(".pp-convite"), chega + FIM);

  // As pernas andam com a rua, para o lado em que ela for. Parou a rolagem, param as duas, e o rabo abana.
  let onde = 0;
  let passos = 0;
  const parar = gsap.timeline({ paused: true, delay: 0.12 })
    .to(gente, { "--vai": 0, duration: 0.28 })
    .fromTo(gente, { "--abana": 0 }, { keyframes: { "--abana": [0, 1, -0.8, 1, -0.8, 0] }, duration: 1.5 }, "<");
  tl.eventCallback("onUpdate", () => {
    cidade.desenhar();
    const agora = Math.min(tl.time(), chega);
    const andou = emPx(agora - onde) / (PASSADA * u);
    onde = agora;
    if (!andou) return;
    passos += Math.abs(andou);
    gsap.set(gente, { "--passos": passos, "--vai": 1, "--lado": Math.sign(andou) });
    parar.restart(true);
  });
  return () => { parar.kill(); gente.removeAttribute("style"); Object.assign(e, TARDE); cidade.desenhar(); };
}

const contar = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
export const acervo = ({ imoveis, cidade }) => contar(imoveis, "imóvel", "imóveis") + (cidade ? ` em ${cidade}` : "");

/* `estado`: carregando, pronto ou erro. Quem usa troca a `key` quando os dados chegam: a rua muda de tamanho, e a cena é medida de novo. */
export function Rua({ estado, vitrines, aoTentar }) {
  const raiz = useRef(null);
  useCena(raiz, passear, TARDE);

  /** Pelo Tab, a rua anda até a loja que recebeu o foco. */
  const irAte = ({ target, currentTarget: fila }) => {
    const parte = target.closest(".pp-lote, .pp-convite");
    if (!parte || !("animada" in raiz.current.dataset) || !target.matches(":focus-visible")) return;
    const rua = fila.offsetWidth - window.innerWidth;
    const meio = parte.offsetLeft + (parte.offsetWidth - window.innerWidth) / 2;
    const convite = parte.classList.contains("pp-convite");
    window.scrollTo(0, raiz.current.offsetTop + (convite ? rua + emPx(FIM) : Math.min(rua, Math.max(0, meio))));
  };

  const total = vitrines.reduce((soma, v) => soma + v.imoveis, 0);

  return (
    <section className="pp-avenida" ref={raiz}>
      <div className="lp-palco">
        <canvas className="lp-cidade" aria-hidden="true" />
        <div className="pp-calha">
          <div className="pp-fila" onFocus={irAte}>
            <div className="pp-esquina">
              <div className="pp-placa">
                <h1>Rua das Vitrines</h1>
                <span role="status">
                  {estado === "carregando" ? "Abrindo as portas…" : null}
                  {vitrines.length ? `${contar(vitrines.length, "vitrine no ar", "vitrines no ar")}, com ${contar(total, "imóvel", "imóveis")}` : null}
                </span>
              </div>
              <p>Cada loja daqui é o site de uma imobiliária, no ar agora. Nenhuma precisou de programador. Escolha uma porta e entre.</p>
            </div>

            <ul className="pp-lojas">
              {vitrines.slice(0, NA_RUA).map((v, n) => <Vitrine key={v.slug} v={v} n={n} />)}
              {vitrines.length ? null : (
                <li className="pp-lote">
                  <div className="lm-loja" style={{ "--erguida": 0 }}><Fachada nome=" " endereco=" "><div className="lm-aco" /></Fachada></div>
                  <Ipe className="pp-ipe" />
                  {estado === "carregando" ? null : (
                    <div className="pp-bilhete">
                      {estado === "erro" ? (
                        <><p>Não consegui abrir as vitrines agora.</p><button type="button" className="lp-botao lp-botao--menor" onClick={aoTentar}>Tentar de novo</button></>
                      ) : <p>Ainda não há vitrine publicada nesta rua. A primeira pode ser a sua.</p>}
                    </div>
                  )}
                </li>
              )}
            </ul>

            <div className="pp-lote" aria-hidden="true">
              <div className="lm-loja is-acesa"><Fachada nome="Sua imobiliária" endereco="sua-imobiliaria.omnimob.app"><Interior /><div className="lm-aco" /></Fachada></div>
            </div>
            <div className="pp-convite">
              <h2>A próxima loja é a sua.</h2>
              <p>Escolha um modelo, arraste as peças e publique. São 14 dias com tudo liberado, sem cartão.</p>
              <Link className="lp-botao" to="/?teste=1">Testar grátis por 14 dias</Link>
            </div>
            <span className="lp-calcada" />
          </div>
        </div>
        <Passeio />
      </div>
    </section>
  );
}

const Vitrine = ({ v, n }) => (
  <li className="pp-lote" style={{ "--marca": v.cor }}>
    <a className="lm-loja is-acesa" href={v.endereco} target="_blank" rel="noreferrer" aria-label={`${v.nome}, ${acervo(v)}. Abre em outra aba.`}>
      <Fachada nome={v.nome} letras endereco={v.endereco.replace(/^https?:\/\//, "")}>
        <div className="lm-vitrine pp-capa"><img src={urlNaLargura(v.capa, 640)} alt="" /><b>{acervo(v)}</b></div>
        <div className="lm-entrada"><NaPorta n={n} /><i className="pp-porta" /></div>
        <div className="lm-aco" />
      </Fachada>
    </a>
    {v.logoUrl ? <span className="pp-bandeira"><img src={v.logoUrl} alt="" /></span> : null}
    <Ipe className="pp-ipe" roxo={n % 2 === 0} />
    {v.frase ? <p className="pp-cavalete">{v.frase}</p> : null}
  </li>
);

const EQUIPE = [["corretora", PRETO, ROXO], ["atendente", LATAO, PRETO], ["cliente", CREME, "#4a35a8"], ["dona", "#5f3bd2", PRETO]]; // quem, camisa, calça

/** Quem atende, atrás do vidro da porta. Com o ponteiro na loja, a porta abre e a pessoa acena. */
function NaPorta({ n }) {
  const [quem, camisa, calca] = EQUIPE[n % EQUIPE.length];
  const pele = peleDe(quem);
  return (
    <svg className="pp-na-porta" viewBox="0 0 90 190">
      <T w="14" cor={calca} d="M38 118v62M53 118v62" />
      <path fill={PRETO} d="M25 189v-3q1-7 9-7h12v10zM46 189v-10h12q8 0 9 7v3z" />
      <T w="10" cor={camisa} d="m30 74-7 28" /><T w="8.500" cor={pele} d="m22 106 2 8" />
      <path fill={camisa} d="M25 74q0-17 15-17h11q15 0 15 17v50H25z" />
      <g className="pp-aceno" style={em(74, 84)}>
        <T w="8.500" cor={pele} d="m75 78 2-20" /><circle cx="77.500" cy="53" r="6.500" fill={pele} /><T w="3.600" cor={pele} d="m73 51-3-7M76 49l-1-8M80 49l1.500-8M82.500 52l4-6" />
        <T w="10" cor={camisa} d="m74 84 1.500-8" />
      </g>
      <T w="10" cor={camisa} d="m62 73 12 11" />
      <g transform="translate(46 39) scale(1.12)"><Cabeca quem={quem} /></g>
    </svg>
  );
}

const Pata = ({ x, f, cor }) => <g className="pp-pata" style={{ ...em(x, 204), "--f": f }}><T w="8.500" cor={cor} d={`M${x} 204v32`} /></g>;

/** Quem passeia com o caramelo, e no fim ergue a porta da própria loja. */
const Passeio = () => (
  <svg className="pp-passeio" viewBox="0 0 250 250" aria-hidden="true">
    <ellipse cx="124" cy="242" rx="112" ry="7" fill="#0b0720" opacity="0.4" />
    <g className="pp-corpo">
      <g className="pp-solto" style={em(80, 80)}><T w="10" cor="#a9693f" d="M80 116v22" /><T w="13" cor="#b8942a" d="M80 80v36" /></g>
      <Perna f={0.5} cor="#33266c" /><Perna f={0} cor={ROXO} />
      <path fill={LATAO} d="M57 88q0-24 21-24h5q21 0 21 24v60H57z" />
      <T w="4" cor={PRETO} d="M66 68 98 128" /><path fill={PRETO} d="M88 122h30l3 28H85z" />
      <g transform="translate(83 42) scale(1.42)"><Cabeca quem="dona" olha={1} /></g>
      <T w="13" cor="#c9a32c" d="m88 82 8 30 14 4" /><T w="10" cor="#b97648" d="m114 117 8 1" />
    </g>
    <T w="2.600" cor="#5f3bd2" d="M124 119q28 62 74 67" />
    <Pata x={164} f={0.5} cor="#a9702c" /><Pata x={196} f={0} cor="#a9702c" />
    <g className="pp-rabo" style={em(156, 192)}><T w="8" cor="#c98a3e" d="M156 192q-18-6-13-26" /></g>
    <path fill="#c98a3e" d="M150 196q0-16 16-16h26q8-1 13-14l12 6q-2 30-8 38-4 5-12 4l-32-2q-15 0-15-16z" />
    <Pata x={169} f={0} cor="#c98a3e" /><Pata x={201} f={0.5} cor="#c98a3e" />
    <path fill="#c98a3e" d="M198 160q2-14 16-14 11 0 14 10l12 5q3 8-4 11-10 3-16 2-20 0-22-14z" />
    <path fill="#e6bd80" d="M226 163q10-3 14 0 1 7-5 8-8 2-13 1z" /><circle cx="239" cy="161.500" r="3" fill={PRETO} />
    <circle className="lp-olhos" cx="220" cy="156.500" r="2" fill={PRETO} /><path fill="#8a5a22" d="M208 148q-12 0-13 13-1 9 4 12 9-7 9-25z" />
    <T w="5" cor="#5f3bd2" d="m196 176 17 7" /><circle cx="205" cy="186" r="3.600" fill={LATAO} />
  </svg>
);
