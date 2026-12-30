import { em, PRETO, T } from "./Pessoas.jsx";

/* O que as cenas de rua têm em comum, na landing e na página das vitrines: a árvore e as pernas de quem anda. O chão de
   pedra e o passo estão em `rolagem.css`. */

const COPA = [[130, 98, 62], [76, 130, 48], [186, 128, 50], [104, 66, 44], [164, 68, 46], [52, 170, 34], [210, 168, 34], [132, 162, 50], [96, 192, 28], [172, 190, 30]];
const SOL = [[104, 60, 36], [150, 56, 34], [74, 112, 32], [122, 98, 38], [172, 92, 28], [52, 154, 20], [100, 142, 24]];
const PETALAS = [[148, 134], [192, 130], [172, 160], [126, 180], [214, 158], [84, 178], [224, 184], [150, 206], [88, 432], [166, 435], [112, 438], [200, 431], [58, 436]];

/** O ipê da calçada, amarelo ou roxo. */
export const Ipe = ({ roxo, className }) => (
  <svg className={className} viewBox="0 0 260 440" aria-hidden="true">
    <T w="15" cor="#241835" d="M130 432q4-68-1-130" /><T w="8" cor="#241835" d="M129 318 84 212M129 300l46-92M130 306l2-108" />
    <g fill={roxo ? "#6d3cb4" : "#d9a426"}>{COPA.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>
    <g fill={roxo ? "#8a57cf" : "#eebc2c"}>{SOL.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>
    <g fill={roxo ? "#b48aea" : "#ffe08a"}>{PETALAS.map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="5" ry="3.400" />)}</g>
  </svg>
);

/** `f` é a fase no ciclo do passo: meia volta separa uma perna da outra. */
export const Perna = ({ f, cor }) => (
  <g className="lp-coxa" style={{ ...em(80, 142), "--f": f }}>
    <g className="lp-canela" style={em(80, 188)}><T w="14" cor={cor} d="M80 188v40" /><path fill={PRETO} d="M72 241v-13h15q14 2 16 10v3z" /></g>
    <T w="16" cor={cor} d="M80 142v46" />
  </g>
);
