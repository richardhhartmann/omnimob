import { useEffect, useRef } from "react";
import { WhatsappLogo } from "@phosphor-icons/react";
import { WHATSAPP_DA_OMNIMOB } from "../../utils/whatsappDaOmnimob";
import { criarCidade } from "../landing/cidade.js";
import { T } from "../landing/Pessoas.jsx";

const CANAIS = [
  { nome: "WhatsApp", texto: "Dúvida comercial ou de uso. É o caminho mais rápido.", href: WHATSAPP_DA_OMNIMOB, target: "_blank", rel: "noreferrer" },
  { nome: "E-mail", texto: "contato@omnimob.app, para o que leva anexo: proposta, migração, nota fiscal.", href: "mailto:contato@omnimob.app" },
  { nome: "Privacidade", texto: "privacidade@omnimob.app, para ver, corrigir ou apagar os seus dados.", href: "mailto:privacidade@omnimob.app" },
];

/** A rua à noite e, na frente dela, a parede do prédio com a arandela acesa. */
export function Parede() {
  const tela = useRef(null);
  useEffect(() => {
    const cidade = criarCidade(tela.current);
    const pintar = () => { cidade.medir(2); cidade.desenhar({ hora: 20, acesas: 0.55, passeio: 2.1 }); };
    const observador = new ResizeObserver(pintar);
    observador.observe(tela.current);
    return () => observador.disconnect();
  }, []);
  return (
    <div className="pp-rua" aria-hidden="true">
      <canvas ref={tela} />
      <div className="pp-parede"><i className="pp-arandela" /></div>
    </div>
  );
}

const PELE = "#c98a5a";
const CABELO = "#2a1710";
const CACHOS = [[133, 36, 17], [152, 27, 19], [170, 38, 16], [124, 76, 11], [128, 63, 13], [140, 54, 13], [154, 51, 13], [167, 56, 13], [176, 67, 11], [178, 79, 9]];

/* Quem atende. A mão livre acena; com um canal apontado, ela mostra do que se trata. */
const Atendente = () => (
  <svg viewBox="0 0 316 196" aria-hidden="true">
    <path fill="#cfc3fb" d="M0 0h316v196H0z" /><path fill="#bdaef6" d="M0 0h110v196H0zM250 0h66v196h-66z" />
    <path fill="#0b0a12" d="M22 160h46l-5 36H27z" /><path fill="#4a35a8" d="M45 162q-32-6-32-38 30 2 32 38zM46 158q-4-36 22-52 12 32-22 52zM42 146q-20-20-10-46 22 16 10 46z" />
    <path fill="#5f3bd2" d="M78 200q0-62 50-68h44q50 6 50 68z" />
    <T w="2.400" cor="#cfc3fb" d="M96 172q8-8 10 0t10-2M122 190q8-8 10 0t10-2M108 152q8-8 10 0t10-2M166 160q8-8 10 0t10-2M178 184q8-8 10 0t10-2M144 164q8-8 10 0t10-2" />
    <path fill="#a86c40" d="M139 106h23v24q-11 12-23 0z" />
    {CACHOS.slice(0, 3).map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill={CABELO} />)}
    <ellipse cx="151" cy="86" rx="27" ry="30" fill={PELE} />
    {CACHOS.slice(3).map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill={CABELO} />)}
    <g className="lp-olhos" fill="#14102a"><circle cx="146" cy="86" r="2.700" /><circle cx="166" cy="86" r="2.700" /></g>
    <T w="2.600" cor="#14102a" d="M147 99q9 8 17 0" /><circle cx="137" cy="96" r="4.500" fill="#d9603f" opacity="0.4" />
    <T w="6" cor="#fbf3dc" d="M121 84q-2-46 30-46t30 40" /><rect x="112" y="78" width="16" height="28" rx="7" fill="#0b0a12" />
    <T w="3" cor="#0b0a12" d="M122 105q4 14 26 11" /><circle cx="150" cy="115" r="4.500" fill="#0b0a12" /><circle cx="121" cy="114" r="3.600" fill="#d4af37" />
    <T w="27" cor="#5f3bd2" d="m203 170 32-14" />
    <g className="pp-braco">
      <T w="21" cor={PELE} d="m236 150 2-38" /><T w="26" cor="#4e2fb8" d="m235 158 1-20" />
      <circle cx="239" cy="102" r="13" fill={PELE} /><T className="pp-dedos" w="7.500" cor={PELE} d="m230 98-5-19M237 95l-1-22M245 96l4-21M250 101l9-15M230 106l-11-9" />
      {/* Cada objeto traz a mão que o segura: a palma por trás, o polegar numa borda e os outros dedos na outra. */}
      <g className="pp-objeto">
        <path fill={PELE} d="M216 106h45q1 20-16 23h-13q-17-4-16-23z" /><rect x="219" y="54" width="38" height="66" rx="8" fill="#0b0a12" /><rect x="222.500" y="59" width="31" height="54" rx="4" fill="#1fa855" /><WhatsappLogo x="225" y="71" width="26" height="26" color="#fff" weight="fill" />
        <T w="7" cor={PELE} d="M262 84h-4M263 92.500h-5M263 101h-5M261 109.500h-4" /><T w="8.500" cor={PELE} d="M216.500 113q-2-7 2.500-13" />
      </g>
      <g className="pp-objeto">
        <path fill="#fff" d="M203 68h70v46h-70z" /><path fill="#d4af37" d="m203 68 35 27 35-27z" /><T w="2" cor="#c9bdf3" d="m204 113 24-23M272 113l-24-23" />
        <T w="9.500" cor={PELE} d="M233 124q-1-8-6-15" />
      </g>
      <g className="pp-objeto">
        <path fill={PELE} d="M214 106h49q1 20-18 23h-13q-19-4-18-23z" /><T w="7" cor="#fff" d="M226 80V68q0-13 12-13t12 13v12" /><rect x="217" y="78" width="42" height="42" rx="6" fill="#d4af37" /><path fill="#0b0a12" d="M238 88a6 6 0 0 1 3.500 11l2 9h-11l2-9a6 6 0 0 1 3.500-11z" />
        <T w="7" cor={PELE} d="M264 90h-4M265 98.500h-5M264 107h-5" /><T w="8.500" cor={PELE} d="M214.500 113q-2-7 2.500-13" />
      </g>
    </g>
  </svg>
);

/** Os canais diretos. `acena`: o recado chegou, e ela responde. */
export const Interfone = ({ acena }) => (
  <div className={`pp-interfone${acena ? " is-acenando" : ""}`}>
    <div className="pp-interfone__tela"><Atendente /></div>
    <span className="pp-interfone__som" />
    {CANAIS.map(({ nome, texto, ...link }) => (
      <a key={nome} {...link}><i aria-hidden="true" /><span><strong>{nome}</strong>{texto}</span></a>
    ))}
  </div>
);
