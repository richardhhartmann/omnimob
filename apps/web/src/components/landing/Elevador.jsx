import { useRef } from "react";
import { Check, LockSimple } from "@phosphor-icons/react";
import { gsap } from "gsap";
import { Omniflow } from "./Escrita.jsx";
import { RESPIRO, respirar, useCena } from "./rolagem.js";

/* O funil do Omniflow como um prédio em corte: cada etapa é um andar, e o negócio do 142 desce de
   elevador junto com a rolagem, até o térreo. A cabine fica parada na tela; quem anda é o prédio. */

const ENTARDECER = { hora: 18.9, fachada: false, mergulho: 0, afasta: 0, sobe: 0, luz: 0, acesas: 0.45, passeio: 0.62 };

// As silhuetas de cada sala, no mesmo desenho das janelas acesas da cidade (ver `desenharDentro`, em `cidade.js`).
const Pessoa = ({ x, h = 134 }) => <><circle cx={x} cy={161 - h} r="11" /><rect x={x - 17} y={176 - h} width="34" height={h} rx="13" /></>;
const AoTelefone = ({ x }) => <><path d={`M${x + 12} 50l21 7-17-25`} fill="none" stroke="#5e3414" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" /><rect x={x + 9} y="15" width="6.500" height="21" rx="3" transform={`rotate(-8 ${x + 12} 26)`} /></>;
const Mesa = ({ x, w = 130 }) => <><rect x={x} y="90" width={w} height="7" /><rect x={x + 9} y="94" width="6" height="60" /><rect x={x + w - 15} y="94" width="6" height="60" /></>;
const Estante = ({ x }) => <path d={`M${x} 26h64v130h-64zM${x + 6} 32v26h52v-26zM${x + 6} 65v26h52v-26zM${x + 6} 98v26h52v-26z`} fillRule="evenodd" />;
const Planta = ({ x }) => <path d={`M${x - 11} 150l3-32h16l3 32zM${x - 2} 118q-22-14-20-40 18 10 20 40 0-34 14-52 8 28-14 52 10-18 26-20-6 18-26 20z`} />;
const Tela = ({ x }) => <path d={`M${x} 50h50v31h-50zM${x + 22} 81h6v9h-6z`} />;

// As sete etapas reais (`api/src/services/flow/funil.js`).
const ETAPAS = [
  { nome: "Lead", sala: <><Mesa x={70} /><Tela x={132} /><Pessoa x={96} h={108} /><Planta x={262} /></>, negocios: [["Studio na Mooca", "R$ 465.000"], ["Casa no Ipiranga", "R$ 1.120.000"]] },
  { nome: "Contato", sala: <><Pessoa x={58} /><AoTelefone x={58} /><Mesa x={116} w={116} /><Estante x={255} /></>, negocios: [["Casa no Butantã", "R$ 760.000"], ["Sobrado na Lapa", "R$ 980.000"]] },
  { nome: "Visita", sala: <><path d="M44 14h74v142h-74zM51 21v135h60v-135z" fillRule="evenodd" /><Pessoa x={158} h={138} /><Pessoa x={204} h={126} /><Planta x={284} /></>, negocios: [["Loft na Barra Funda", "R$ 610.000"]] },
  { nome: "Proposta", sala: <><Pessoa x={68} h={108} /><Mesa x={92} w={134} /><rect x="138" y="84" width="38" height="6" /><Pessoa x={250} h={112} /></>, negocios: [["Casa em Pinheiros", "R$ 1.480.000"], ["Duplex na Saúde", "R$ 835.000"]] },
  { nome: "Negociação", sala: <><Pessoa x={66} h={130} /><Mesa x={92} w={96} /><Pessoa x={214} h={138} /><Pessoa x={262} h={126} /></>, negocios: [["Flat em Moema", "R$ 720.000"]] },
  { nome: "Aprovação", sala: <><Estante x={40} /><Mesa x={128} /><Pessoa x={194} h={110} /><Planta x={288} /></>, negocios: [["Casa no Tatuapé", "R$ 1.050.000"]] },
  { nome: "Ganho", negocios: [] },
];

/** A trava do fechamento. `contrato` é a terceira linha: aqui ela falta, na papelada ela se resolve. */
export const Trava = ({ cadeado, contrato }) => (
  <div className="lp-trava">
    <span className="lp-trava__cadeado">{cadeado}</span>
    <ul>
      {["Jurídico aprovou", "Financeiro aprovou"].map((t) => <li key={t}><i><Check size={13} weight="bold" /></i>{t}</li>)}
      {contrato}
    </ul>
  </div>
);

function descer(tl, q, _, celular) {
  const um = (s) => q(s)[0];
  const andares = um(".lp-torre__andares");
  const andar = um(".lp-andar").offsetHeight;
  const cabos = um(".lp-cabine__cabos");
  const ponteiro = um(".lp-mostrador__ponteiro");
  const escuros = q(".lp-sala__escuro");
  gsap.set(andares, { y: 0 });
  gsap.set(cabos, { scaleY: 0 });
  gsap.set(ponteiro, { rotation: 0 });
  gsap.set(escuros, { opacity: (n) => (n ? 1 : 0) });
  const viajar = (ate, em, duration, ease) => tl.to(andares, { y: -ate * andar, duration, ease }, em)
    .to(cabos, { scaleY: ate / 5, duration, ease }, em)
    .to(ponteiro, { rotation: ate * 30, duration, ease }, em);

  // Metade do tempo descendo, metade parado no andar com a luz acesa.
  const terreo = 8 + 5 * 27;
  tl.fromTo(um(".lp-cidade"), { y: "28vh" }, { y: 0, duration: terreo + 14 }, 0);
  for (let n = 1; n < 6; n += 1) {
    const em = 8 + (n - 1) * 27;
    viajar(n, em, 14, "power2.inOut");
    tl.to(escuros[n - 1], { opacity: 1, duration: 4 }, em + 1)
      .to(escuros[n], { opacity: 0, duration: 3 }, em + 9);
  }

  // O térreo não abre: a cabine tenta, bate e volta.
  const [juridico, financeiro, contrato] = q(".lp-trava li");
  viajar(5.15, terreo, 6, "power2.out");
  viajar(5, terreo + 6, 8, "bounce.out");
  tl.from(um(".lp-trava"), { opacity: 0.25, duration: 5 }, terreo - 1)
    .from([juridico, financeiro].map((l) => l.firstElementChild), { scale: 0, duration: 4, stagger: 3, ease: "back.out(2.4)" }, terreo)
    .to(um(".lp-trava__cadeado"), { keyframes: { rotate: [0, -14, 12, -8, 0] }, duration: 7 }, terreo + 6)
    .from(contrato, { color: "#ffffff", duration: 3 }, terreo + 7);
  const [mesa, texto] = [um(".lp-mesa"), um(".lp-texto")];
  if (celular) {
    // Não cabem o texto, o andar e o térreo: a tela desce junto com a cabine.
    const k = mesa.getBoundingClientRect().width / mesa.offsetWidth;
    tl.to([mesa, texto], { y: -172 * k, duration: 12, ease: "sine.inOut" }, terreo - 14)
      .to([mesa, texto], { y: -190 * k, duration: RESPIRO, ease: "power3.out" }, terreo + 17);
  } else respirar(tl, [mesa, texto], terreo + 17);
}

export function Elevador() {
  const raiz = useRef(null);
  useCena(raiz, descer, ENTARDECER);

  return (
    <section className="lp-elevador" id="omniflow" data-topo="noite" ref={raiz}>
      <div className="lp-palco lp-cena">
        <canvas className="lp-cidade" aria-hidden="true" />
        <div className="lp-texto">
          <time>Dia 9, 18h40</time>
          <h2>Cada etapa é um andar.</h2>
          <p>
            No <Omniflow>,</Omniflow> o negócio desce sete etapas que a equipe inteira enxerga. A porta do térreo só abre com o
            jurídico e o financeiro de acordo e o contrato assinado.
          </p>
          <p className="lp-nota">O <Omniflow /> é um módulo à parte, que você liga quando quiser. A trava vem a partir do Profissional.</p>
          <div className="lp-mostrador">
            <svg viewBox="0 0 420 192" role="img" aria-label={`As sete etapas: ${ETAPAS.map((e) => e.nome).join(", ")}.`}>
              <path d="M98 170a112 112 0 0 1 224 0" />
              {ETAPAS.map(({ nome }, n) => {
                const a = Math.PI * (1 - n / 6);
                const [c, s] = [Math.cos(a), Math.sin(a)];
                return (
                  <g key={nome}>
                    <path d={`M${210 + 104 * c} ${170 - 104 * s}L${210 + 118 * c} ${170 - 118 * s}`} />
                    <text x={210 + 130 * c} y={175 - 130 * s} textAnchor={n < 3 ? "end" : n > 3 ? "start" : "middle"}>{nome}</text>
                  </g>
                );
              })}
            </svg>
            <i className="lp-mostrador__ponteiro" />
          </div>
        </div>

        <div className="lp-mesa" aria-hidden="true">
          <div className="lp-torre">
            <div className="lp-torre__andares">
              {ETAPAS.map(({ nome, sala, negocios }, n) => (
                <div className="lp-andar" key={nome}>
                  <div className="lp-sala">
                    <strong>{nome}</strong><small>{n < 6 ? `${6 - n}º andar` : "Térreo"}</small>
                    {sala ? <svg viewBox="0 0 320 150">{sala}</svg> : null}
                    {negocios.map(([titulo, preco]) => <span className="lp-negocio" key={titulo}>{titulo}<b>{preco}</b></span>)}
                    {sala ? <div className="lp-sala__escuro" /> : (
                      <Trava cadeado={<LockSimple size={34} weight="fill" />} contrato={<li className="is-falta"><i />Falta assinar o contrato</li>} />
                    )}
                  </div>
                </div>
              ))}
              <div className="lp-torre__terreo" />
            </div>
            <div className="lp-cabine">
              <i className="lp-cabine__cabos" />
              <div className="lp-negocio lp-negocio--142">
                <img src="/landing/sala-p.webp" alt="" />Apartamento 142<b>R$ 890.000</b><small>Marina Duarte</small>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
