import { sorteador } from "../landing/cidade.js";
import { aoLongo, ESCURO, FONTE, gente, LATAO, LILAS, limita, maquete, mesa, movel, notebook, PAPEL, ROXO, trecho, vaso } from "./maquete.js";

/* ────────────────────────────────────────────────────────────────────────────
   A Omnimob como planta de imobiliária: o modelo das duas cenas da página Sobre (`Planta.jsx`).

   As cinco salas são o que o produto faz. Em volta delas a planta nasce com cômodo demais,
   que a borracha apaga; e o que a Omnimob decidiu não fazer aparece só tracejado, sem subir
   do papel: a terceira pessoa na mesa de negociação e o cofre do aluguel.
   ──────────────────────────────────────────────────────────────────────────── */

const salas = {
  cadastro: { nome: "Cadastro", chao: [20, 20, 430, 380], piso: "#f7dc93", letra: [112, 296], tabuas: true, chaos: [[20, 20, 430, 380], [20, 394, 1180, 520]], outro: "#e3d9ff" }, // sobe com o corredor
  divulgacao: { nome: "Divulgação", chao: [444, 20, 800, 380], piso: "#cfc3ff", letra: [538, 296] },
  flow: { nome: "Omniflow", chao: [814, 20, 1180, 380], piso: "#ffc4d8", letra: [910, 296] },
  vitrine: { nome: "Vitrine", chao: [20, 534, 520, 840], piso: "#ffefc2", letra: [112, 802] },
  atendimento: { nome: "Atendimento", chao: [534, 534, 1180, 840], piso: "#eadcff", letra: [628, 802], tabuas: true },
};
salas.cadastro.chaos[0] = salas.cadastro.chao;

const paredes = [
  [0, 0, 437, 20, "cadastro"], [437, 0, 807, 20, "divulgacao"], [807, 0, 1200, 20, "flow"],
  [0, 20, 20, 527, "cadastro"], [0, 527, 20, 860, "vitrine"], [1180, 20, 1200, 400, "flow"], [1180, 510, 1200, 860, "atendimento"],
  [430, 20, 444, 380, "cadastro"], [800, 20, 814, 380, "divulgacao"], [520, 534, 534, 840, "vitrine"],
  [20, 380, 330, 394, "cadastro"], [420, 380, 444, 394, "cadastro"], [444, 380, 590, 394, "divulgacao"], [680, 380, 814, 394, "divulgacao"], [814, 380, 950, 394, "flow"], [1040, 380, 1180, 394, "flow"],
  [20, 520, 330, 534, "vitrine"], [440, 520, 534, 534, "vitrine"], [534, 520, 700, 534, "atendimento"], [800, 520, 1180, 534, "atendimento"],
  [20, 840, 44, 860, "vitrine", 104], [316, 840, 334, 860, "vitrine", 104], [440, 840, 534, 860, "vitrine"], [534, 840, 1180, 860, "atendimento", 30],
];
const vidros = [[44, 847, 316, 853, 38, 104, "vitrine"], [534, 847, 1180, 853, 30, 80, "atendimento"]];
// Dobradiça, largura e por onde a folha varre, em graus.
const portas = [[330, 380, 90, -90, 0, "cadastro"], [590, 380, 90, -90, 0, "divulgacao"], [950, 380, 90, -90, 0, "flow"], [330, 534, 110, 0, 90, "vitrine"], [700, 534, 100, 0, 90, "atendimento"], [440, 840, 106, 180, 270, "vitrine"], [1200, 400, 110, 0, 90, "flow"]];

/* O latão que liga tudo: o imóvel entra uma vez no Cadastro e chega às outras salas. */
const tronco = [[375, 172], [375, 457], [995, 457]];
const ramais = { vitrine: [[385, 457], [385, 590]], divulgacao: [[635, 457], [635, 338]], atendimento: [[750, 457], [750, 566]], flow: [[995, 457], [995, 338]] };
/** Em que ponto do tronco cada sala está ligada: é até onde o latão corre quando ela sobe. */
export const ATE = { cadastro: 0.18, vitrine: 0.33, divulgacao: 0.6, atendimento: 0.73, flow: 1 };

/* As telas da Divulgação: o que se pinta na frente de cada painel, em centímetros. */
const telaDePortal = (c) => { c.fillStyle = PAPEL; c.fillRect(4, 4, 58, 122); c.fillStyle = ROXO; c.fillRect(9, 9, 48, 34); c.fillStyle = LATAO; c.fillRect(9, 50, 30, 8); c.fillStyle = "#b9b2cf"; for (const y of [64, 72, 80]) c.fillRect(9, y, 48, 4); c.fillStyle = "#17132a"; c.fillRect(9, 94, 48, 14); };
const telaDeStatus = (c) => { c.fillStyle = "#3c2d7d"; c.fillRect(4, 4, 58, 122); c.fillStyle = PAPEL; c.fillRect(9, 9, 48, 3); c.beginPath(); c.arc(16, 21, 6, 0, 7); c.fill(); c.fillStyle = LATAO; c.beginPath(); c.moveTo(13, 74); c.lineTo(33, 50); c.lineTo(53, 74); c.lineTo(47, 74); c.lineTo(47, 96); c.lineTo(19, 96); c.lineTo(19, 74); c.fill(); c.fillStyle = PAPEL; c.fillRect(13, 106, 40, 10); };
const telaDeGrade = (c) => { c.fillStyle = PAPEL; c.fillRect(4, 4, 58, 122); [[9, 9, ROXO], [35, 9, LATAO], [9, 49, "#cabdf9"], [35, 49, "#3c2d7d"], [9, 89, LATAO], [35, 89, ROXO]].forEach(([x, y, cor]) => { c.fillStyle = cor; c.fillRect(x, y, 22, 34); }); };
const painel = (x, atraso, pintar) => movel("divulgacao", atraso, [[x, 62, x + 66, 72, 0, 130, "#17132a"]], (m, k) => k > 0.3 && m.naFrente(x, 72, 130 * k, pintar));

const LOMBADAS = [LATAO, PAPEL, LILAS, LATAO, PAPEL, ROXO, LILAS, PAPEL, LATAO];
const pastas = (c) => [7, 46, 85].forEach((y, n) => {
  c.fillStyle = "#241a55"; c.fillRect(6, y, 90, 30);
  LOMBADAS.forEach((cor, i) => { if ((i + n * 2) % 7 === 5) return; c.fillStyle = cor; c.fillRect(9 + i * 9.4, y + 4, 7.4, 26); });
});
const gavetas = (c) => { c.strokeStyle = "rgb(255 255 255 / 0.35)"; c.lineWidth = 2; for (const y of [6, 42, 78]) c.strokeRect(6, y, 52, 28); c.fillStyle = LATAO; for (const y of [18, 54, 90]) c.fillRect(26, y, 12, 4); };
const contrato = (c) => { c.fillStyle = "#cfc6ee"; c.fillRect(1074, 133, 40, 52); c.fillStyle = "#fff"; c.fillRect(1070, 130, 40, 52); c.fillStyle = "#b7a4f4"; for (const y of [137, 144, 151, 158]) c.fillRect(1075, y, 29, 3); c.fillStyle = "#ec0b5b"; c.fillRect(1075, 171, 20, 3); };
const letreiro = (c) => { c.fillStyle = "#ffe08a"; c.font = `700 29px ${FONTE}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("Sua imobiliária", 136, 20, 250); };
const quadros = (c) => [[0, ROXO, LATAO], [82, LATAO, ROXO], [164, LILAS, ESCURO]].forEach(([x, ceu, chao]) => { c.fillStyle = PAPEL; c.fillRect(x, 0, 66, 46); c.fillStyle = ceu; c.fillRect(x + 5, 5, 56, 36); c.fillStyle = chao; c.beginPath(); c.moveTo(x + 12, 41); c.lineTo(x + 12, 27); c.lineTo(x + 27, 14); c.lineTo(x + 42, 27); c.lineTo(x + 42, 41); c.fill(); });

const pedestal = (x, telhado, atraso) => movel("vitrine", atraso, [[x, 676, x + 58, 730, 0, 44, PAPEL]], (m, k) => m.casa(x + 5, 682, x + 53, 724, 44 * k, k, telhado));
const arvore = (x, y, cor, luz) => movel("atendimento", 0.5, [[x - 5, y - 5, x + 5, y + 5, 0, 66, "#3b2a66"]], (m, k) => m.copa(x, y, 66 * k, 56 * k, cor, luz));

const moveis = [
  vaso("cadastro", 34, 34), movel("cadastro", 0.3, [[318, 22, 420, 52, 0, 122, "#4a35a8"]], (m, k) => m.naFrente(318, 52, 122 * k, pastas)),
  movel("cadastro", 0.4, [...mesa(116, 128, 316, 200, LATAO), ...notebook(160, 150)], (m, k) => m.casa(246, 142, 296, 184, 75 * k, k, ROXO)),

  movel("vitrine", 0.25, [[44, 843, 316, 857, 0, 38, ESCURO]], (m, k) => k > 0.5 && m.naFrente(44, 857, 38 * k, letreiro)),
  movel("vitrine", 0.3, [[62, 535, 292, 536, 24, 70, PAPEL]], (m, k) => k > 0.3 && m.naFrente(62, 536, 70 * k, quadros)),
  pedestal(118, LATAO, 0.35), pedestal(196, ROXO, 0.45), pedestal(274, LILAS, 0.55), vaso("vitrine", 478, 794),

  painel(474, 0.3, telaDePortal), painel(556, 0.42, telaDeStatus), painel(638, 0.54, telaDeGrade),

  movel("atendimento", 0.3, [[866, 540, 1036, 556, 0, 74, "#4a2fb0"], [1020, 556, 1036, 606, 0, 54, "#4a2fb0"], [882, 556, 1020, 604, 0, 36, ROXO], [866, 556, 882, 606, 0, 54, "#4a2fb0"]]),
  vaso("atendimento", 1132, 552), movel("atendimento", 0.42, [...mesa(956, 690, 1130, 756, LATAO), ...notebook(1018, 708)]),
  arvore(1268, 700, "#d9a426", "#ffd35c"), arvore(1272, 846, "#6d3cb4", "#a577e6"),

  movel("flow", 0.3, [[1112, 22, 1176, 58, 0, 112, "#3c2d7d"]], (m, k) => m.naFrente(1112, 58, 112 * k, gavetas)),
  movel("flow", 0.4, mesa(1010, 122, 1164, 192, PAPEL), (m, k) => { m.noChao(75 * k); contrato(m.ctx); m.naTela(); }),
];

const APERTO = 1.36; // o braço estendido de quem dá a mão
const equipe = [
  gente("cadastro", 206, 112, "corretora", ROXO, ESCURO),
  gente("divulgacao", 742, 196, "dona", LATAO, ESCURO, { olha: -1, braco: 1.9, leva: "megafone" }),
  gente("atendimento", 1044, 672, "atendente", PAPEL, ESCURO, { olha: -1 }),
  gente("atendimento", 822, 660, "dona", LILAS, ESCURO, { olha: -1, agora: (e) => ({ braco: APERTO * trecho(e.contato, 0.93, 1) }) }),
  gente("flow", 900, 108, "atendente", PAPEL, ESCURO, { braco: APERTO }),
  gente("flow", 960, 155, "cliente", LATAO, ESCURO, { olha: -1, braco: APERTO }),
];

// ── O que sobra ─────────────────────────────────────────────────────────────

const DEMAIS = "Régua de cobrança,DIMOB,Repasse,Condomínio,Contabilidade,Ponto eletrônico,Almoxarifado,Assembleias,Seguro-incêndio,Boletos,Frota,Telefonia,Ramais,Fax,Conciliação,Multas,Prestação de contas,Reajuste anual,Malote,Protocolo,Cartório,Obras,Estoque,Compras,Fornecedores,Tributos,Holerite,Intranet,Mural,Circulares,Enquetes,Portaria,Garagem,Zeladoria,Arquivo morto,Reprografia,Auditório".split(",");

/** Por onde a borracha passa: em volta da planta que fica, esfregando de um lado para o outro. */
const TRILHA = [[1190, -130], [600, -290], [-160, -250], [-210, 430], [-160, 1100], [600, 1180], [1540, 1120], [1540, 330]];
function naTrilha(t) {
  const { x, y, dx, dy } = aoLongo(TRILHA, t);
  const vai = Math.sin(t * 96) * 150 * Math.sin(Math.PI * limita(t));
  return [x - dy * vai, y + dx * vai];
}
const SOBRAS = (() => {
  const r = sorteador(58);
  const lista = [];
  const dividir = (x0, y0, x1, y1) => {
    const [w, h] = [x1 - x0, y1 - y0];
    if (Math.max(w, h) < 400 || w * h < 90000 + r() * 90000) { lista.push([x0, y0, x1, y1]); return; }
    const corte = 0.34 + r() * 0.32;
    if (w > h) { const m = Math.round(x0 + w * corte); dividir(x0, y0, m, y1); dividir(m, y0, x1, y1); } else { const m = Math.round(y0 + h * corte); dividir(x0, y0, x1, m); dividir(x0, m, x1, y1); }
  };
  dividir(-2000, -1300, 3000, 0); dividir(-2000, 860, 3000, 2200); dividir(-2000, 0, 0, 860); dividir(1200, 0, 3000, 860);
  return lista.map(([x0, y0, x1, y1], n) => {
    const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
    let perto = Infinity; let some = 0;
    for (let t = 0; t <= 1; t += 0.01) { const { x, y } = aoLongo(TRILHA, t); const d = Math.hypot(x - cx, y - cy); if (d < perto) { perto = d; some = t; } }
    const nome = DEMAIS[n % DEMAIS.length];
    return { x0, y0, x1, y1, cx, cy, nome, letra: Math.min(34, ((x1 - x0) * 0.8) / (nome.length * 0.52)), some: some * 0.93, vem: Math.hypot(cx - 600, cy - 430) / 2600, deitada: r() < 0.5 };
  });
})();
const FARELO = (() => { const r = sorteador(9); return Array.from({ length: 110 }, () => { const t = r(); const [x, y] = naTrilha(t); return [x + (r() - 0.5) * 380, y + (r() - 0.5) * 380, 9 + r() * 17, r() * 3, t * 0.93]; }); })();
const VAO = 80; // a porta de um cômodo que sobra

function sobras(e, { ctx, noChao, naTela, riscar, camera }) {
  const { u, s: escala } = camera();
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (const s of SOBRAS) {
    const fica = 1 - trecho(e.apaga, s.some, s.some + 0.05);
    const feito = trecho(e.traco, s.vem * 0.6, s.vem * 0.6 + 0.4);
    if (!fica || !feito) continue;
    noChao();
    ctx.beginPath();
    if (s.deitada) {
      ctx.moveTo(s.x0 + 30, s.y1); ctx.lineTo(s.x0, s.y1); ctx.lineTo(s.x0, s.y0); ctx.lineTo(s.x1, s.y0); ctx.lineTo(s.x1, s.y1); ctx.lineTo(s.x0 + 30 + VAO, s.y1);
      ctx.moveTo(s.x0 + 30, s.y1); ctx.lineTo(s.x0 + 30, s.y1 - VAO); ctx.arc(s.x0 + 30, s.y1, VAO, -Math.PI / 2, 0);
    } else {
      ctx.moveTo(s.x1, s.y0 + 30); ctx.lineTo(s.x1, s.y0); ctx.lineTo(s.x0, s.y0); ctx.lineTo(s.x0, s.y1); ctx.lineTo(s.x1, s.y1); ctx.lineTo(s.x1, s.y0 + 30 + VAO);
      ctx.moveTo(s.x1, s.y0 + 30); ctx.lineTo(s.x1 - VAO, s.y0 + 30); ctx.arc(s.x1, s.y0 + 30, VAO, Math.PI, Math.PI / 2, true);
    }
    if (feito < 1) { const volta = 2.4 * (s.x1 - s.x0 + s.y1 - s.y0) * escala; ctx.setLineDash([volta * feito, volta]); }
    riscar(`rgb(255 255 255 / ${0.66 * fica})`, Math.max(1, 1.5 * u));
    ctx.setLineDash([]);
    noChao();
    ctx.fillStyle = `rgb(255 255 255 / ${0.62 * fica * feito})`;
    ctx.font = `500 ${s.letra}px ${FONTE}`;
    ctx.fillText(s.nome, s.cx, s.cy + 6);
  }
  noChao();
  for (const [x, y, t, giro, em] of FARELO) {
    const a = trecho(e.apaga, em, em + 0.02) * (1 - trecho(e.apaga, em + 0.3, em + 0.5)) * (1 - trecho(e.apaga, 0.94, 1));
    if (!a) continue;
    ctx.fillStyle = `rgb(27 16 64 / ${0.6 * a})`;
    ctx.save(); ctx.translate(x, y); ctx.rotate(giro); ctx.fillRect(-t / 2, -3, t, 6); ctx.restore();
  }
  naTela();
}

function borracha(e, { ctx, noChao, naTela }) {
  const some = 1 - trecho(e.apaga, 0.95, 1);
  const [x, y] = naTrilha(e.apaga);
  noChao();
  ctx.translate(x, y); ctx.rotate(-0.42 + Math.sin(e.apaga * 96) * 0.1); ctx.globalAlpha = some * trecho(e.traco, 0.5, 0.9);
  const barra = (cor, bx, by, w, h, r) => { ctx.fillStyle = cor; ctx.beginPath(); ctx.roundRect(bx, by, w, h, r); ctx.fill(); };
  barra("rgb(20 8 70 / 0.36)", -96, -40, 214, 112, 20);
  barra(PAPEL, -107, -56, 214, 112, 18);
  barra(LATAO, -52, -56, 159, 112, [0, 18, 18, 0]);
  barra("rgb(255 255 255 / 0.4)", -52, -48, 150, 10, 0);
  ctx.globalAlpha = 1;
  naTela();
}

// ── O que muda com a história ───────────────────────────────────────────────

const ENTRADA = [[387, 1100], [387, 457], [750, 457], [750, 580], [762, 613]]; // da rua até quem atende
const VISITA = [[-560, 900], [-300, 760], [-92, 672]]; // o vizinho até a parede
const LEVADA = [[720, 457], [1290, 457]]; // a mudança, pelo corredor e porta afora
const VOOS = [[600, 0], [700, 0.1], [540, 0.2], [660, 0.3], [580, 0.4], [720, 0.5]]; // os anúncios que saem da Divulgação: de onde e quando
const CAIXAS = ["Leads", "Clientes", "Imóveis"];

/** Alguém andando: as pernas contam a distância, e param nas pontas do caminho. */
function andando(caminho, t, { a, c }) {
  const { x, y, andou, falta, dx, dy } = aoLongo(caminho, t);
  return { x, y, passo: andou / 118, anda: Math.min(1, andou / 30, falta / 30), olha: a * dx + c * dy < 0 ? -1 : 1 };
}

function vivos(e, m) {
  const { ctx, X, Y, camera, casa, caixa, face, naFrente, noLado, tracejada } = m;
  const cam = camera();
  const pecas = [];

  // O imóvel, na ponta do latão.
  const imovel = e.imovel * trecho(e.cadastro, 0.6, 0.95);
  if (imovel) { const { x, y } = aoLongo(tronco, e.fio); pecas.push({ x0: x - 24, y0: y - 18, x1: x + 24, y1: y + 18, alto: 34 * imovel, pinta: () => casa(x - 24, y - 18, x + 24, y + 18, 0, imovel * 1.15, LATAO) }); }

  if (e.contato > 0) pecas.push({ ...andando(ENTRADA, e.contato, cam), quem: "corretora", camisa: PAPEL, calca: ROXO, k: trecho(e.contato, 0, 0.04), ...(e.contato >= 0.999 ? { olha: 1 } : {}), braco: APERTO * trecho(e.contato, 0.95, 1) });

  // A porta de saída, em latão.
  const folha = trecho(e.flow, 0.2, 0.6) * 80;
  if (folha) {
    const giro = e.porta * 1.8;
    const [px, py] = [1190 + 108 * Math.sin(giro), 401 + 108 * Math.cos(giro)];
    pecas.push({ x0: Math.min(1186, px), y0: Math.min(400, py), x1: Math.max(1194, px), y1: Math.max(402, py), pinta: () => {
      face(giro < 0.7 ? "#d0a934" : "#a5842a", 1190, 401, folha, px, py, folha, px, py, 0, 1190, 401, 0);
      ctx.strokeStyle = "#ffe59a"; ctx.lineWidth = 5 * cam.s; ctx.beginPath(); ctx.moveTo(X(1190, 401), Y(1190, 401, folha)); ctx.lineTo(X(px, py), Y(px, py, folha)); ctx.stroke();
    } });
  }

  // 1. A mesa de negociação: as moedas ficam todas nela, e a terceira pessoa não existe.
  if (e.moedas) pecas.push({ x0: 1020, y0: 130, x1: 1066, y1: 184, pinta: () => {
    const [rx, ry] = [15 * cam.s, 15 * cam.s * (cam.d / Math.hypot(cam.c, cam.d))];
    for (const [mx, my, n] of [[1050, 143, 13], [1030, 168, 9], [1056, 176, 6]]) for (let i = 0; i < n * e.moedas; i += 1) {
      const [cx, cy] = [X(mx, my), Y(mx, my, 75 + i * 5)];
      ctx.fillStyle = "#8a6a14"; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 7); ctx.fill();
      ctx.fillStyle = i % 2 ? "#e2bd48" : "#f2d06a"; ctx.beginPath(); ctx.ellipse(cx, cy - 3 * cam.v, rx, ry, 0, 0, 7); ctx.fill();
    }
  } });
  if (e.terceiro) pecas.push({ x0: 1120, y0: 236, x1: 1150, y1: 266, pinta: () => {
    const s = cam.s * 0.7;
    ctx.save(); ctx.translate(X(1135, 251), Y(1135, 251)); ctx.scale(s, s); ctx.globalAlpha = e.terceiro;
    ctx.beginPath(); ctx.ellipse(0, -172, 21, 23, 0, 0, 7); ctx.moveTo(-23, -8); ctx.lineTo(-23, -124); ctx.quadraticCurveTo(-23, -149, -2, -149); ctx.lineTo(2, -149); ctx.quadraticCurveTo(23, -149, 23, -124); ctx.lineTo(23, -8); ctx.closePath(); ctx.moveTo(0, -74); ctx.lineTo(0, -8);
    ctx.fillStyle = "rgb(255 255 255 / 0.42)"; ctx.fill(); ctx.setLineDash([11, 8]); ctx.lineWidth = 4.4; ctx.strokeStyle = "#33104a"; ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.roundRect(-58, -244, 116, 36, 18); ctx.fill();
    ctx.fillStyle = "#17132a"; ctx.font = `700 23px ${FONTE}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("Omnimob", 0, -225);
    ctx.restore();
  } });

  // 3. A mudança: quem sai leva as caixas dele, e o caminhão espera na porta.
  if (e.mudanca > 0) {
    const quem = andando(LEVADA, e.mudanca, cam);
    pecas.push({ ...quem, quem: "cliente", camisa: LILAS, calca: ESCURO, leva: "carrinho", braco: 1.2, k: trecho(e.mudanca, 0, 0.05) });
    const x = quem.x + 38;
    pecas.push({ x0: x, y0: 424, x1: x + 88, y1: 490, alto: 126, pinta: () => CAIXAS.forEach((nome, n) => {
      const z = 6 + n * 41;
      caixa(x, 424, x + 88, 490, z, z + 40, n % 2 ? "#ecd28e" : "#dcb95f");
      naFrente(x, 490, z + 40, (c) => { c.fillStyle = "#2a1a04"; c.font = `700 20px ${FONTE}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(nome, 44, 21); });
    }) });
  }
  if (e.caminhao) {
    const x = 1410 + (1 - e.caminhao) * 700;
    pecas.push({ x0: x, y0: 384, x1: x + 270, y1: 530, alto: 150, pinta: () => {
      caixa(x + 10, 392, x + 262, 522, 14, 30, "#17132a");
      caixa(x + 196, 392, x + 262, 522, 30, 118, LATAO);
      caixa(x, 388, x + 190, 526, 30, 158, PAPEL);
      noLado(x, 388, 158, (c) => { c.fillStyle = "#241a55"; c.fillRect(8, 8, 122, 120); });
      naFrente(x, 526, 158, (c) => {
        c.fillStyle = ROXO; c.font = `700 34px ${FONTE}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("Mudança", 95, 62);
        c.fillStyle = "#17132a"; for (const r of [44, 152, 232]) { c.beginPath(); c.arc(r, 136, 21, 0, 7); c.fill(); } c.fillStyle = "#8f86ad"; for (const r of [44, 152, 232]) { c.beginPath(); c.arc(r, 136, 9, 0, 7); c.fill(); }
        c.fillStyle = "#cabdf9"; c.fillRect(212, 48, 40, 30);
      });
    } });
  }

  // 4. O aluguel passa de um para o outro na calçada; dentro, no lugar do cofre, nada.
  if (e.cofre) pecas.push({ x0: 640, y0: 684, x1: 714, y1: 746, pinta: () => {
    const cor = `rgb(74 40 150 / ${e.cofre})`;
    tracejada(640, 684, 714, 746, 0, 92, cor);
    naFrente(640, 746, 92, (c) => { c.strokeStyle = cor; c.lineWidth = 3.4; c.setLineDash([8, 7]); c.beginPath(); c.arc(37, 46, 19, 0, 7); c.stroke(); c.setLineDash([]); });
  } });
  if (e.calcada) {
    pecas.push({ x: 610, y: 966, quem: "corretora", camisa: ROXO, calca: PAPEL, k: e.calcada, braco: e.aluguel < 1 ? 1.3 * trecho(e.aluguel, 0, 0.1) : 0 });
    pecas.push({ x: 946, y: 966, quem: "dona", camisa: LATAO, calca: ESCURO, olha: -1, k: e.calcada, braco: 1.3 * trecho(e.aluguel, 0.3, 0.5) });
  }
  return pecas;
}

function noPapel(e, m) {
  const { ctx, noChao, naTela, riscar, camera } = m;
  if (e.apaga < 1) sobras(e, m);
  const { u } = camera();
  const rua = trecho(e.vitrine, 0.2, 0.8);
  if (rua) {
    noChao(); ctx.beginPath(); ctx.rect(-60, 884, 1320, 124);
    ctx.fillStyle = `rgb(255 255 255 / ${0.1 * rua})`; ctx.fill();
    for (let x = 60; x < 1260; x += 120) { ctx.moveTo(x, 884); ctx.lineTo(x, 1008); }
    riscar(`rgb(255 255 255 / ${0.3 * rua})`, 1.2 * u);
  }
  if (e.papel === "noite") { // a luz de dentro na calçada
    noChao();
    for (const [x0, x1] of [[44, 316], [334, 440], [540, 1180]]) {
      const luz = ctx.createLinearGradient(0, 860, 0, 1060);
      luz.addColorStop(0, "rgb(255 205 120 / 0.42)"); luz.addColorStop(1, "rgb(255 205 120 / 0)");
      ctx.fillStyle = luz; ctx.beginPath(); ctx.moveTo(x0, 860); ctx.lineTo(x1, 860); ctx.lineTo(x1 + 60, 1060); ctx.lineTo(x0 - 10, 1060); ctx.fill();
    }
    naTela();
  }
  if (e.vizinho > 0) { // a imobiliária ao lado, só riscada
    const k = trecho(e.vizinho, 0, 0.25);
    noChao(); ctx.beginPath(); ctx.rect(-760, 20, 700, 840); ctx.moveTo(-430, 20); ctx.lineTo(-430, 330); ctx.lineTo(-760, 330); ctx.moveTo(-430, 330); ctx.lineTo(-250, 330); ctx.moveTo(-160, 330); ctx.lineTo(-60, 330);
    ctx.fillStyle = `rgb(150 118 255 / ${0.12 * k})`; ctx.fill(); riscar(`rgb(255 255 255 / ${0.6 * k})`, 1.6 * u);
    noChao(); ctx.fillStyle = `rgb(255 255 255 / ${0.8 * k})`; ctx.font = `700 40px ${FONTE}`; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.translate(-330, 380); ctx.rotate(Math.PI / 2); ctx.fillText("Outra imobiliária", 0, 0); naTela();
  }
  if (e.calcada) { noChao(); ctx.fillStyle = `rgb(255 255 255 / ${0.86 * e.calcada})`; ctx.font = `700 34px ${FONTE}`; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillText("Inquilino", 560, 1048); ctx.fillText("Proprietário", 880, 1048); naTela(); }
}

function porCima(e, m) {
  const { ctx, X, Y, camera, noLado, pessoa } = m;
  const cam = camera();
  if (e.apaga < 1) borracha(e, m);

  // 2. A parede sem janela responde ao vizinho.
  if (e.vizinho > 0) {
    if (e.resposta) noLado(0, 60, 76, (c) => { c.fillStyle = "#ffe08a"; c.globalAlpha = e.resposta; c.font = `750 84px ${FONTE}`; c.textAlign = "left"; c.textBaseline = "alphabetic"; c.fillText("não existe", 0, 62); c.globalAlpha = 1; });
    pessoa({ ...andando(VISITA, e.vizinho, cam), quem: "cliente", camisa: "#e8e2ff", calca: ESCURO }, trecho(e.vizinho, 0, 0.1));
  }

  // Os anúncios saindo da Divulgação, em aviões de papel.
  if (e.avioes > 0 && e.avioes < 1) for (const [de, em] of VOOS) {
    const t = trecho(e.avioes, em, em + 0.5);
    if (!t || t === 1) continue;
    const onde = (v) => { const [x, y, z] = [de - 60 * v - 340 * v * v, 230 - 780 * v, 90 + 240 * Math.sin(v * 1.9)]; return [X(x, y), Y(x, y, z)]; };
    const [[ax, ay], [bx, by]] = [onde(t), onde(t + 0.02)];
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(Math.atan2(by - ay, bx - ax)); ctx.scale(cam.s * 1.25, cam.s * 1.25); ctx.globalAlpha = Math.min(1, t * 8, (1 - t) * 5);
    ctx.fillStyle = "#cfc3ff"; ctx.beginPath(); ctx.moveTo(44, 0); ctx.lineTo(-32, 6); ctx.lineTo(-22, 26); ctx.fill();
    ctx.fillStyle = PAPEL; ctx.beginPath(); ctx.moveTo(44, 0); ctx.lineTo(-40, -30); ctx.lineTo(-26, 3); ctx.fill();
    ctx.restore();
  }

  if (e.aluguel > 0 && e.aluguel < 1) for (const em of [0, 0.18, 0.36]) {
    const t = trecho(e.aluguel, 0.08 + em, 0.56 + em);
    if (!t || t === 1) continue;
    const x = 646 + 264 * t;
    const [cx, cy, r] = [X(x, 966), Y(x, 966, 128 + 90 * Math.sin(Math.PI * t)), 17 * cam.s];
    ctx.fillStyle = "#8a6a14"; ctx.beginPath(); ctx.arc(cx + 2 * cam.s, cy + 3 * cam.s, r, 0, 7); ctx.fill();
    ctx.fillStyle = "#f2d06a"; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
    ctx.fillStyle = "#6d5110"; ctx.font = `800 ${17 * cam.s}px ${FONTE}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("R$", cx, cy + cam.s);
  }
}

/** A maquete inteira, com a câmera de longe: o estado sem animação. */
export const PRONTA = {
  x: 600, y: 470, zoom: 0.56, giro: -38, tomba: 56, cx: 0.672, cy: 0.575, olhar: 0,
  papel: "roxo", traco: 1, cheia: 1, cotas: 0, fio: 1, veu: 1, margem: 0.5,
  cadastro: 1, vitrine: 1, divulgacao: 1, atendimento: 1, flow: 1,
  apaga: 1, // a borracha nos cômodos que sobram
  imovel: 1, contato: 1, avioes: 1, // o imóvel que corre no latão, quem chega pela porta e os anúncios que saem
  moedas: 0, terceiro: 0, vizinho: 0, resposta: 0, porta: 0, mudanca: 0, caminhao: 0, cofre: 0, calcada: 0, aluguel: 0, // as quatro escolhas
};

export const criarAgencia = maquete({ salas, paredes, vidros, portas, medidas: [[0, 437, 807, 1200], [0, 387, 527, 860]], tronco, ramais, moveis, equipe, noPapel, vivos, porCima });
