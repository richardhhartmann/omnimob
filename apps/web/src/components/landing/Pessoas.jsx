/* ────────────────────────────────────────────────────────────────────────────
   O vocabulário dos desenhos de gente, nos modais e nas páginas públicas: o traço, o rosto
   e o elenco. Quem se mexe só diz a classe e o eixo em que gira (`em`); o movimento está no
   CSS de cada cena.
   ──────────────────────────────────────────────────────────────────────────── */

export const PRETO = "#14102a";
export const ROXO = "#3c2d7d";
export const LATAO = "#d4af37";
export const CREME = "#fbf3dc";

export const em = (x, y) => ({ transformOrigin: `${x}px ${y}px` });

/** Traço grosso de ponta redonda: braço, perna, cabo. */
export const T = ({ w = 9, cor, ...resto }) => <path fill="none" stroke={cor} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" {...resto} />;

/** Cada um foi desenhado virado para um lado (`lado`: 1 é a direita). O cabelo é uma lista de [cor, desenho, traço?],
 *  e não JSX, porque a maquete da página Sobre desenha as mesmas pessoas em canvas (`publicas/maquete.js`). */
export const ELENCO = {
  dona: { lado: -1, pele: "#b97648", atras: [["#2a1710", "M3-14a7 7 0 1 0 14 0 7 7 0 1 0-14 0z"]], cabelo: [["#2a1710", "M-12-1q-2-14 11-14 14 0 14 15 0 7-3 9-1-9-5-13-8 4-17 3z"], [CREME, "M-11-8Q0-7 12-12", 3.5]] },
  atendente: { lado: 1, pele: "#6f4329", corado: "#c0563d", cabelo: [["#160e0c", "M-12 1q-3-16 12-16t12 12q-6 1-11-3-3 5-8 5-1 5-5 2z"]] },
  corretora: { lado: 1, pele: "#f1c39d", atras: [["#1c1210", "M-14-2q0-14 14-14t14 14q2 10-1 15H-13q-3-5-1-15z"]], cabelo: [["#1c1210", "M-12.500 2q-2-17 12-17 13 0 12.500 14-8-2-13-9-3 9-11.500 12z"]] },
  marina: { lado: 1, pele: "#dba176", corado: "#e0704f", atras: [["#4b2413", "M-13-4q1-12 13-12t14 13q1 9-1 13 4 6-1 10-7 4-13 0-9 3-14-2-4-6 0-11-1-6 2-11z"]], cabelo: [["#4b2413", "M-12.500 3q-2-18 12-18 13 0 13 13-9 0-14-8-3 9-11 13z"], ["#d4af37", "M-9.500-8.500l5 4", 3]] },
  cliente: { lado: -1, pele: "#d79a6c", cabelo: [["#6a3b1d", "M12-1q2-15-12-15-13 0-12 11 9 0 14-4 2 4 5 5 0 4 5 3zM10 6q-1 9-10 9-8 0-9-8 4 2 9 1 6 0 10-2z"], ["#fff", "M-7 5.200q3 2.600 6 0", 1.5]] },
};
const fios = (lista = []) => lista.map(([cor, d, traco]) => (traco ? <T key={d} w={traco} cor={cor} d={d} /> : <path key={d} fill={cor} d={d} />));
export const peleDe = (quem) => ELENCO[quem].pele;

/** A cabeça de alguém do elenco, centrada em 0,0. `olha` é o lado: 1 para a direita, -1 para a esquerda. */
export const Cabeca = ({ quem, olha = ELENCO[quem].lado }) => {
  const { lado, pele, corado = "#e2775f", atras, cabelo } = ELENCO[quem];
  return (
    <g transform={olha === lado ? undefined : "scale(-1 1)"}>
      {fios(atras)}
      <g transform={`scale(${lado} 1)`}>
        <path d="M-4 8h8v14h-8z" fill={pele} style={{ filter: "brightness(0.86)" }} />
        <ellipse rx="11.6" ry="12.8" fill={pele} />
        <circle cx="-9.5" cy="1.6" r="2.7" fill={pele} />
        <g className="lp-olhos" fill={PRETO}><circle cx="1.6" cy="-0.6" r="1.35" /><circle cx="8" cy="-0.6" r="1.35" /></g>
        <T w="1.5" cor={PRETO} d="M1.8 5.4q3 3 6 0" />
        <circle cx="-1.6" cy="3.8" r="2.1" fill={corado} opacity="0.45" />
      </g>
      {fios(cabelo)}
    </g>
  );
};
