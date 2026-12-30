import { Cabeca, CREME, em, LATAO, PRETO, ROXO, T } from "./Pessoas.jsx";

/* ────────────────────────────────────────────────────────────────────────────
   As duas portas do modal do teste: a loja que ainda vai abrir e a loja cheia de gente.
   Paradas, são um retrato; com o ponteiro (ou o foco) em cima, a cena anda. O movimento
   todo está em `modais.css`: aqui cada peça móvel só diz a classe e o eixo em que gira.
   ──────────────────────────────────────────────────────────────────────────── */

const Fundo = ({ parede }) => (
  <>
    <path fill={parede} d="M0 0h256v290H0z" />
    <path fill="#d8b87a" d="M0 290h256v78H0z" />
    <T w="1.2" cor="#c19d5c" d="M0 314h256M0 341h256M52 290 30 368M128 290v78M204 290l22 78" />
    <path fill="#f4efff" d="M0 283h256v8H0z" />
  </>
);

const Casinha = ({ x, y, cor }) => (
  <g transform={`translate(${x} ${y})`}>
    <path fill="#fff" d="M0 0h26v32H0z" />
    <path fill={cor} d="M2.5 2.5h21v17h-21z" />
    <path fill={ROXO} d="m13 5.500 7 6h-2v6H8v-6H6z" />
    <path fill="#cfc6ea" d="M3 23h14v2.200H3zM3 27h9v2.200H3z" />
  </g>
);

const Visto = ({ x, y, n }) => (
  <g className="lm-visto" style={{ ...em(x, y), "--n": n }}>
    <circle cx={x} cy={y} r="6.500" fill={LATAO} />
    <T w="1.900" cor={PRETO} d={`M${x - 2.8} ${y}l2 2.200 3.600-4.200`} />
  </g>
);

const BANDEIRAS = Array.from({ length: 11 }, (_, i) => {
  const x = 6 + i * 24.4;
  const t = (x % 128) / 128;
  return { x, y: 6 + 76 * t * (1 - t), cor: [LATAO, "#6f54dc", PRETO][i % 3] };
});

/** A dona pendura a placa na loja ainda vazia. */
export const LojaNova = () => (
  <svg className="lm-quadro" viewBox="0 0 256 368" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><radialGradient id="lm-clarao"><stop stopColor="#ffd97f" stopOpacity="0.95" /><stop offset="1" stopColor="#ffd97f" stopOpacity="0" /></radialGradient></defs>
    <Fundo parede="#ddd4fd" />
    <path fill="#efeaff" d="m16 196 62-16v84l-62 16zM86 178l40-10v84l-40 10z" />

    <g className="lm-lampada" style={em(76, 0)}>
      <circle className="lm-clarao" cx="76" cy="62" r="78" fill="url(#lm-clarao)" />
      <T w="1.800" cor={PRETO} d="M76 0v44" />
      <path fill={PRETO} d="M71 42h10v8H71z" />
      <circle cx="76" cy="59" r="10.500" fill="#fff" /><circle className="lm-clarao" cx="76" cy="59" r="10.500" fill="#ffe08f" />
    </g>

    <g className="lm-bandeiras">
      <T w="1.500" cor={PRETO} d="M-2 5Q64 45 128 6 192 45 258 6" />
      {BANDEIRAS.map((b) => <path key={b.x} fill={b.cor} d={`M${b.x - 8} ${b.y}h16l-8 18z`} />)}
    </g>

    {/* escada */}
    <T w="4" cor="#8d6a1f" d="m206 176-8 166M224 176l8 166" />
    <T w="5.500" cor="#c0932f" d="m199 172-17 172M231 172l17 172M194 232h42M191 262h48M188 292h54M185 320h60M197 202h36" />
    <path fill="#a57c22" d="M193 166h44v8h-44z" />

    {/* a dona: a mão de trás segura a placa, a da frente martela */}
    <g className="lm-dona" style={em(212, 230)}>
      <g className="lm-apoio" style={em(203, 122)}><T w="8.500" cor="#a9693f" d="m203 122-23 21-20 4" /><T w="10.500" cor="#b8942a" d="m203 122-9 8" /></g>
      <T w="13" cor="#33266c" d="m219 170 4 54" /><T w="13" cor={ROXO} d="m208 170-4 54" />
      <path fill={PRETO} d="M192 231v-3q1-6 9-6h9v9zM213 231v-3q1-6 9-6h9v9z" />
      <path fill={LATAO} d="M198 124q0-12 12-12h6q12 0 12 12l-1 50h-28z" />
      <g transform="translate(212 93)"><Cabeca quem="dona" /></g>
    </g>

    <g className="lm-placa-nova" style={em(36, 118)}>
      <rect x="22" y="108" width="142" height="50" rx="5" fill="#0b0a12" stroke={LATAO} strokeWidth="2.500" />
      <text x="93" y="139" textAnchor="middle" fontSize="17" fontWeight="750" letterSpacing="-0.400">Sua imobiliária</text>
      <circle cx="33" cy="118" r="2.200" fill={LATAO} /><circle cx="153" cy="118" r="2.200" fill={LATAO} />
    </g>
    <T className="lm-batida" w="2" cor={LATAO} d="m146 103-4-9M155 101v-10M164 104l5-8" />

    <g className="lm-dona" style={em(212, 230)}>
      <T w="10.500" cor={LATAO} d="m218 122-20 13" />
      <g className="lm-martelo" style={em(198, 135)}>
        <T w="3.600" cor="#8d6a1f" d="M198 115V88" />
        <path fill={PRETO} d="M186 84h20l4 3v5h-24z" />
        <T w="8.500" cor="#b97648" d="M198 135v-19" />
      </g>
    </g>

    {/* a mudança: uma caixa só */}
    <g className="lm-broto" style={em(60, 300)}>
      <T w="3" cor={ROXO} d="M60 306v-26" />
      <path fill={ROXO} d="M60 288q-22-2-24-22 21 0 24 22zM60 282q1-22 21-26 3 21-21 26zM59 274q-13-12-7-29 15 10 7 29z" />
    </g>
    <path fill="#8a6231" d="M28 298h64v12H28z" />
    <path className="lm-aba" style={em(28, 299)} fill="#b98a4e" d="M28 298h32v5H28z" />
    <path className="lm-aba lm-aba--direita" style={em(92, 299)} fill="#b98a4e" d="M60 298h32v5H60z" />
    <path fill="#cfa268" d="M26 303h68v46H26z" /><path fill="#e6cfa0" d="M54 303h12v18H54z" />
  </svg>
);

/** A equipe na lida: alguém atende, um imóvel novo vai para o mural e um negócio se fecha. */
export const LojaCheia = () => (
  <svg className="lm-quadro" viewBox="0 0 256 368" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <Fundo parede="#6f54dc" />

    {/* o mural, com uma vaga para o imóvel que está sendo cadastrado */}
    <path fill={PRETO} d="M12 24h108v86H12z" /><path fill={CREME} d="M15 27h102v80H15z" />
    <T w="1.300" cor="#cdb98a" strokeDasharray="3 3.500" d="M86 70h24v30H86z" />
    {[["#cfc3fb", 21, 32], ["#f3dc9a", 53, 32], ["#b7a4f4", 85, 32], ["#f3dc9a", 21, 69], ["#cfc3fb", 53, 69]].map(([cor, x, y]) => <Casinha key={`${x}${y}`} x={x} y={y} cor={cor} />)}
    <g className="lm-voa" style={em(98, 85)}><Casinha x={85} y={69} cor="#f3dc9a" /></g>
    <Visto x={46} y={35} n={0} /><Visto x={110} y={35} n={1} /><Visto x={46} y={72} n={2} />

    {/* relógio e prateleira */}
    <circle cx="214" cy="46" r="17" fill={PRETO} /><circle cx="214" cy="46" r="14" fill={CREME} />
    <T className="lm-ponteiro" style={em(214, 46)} w="2.200" cor={PRETO} d="M214 46V36" />
    <T className="lm-ponteiro lm-ponteiro--horas" style={em(214, 46)} w="2.600" cor={PRETO} d="M214 46h7" />
    {[[146, 34, CREME], [157, 40, LATAO], [168, 36, PRETO], [179, 40, "#b7a4f4"], [193, 31, LATAO], [204, 38, CREME], [215, 40, PRETO]].map(([x, h, cor]) => (
      <g key={x}><path fill={cor} d={`M${x} ${134 - h}h9.500v${h}h-9.500z`} /><path fill="#6f54dc" opacity="0.55" d={`M${x + 2.5} ${140 - h}h4.500v9h-4.500z`} /></g>
    ))}
    <path fill={CREME} d="M138 134h100v6H138z" />

    {/* quem atende */}
    <g className="lm-atende" style={em(62, 236)}>
      <path fill={LATAO} d="M36 232q0-46 20-48h12q20 2 20 48z" />
      <path fill={CREME} d="m55 184 7 12 7-12z" />
      <g transform="translate(62 164)"><Cabeca quem="atendente" /></g>
      {/* o telefone na orelha, e não na frente do rosto */}
      <T w="5.500" cor={CREME} d="m49 156 4 18" />
      <T w="8" cor="#5f3821" d="m35 210 12-31" /><T w="6" cor="#5f3821" d="m47 176 5-4" />
      <T w="10.500" cor="#b8942a" d="m44 196-10 14 3-8" />
    </g>
    <g className="lm-balao" style={em(86, 158)}>
      <path fill="#fff" d="M93 128h34q6 0 6 6v18q0 6-6 6h-27l-12 7 4-10q-5-1-5-6v-15q0-6 6-6z" />
      <path fill={ROXO} d="m110 133 10 8.500h-3v10h-14v-10h-3z" />
    </g>

    {/* mesa */}
    <path fill={PRETO} d="M12 236h100v66H12z" /><path fill={LATAO} d="M12 244h100v3H12z" /><path fill={CREME} d="M4 228h116v9H4z" />
    <path fill="#cfc6ea" d="m28 228 5-26h36l5 26z" /><circle cx="51" cy="215" r="2.800" fill={LATAO} />
    <T className="lm-vapor" w="1.800" cor="#fff" d="M99 208q-4-5 0-9t0-9" /><path fill="#fff" d="M92 213h14v11q0 4-4 4h-6q-4 0-4-4z" /><T w="2.200" cor="#fff" d="M106 217q6 0 5 4t-5 3" />

    {/* o negócio fechado: a corretora com a prancheta, o cliente com a chave */}
    <ellipse cx="182" cy="350" rx="62" ry="9" fill="#a57c22" opacity="0.5" />
    <g className="lm-corretora" style={em(152, 350)}>
      <T w="13" cor="#241b4a" d="m146 288-3 54" /><T w="13" cor={ROXO} d="m157 288 3 54" />
      <path fill={PRETO} d="M136 350v-3q1-5 8-5h8v8zM154 350v-3q1-5 8-5 9 0 9 8z" />
      <path fill={PRETO} d="M136 242q0-13 13-13h6q13 0 13 13v50h-32z" /><path fill={LATAO} d="m146 229 7 20 7-20z" />
      <g transform="translate(152 211)"><Cabeca quem="corretora" /></g>
      <g transform="rotate(-9 146 270)">
        <path fill="#c79552" d="M133 253h25v33h-25z" /><path fill="#fff" d="M135.500 257h20v26.500h-20z" /><path fill={LATAO} d="M141 250.500h9v6h-9z" />
        <path fill="#b7a4f4" d="M138 262h15v2.600h-15zM138 268h11v2.600h-11zM138 274h13v2.600h-13z" />
      </g>
      <T w="9.500" cor="#2c2354" d="m140 240-12 23 9 10" /><T w="8.500" cor="#f1c39d" d="m138 274 3 2" />
    </g>
    <g className="lm-cliente" style={em(214, 350)}>
      <T w="13" cor="#4a35a8" d="m209 288-3 54" /><T w="13" cor="#3f2ba0" d="m220 288 3 54" />
      <path fill={PRETO} d="M194 350q0-8 9-8 7 0 8 5v3zM214 350v-8h8q7 0 8 5v3z" />
      <path fill={CREME} d="M198 242q0-13 13-13h6q13 0 13 13v50h-32z" /><path fill="#e8d8ae" d="M198 268h32v5h-32zM198 278h32v5h-32z" />
      <g transform="translate(214 211)"><Cabeca quem="cliente" /></g>
      <g className="lm-festeja" style={em(226, 241)}>
        <T w="4" cor={LATAO} d="M242 198v17M242 203.500h5.500M242 209.500h4.500" /><circle cx="242" cy="191" r="6.200" fill="none" stroke={LATAO} strokeWidth="4" />
        <T w="9" cor="#d79a6c" d="M242 236v-18" /><T w="11" cor={CREME} d="m226 241 15 6 1-9" />
      </g>
    </g>
    <g className="lm-aperto"><T w="9.500" cor="#2c2354" d="m163 243 8 15" /><T w="9.500" cor="#fffaf0" d="m203 243-8 15" /><T w="8.500" cor="#f1c39d" d="m172 260 11 5" /><T w="8.500" cor="#d79a6c" d="m194 260-9 5" /></g>
  </svg>
);
