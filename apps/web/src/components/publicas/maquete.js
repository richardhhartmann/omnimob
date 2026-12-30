import { redesenharAoVoltar } from "../landing/cidade.js";
import { ELENCO } from "../landing/Pessoas.jsx";

/* ────────────────────────────────────────────────────────────────────────────
   O pintor das maquetes da página Sobre, em canvas 2D. Um modelo (`agencia.js`,
   `escritorio.js`) diz as salas, as paredes, os móveis e as pessoas; aqui se decide a câmera
   e o que cada estado mostra: no papel, uma planta; com as salas de pé, uma maquete.

   Como na cidade (`landing/cidade.js`), `desenhar(estado)` é função do estado, e com a
   página parada o custo é zero. É canvas, e não 3D do CSS, porque a câmera gira e chega
   perto: tudo é refeito em vetor, nítido em qualquer tamanho.

   O mundo é em centímetros: `x` para a direita, `y` para a rua, `z` para cima. A projeção é
   paralela, então o que se pinta no chão ou numa parede é só uma matriz do canvas
   (`noChao`, `naFrente`, `noLado`).
   ──────────────────────────────────────────────────────────────────────────── */

export const LATAO = "#d4af37";
export const PAPEL = "#fffdf6";
export const ROXO = "#5f3bd2";
export const ESCURO = "#2a1f5c";
export const LILAS = "#a99cff";
export const FONTE = '"Schibsted Grotesk", system-ui, sans-serif';
export const ALTO = 80; // as paredes são cortadas a meia altura, para se ver dentro

const PAPEIS = {
  roxo: { fundo: "#5f3bd2", luz: "150 118 255 / 0.5", linha: "255 255 255", traco: "255 255 255", sombra: "35 14 110 / 0.3", parede: ["#fffdf6", "#a894f0", "#ded5ff"] },
  noite: { fundo: "#0b0a16", luz: "108 72 214 / 0.42", linha: "255 255 255", traco: "255 255 255", sombra: "8 4 26 / 0.42", parede: ["#f1ecff", "#5b43ba", "#8069dc"] },
  folha: { fundo: "#f6f5fb", luz: "255 255 255 / 0.9", linha: "95 59 210", traco: "95 59 210", sombra: "50 30 120 / 0.2", parede: ["#fffdf6", "#a894f0", "#ded5ff"] },
};

const rad = (g) => (g * Math.PI) / 180;
export const limita = (v) => Math.min(1, Math.max(0, v));
export const trecho = (v, de, ate) => limita((v - de) / (ate - de));
const brota = (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2; // de 0 a 1, passando um pouco e voltando

const canais = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mescla = (a, b, t) => { const [p, q] = [canais(a), canais(b)]; return `#${p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, "0")).join("")}`; };
const prontos = new Map();
/** As três faces que a câmera vê: em cima, na frente (para a rua) e do lado (para o vizinho). */
const tons = (cor) => prontos.get(cor) ?? prontos.set(cor, [mescla(cor, "#ffffff", 0.16), mescla(cor, "#1b1040", 0.34), mescla(cor, "#1b1040", 0.12)]).get(cor);

// ── Peças de modelo ─────────────────────────────────────────────────────────

/** `caixas`: [x0, y0, x1, y1, z0, z1, cor]. `atraso` é em que ponto da subida da sala ela brota; `extra(m, k)` pinta por cima. */
export const movel = (sala, atraso, caixas, extra) => ({
  sala, atraso, caixas, extra, alto: Math.max(...caixas.map((c) => c[5])),
  x0: Math.min(...caixas.map((c) => c[0])), y0: Math.min(...caixas.map((c) => c[1])), x1: Math.max(...caixas.map((c) => c[2])), y1: Math.max(...caixas.map((c) => c[3])),
});
/** Tampo e dois pés. */
export const mesa = (x0, y0, x1, y1, cor) => [[x1 - 16, y0 + 5, x1 - 6, y1 - 5, 0, 68, ESCURO], [x0 + 6, y0 + 5, x0 + 16, y1 - 5, 0, 68, ESCURO], [x0, y0, x1, y1, 68, 75, cor]];
export const notebook = (x, y) => [[x, y, x + 46, y + 28, 75, 77, PAPEL], [x, y + 28, x + 46, y + 31, 77, 104, "#e8e2ff"]];
export const vaso = (sala, x, y, atraso = 0.5) => movel(sala, atraso, [[x, y, x + 28, y + 28, 0, 26, PAPEL]], (m, k) => m.copa(x + 14, y + 14, 26 * k, 30 * k, "#4c2f9e", "#6d3cb4"));
export const gente = (sala, x, y, quem, camisa, calca, resto) => ({ sala, atraso: 0.55, x, y, quem, camisa, calca, ...resto });

/** Um ponto a `t` (0 a 1) de um caminho: [x, y, quanto andou, quanto falta], em cm. */
export function aoLongo(caminho, t) {
  const partes = caminho.slice(1).map(([x, y], i) => Math.hypot(x - caminho[i][0], y - caminho[i][1]));
  const todo = partes.reduce((a, b) => a + b);
  const andou = limita(t) * todo;
  let falta = andou;
  let i = 0;
  while (i < partes.length - 1 && falta > partes[i]) { falta -= partes[i]; i += 1; }
  const f = falta / partes[i];
  const [[ax, ay], [bx, by]] = [caminho[i], caminho[i + 1]];
  return { x: ax + (bx - ax) * f, y: ay + (by - ay) * f, andou, falta: todo - andou, dx: (bx - ax) / partes[i], dy: (by - ay) / partes[i] };
}

// ── A ordem de pintura ──────────────────────────────────────────────────────

/* Quem está atrás é pintado antes. A câmera só olha de um lado (`giro` entre -90 e 0), então o fundo é sempre x maior e y menor. */
const atras = (a, b) => (a.x0 >= b.x1 || a.y1 <= b.y0) && !(b.x0 >= a.x1 || b.y1 <= a.y0);
function emOrdem(pecas) {
  const vistas = new Set();
  const fila = [];
  const por = (peca) => {
    if (vistas.has(peca)) return;
    vistas.add(peca);
    for (const outra of pecas) if (outra !== peca && atras(outra, peca)) por(outra);
    fila.push(peca);
  };
  pecas.forEach(por);
  return fila;
}

/* ── O pintor ────────────────────────────────────────────────────────────────
   estado: {
     x, y      cm         para onde a câmera olha, e `cx`, `cy` em que ponto da tela isso fica (0 a 1)
     zoom, giro, tomba    a câmera: px por cm, graus em volta (-90 a 0) e de pé (90 é vista de cima)
     olhar     graus      o quanto a maquete vira com o ponteiro
     papel     roxo, noite ou folha
     traco     0 … 1      a planta sendo riscada
     cheia     0 … 1      as paredes ganhando corpo, ainda no papel
     cotas     0 … 1      as medidas em volta
     <sala>    0 … 1      cada sala subindo do papel
     fio       0 … 1      o latão correndo pelo corredor
     veu       0 … 1      quanto o papel cobre o desenho atrás do texto, e `margem`, até onde da tela ele vai
   }
   O modelo pode ter ainda `noPapel(e, m)`, pintado antes da planta, `vivos(e, m)`, que devolve peças de pé que
   mudam com o estado, e `porCima(e, m)`. */
export const maquete = (modelo) => (canvas) => {
  const ctx = canvas.getContext("2d", { alpha: false });
  const riscos = new Map();
  const risco = (d) => riscos.get(d) ?? riscos.set(d, new Path2D(d)).get(d);
  let W = 0;
  let H = 0;
  let D = 1;
  let p; // a câmera deste quadro

  const X = (x, y) => p.a * x + p.c * y + p.ox;
  const Y = (x, y, z = 0) => p.b * x + p.d * y + p.oy - p.v * z;
  const naTela = () => ctx.setTransform(D, 0, 0, D, 0, 0);
  const noChao = (z = 0) => ctx.setTransform(D * p.a, D * p.b, D * p.c, D * p.d, D * p.ox, D * (p.oy - p.v * z));
  const naParede = (i, j) => (x, y, z, pintar) => { ctx.setTransform(D * p[i], D * p[j], 0, D * p.v, D * X(x, y), D * Y(x, y, z)); pintar(ctx); naTela(); };
  /** O traço sai na espessura da tela, não na do mundo. */
  const riscar = (cor, largura) => { naTela(); ctx.strokeStyle = cor; ctx.lineWidth = largura; ctx.stroke(); };

  function face(cor, ...v) {
    ctx.beginPath();
    for (let i = 0; i < v.length; i += 3) ctx.lineTo(X(v[i], v[i + 1]), Y(v[i], v[i + 1], v[i + 2]));
    ctx.closePath();
    ctx.fillStyle = cor;
    ctx.strokeStyle = cor; // fecha o fio claro que o serrilhado deixa entre duas faces
    ctx.lineWidth = 0.7;
    ctx.fill();
    ctx.stroke();
  }
  function caixa(x0, y0, x1, y1, z0, z1, cor) {
    const [topo, frente, lado] = Array.isArray(cor) ? cor : tons(cor);
    if (p.v > 0.001) {
      face(frente, x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0);
      face(lado, x0, y0, z1, x0, y1, z1, x0, y1, z0, x0, y0, z0);
    }
    face(topo, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1);
  }
  /** Uma casinha de duas águas, com `k` de 0 a 1 da altura dela. */
  function casa(x0, y0, x1, y1, z, k, cor) {
    const [claro, , medio] = tons(cor);
    const [, frente, lado] = tons(PAPEL);
    const meio = (y0 + y1) / 2;
    const [beiral, cume] = [z + (y1 - y0) * 0.62 * k, z + (y1 - y0) * 1.2 * k];
    face(claro, x0, y0, beiral, x1, y0, beiral, x1, meio, cume, x0, meio, cume);
    face(frente, x0, y1, beiral, x1, y1, beiral, x1, y1, z, x0, y1, z);
    face(lado, x0, y0, beiral, x0, meio, cume, x0, y1, beiral, x0, y1, z, x0, y0, z);
    face(medio, x0 - 3, y1 + 3, beiral - 3, x1 + 2, y1 + 3, beiral - 3, x1 + 2, meio, cume, x0 - 3, meio, cume);
    const l = x1 - x0;
    m.naFrente(x0, y1, beiral, (c) => { const a = beiral - z; c.fillStyle = "#17132a"; c.fillRect(l * 0.41, a * 0.34, l * 0.18, a * 0.66); c.fillStyle = "#ffc95c"; c.fillRect(l * 0.13, a * 0.36, l * 0.16, a * 0.3); c.fillRect(l * 0.71, a * 0.36, l * 0.16, a * 0.3); });
  }
  function copa(x, y, z, r, cor, luz) {
    const [cx, cy, s] = [X(x, y), Y(x, y, z), p.s * 0.8 * r];
    for (const [tinta, folhas] of [[cor, [[0, -0.7, 0.9], [-0.8, -0.3, 0.6], [0.8, -0.35, 0.6], [0.1, -1.5, 0.66]]], [luz, [[-0.25, -1, 0.5], [0.45, -0.75, 0.36], [-0.75, -0.45, 0.3], [0, -1.65, 0.36]]]]) {
      ctx.fillStyle = tinta;
      ctx.beginPath();
      for (const [dx, dy, dr] of folhas) { ctx.moveTo(cx + (dx + dr) * s, cy + dy * s); ctx.arc(cx + dx * s, cy + dy * s, dr * s, 0, 7); }
      ctx.fill();
    }
  }
  /** O que ficou fora do projeto: só o contorno, tracejado. */
  function tracejada(x0, y0, x1, y1, z0, z1, cor) {
    ctx.beginPath();
    for (const v of [[x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, x0, y0, z1, x0, y0, z0, x0, y1, z0, x1, y1, z0, x1, y1, z1], [x0, y1, z1, x0, y1, z0]]) for (let i = 0; i < v.length; i += 3) ctx[i ? "lineTo" : "moveTo"](X(v[i], v[i + 1]), Y(v[i], v[i + 1], v[i + 2]));
    ctx.setLineDash([9 * p.u, 7 * p.u]);
    riscar(cor, 2.6 * p.u);
    ctx.setLineDash([]);
  }

  /* Gente é recorte de papel em pé, como nas maquetes de verdade: não se achata com a câmera.
     `passo` conta voltas das pernas, `anda` é quanto elas abrem e `braco`, o ângulo do braço da frente. */
  function pessoa({ x, y, quem, camisa, calca, olha = 1, passo = 0, anda = 0, braco = 0, leva }, k) {
    const e = ELENCO[quem];
    const s = p.s * 0.7 * k;
    const volta = passo * 2 * Math.PI;
    ctx.setTransform(D * s, 0, 0, D * s, D * X(x, y), D * Y(x, y));
    ctx.fillStyle = "rgb(20 8 60 / 0.26)";
    ctx.beginPath(); ctx.ellipse(4, 0, 27, 9, 0, 0, 7); ctx.fill();
    ctx.scale(olha, 1);
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    const traco = (cor, w, ...v) => { ctx.strokeStyle = cor; ctx.lineWidth = w; ctx.beginPath(); for (let i = 0; i < v.length; i += 2) ctx.lineTo(v[i], v[i + 1]); ctx.stroke(); };
    const membro = (mx, my, ang, dobra, l1, l2) => { const [jx, jy] = [mx + Math.sin(ang) * l1, my + Math.cos(ang) * l1]; return [jx, jy, jx + Math.sin(ang + dobra) * l2, jy + Math.cos(ang + dobra) * l2]; };
    const perna = (lado, fase, cor) => {
      const pe = membro(lado, -80, Math.sin(volta + fase) * 0.46 * anda, -Math.max(0, Math.cos(volta + fase)) * 0.8 * anda, 38, 36);
      traco(cor, 17, lado, -80, ...pe);
      ctx.fillStyle = "#14102a"; ctx.beginPath(); ctx.ellipse(pe[2] + 4, pe[3] + 2, 12, 6, 0, 0, 7); ctx.fill();
    };
    const mao = (lado, ang, dobra, cor) => {
      const [jx, jy, mx, my] = membro(lado, -136, ang, dobra, 28, 26);
      traco(e.pele, 11, jx, jy, mx, my); traco(cor, 14, lado, -136, jx, jy);
      return [mx, my];
    };
    ctx.translate(0, -Math.abs(Math.sin(volta)) * 3 * anda);
    mao(-14, leva === "carrinho" ? 1.2 : -Math.sin(volta) * 0.5 * anda - 0.1, 0.25 * anda, mescla(camisa, "#1b1040", 0.24));
    perna(-6, Math.PI, mescla(calca, "#000000", 0.22)); perna(7, 0, calca);
    ctx.fillStyle = camisa; ctx.fill(risco("M-23-74v-52q0-25 21-25h6q21 0 21 25v52z"));
    ctx.save();
    ctx.translate(1, -170); ctx.scale(1.72 * e.lado, 1.72);
    const mechas = (lista = []) => lista.forEach(([cor, d, w]) => { if (w) { ctx.strokeStyle = cor; ctx.lineWidth = w; ctx.stroke(risco(d)); } else { ctx.fillStyle = cor; ctx.fill(risco(d)); } });
    mechas(e.atras);
    ctx.scale(e.lado, 1);
    ctx.fillStyle = mescla(e.pele, "#000000", 0.14); ctx.fillRect(-4, 8, 8, 12);
    ctx.fillStyle = e.pele; ctx.beginPath(); ctx.ellipse(0, 0, 11.6, 12.8, 0, 0, 7); ctx.arc(-9.5, 1.6, 2.7, 0, 7); ctx.fill();
    ctx.fillStyle = "#14102a"; ctx.beginPath(); ctx.arc(1.6, -0.6, 1.35, 0, 7); ctx.arc(8, -0.6, 1.35, 0, 7); ctx.fill();
    ctx.strokeStyle = "#14102a"; ctx.lineWidth = 1.5; ctx.stroke(risco("M1.8 5.4q3 3 6 0"));
    ctx.scale(e.lado, 1);
    mechas(e.cabelo);
    ctx.restore();
    const [mx, my] = mao(13, Math.sin(volta) * 0.5 * anda * (leva ? 0 : 1) + braco, braco ? 0 : 0.3 * anda, camisa);
    if (leva === "megafone") {
      ctx.fillStyle = PAPEL; ctx.beginPath(); ctx.moveTo(mx - 4, my - 8); ctx.lineTo(mx + 8, my - 11); ctx.lineTo(mx + 8, my + 11); ctx.lineTo(mx - 4, my + 8); ctx.fill();
      ctx.fillStyle = "#ffe7ad"; ctx.beginPath(); ctx.moveTo(mx + 8, my - 9); ctx.lineTo(mx + 50, my - 30); ctx.lineTo(mx + 50, my + 24); ctx.lineTo(mx + 8, my + 9); ctx.fill();
      ctx.fillStyle = ESCURO; ctx.beginPath(); ctx.ellipse(mx + 50, my - 3, 7, 27, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = PAPEL; ctx.lineWidth = 5;
      for (const r of [34, 56, 78]) { ctx.beginPath(); ctx.arc(mx + 44, my - 3, r, -0.55, 0.55); ctx.stroke(); }
    }
    naTela();
  }

  const m = { ctx, X, Y, naTela, noChao, riscar, naFrente: naParede("a", "b"), noLado: naParede("c", "d"), caixa, casa, copa, face, tracejada, pessoa, camera: () => p };

  // ── O papel, com o quadriculado só onde a tela alcança ──
  function papel(cor) {
    ctx.fillStyle = cor.fundo;
    ctx.fillRect(0, 0, W, H);
    const [cx, cy] = [W * p.cx, H * 0.52];
    const luz = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.62);
    luz.addColorStop(0, `rgb(${cor.luz})`);
    luz.addColorStop(1, `rgb(${cor.luz.split("/")[0]}/ 0)`);
    ctx.fillStyle = luz;
    ctx.fillRect(0, 0, W, H);

    const det = p.a * p.d - p.b * p.c;
    const cantos = [[0, 0], [W, 0], [W, H], [0, H]].map(([x, y]) => [(p.d * (x - p.ox) - p.c * (y - p.oy)) / det, (p.a * (y - p.oy) - p.b * (x - p.ox)) / det]);
    const [xs, ys] = [cantos.map((c) => c[0]), cantos.map((c) => c[1])];
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    for (const [passo, alfa] of [[100, 0.09], [500, 0.13]]) {
      noChao();
      ctx.beginPath();
      for (let x = Math.ceil(x0 / passo) * passo; x < x1; x += passo) { ctx.moveTo(x, y0); ctx.lineTo(x, y1); }
      for (let y = Math.ceil(y0 / passo) * passo; y < y1; y += passo) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
      riscar(`rgb(${cor.linha} / ${alfa})`, 1);
    }
  }

  // ── A planta: pisos, nomes, o latão e, enquanto a sala não sobe, as paredes no papel ──
  function piso([x0, y0, x1, y1], cor, k, tabuas) {
    if (!k) return;
    noChao();
    ctx.globalAlpha = limita(k * 2.4);
    const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
    const luz = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(x1 - x0, y1 - y0) * 0.78);
    luz.addColorStop(0, mescla(cor, "#ffffff", 0.36)); luz.addColorStop(0.5, cor); luz.addColorStop(1, mescla(cor, "#5f3bd2", 0.24));
    ctx.fillStyle = luz;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    if (tabuas) { ctx.fillStyle = "rgb(60 30 90 / 0.09)"; for (let y = y0 + 30; y < y1; y += 30) ctx.fillRect(x0, y, x1 - x0, 1.6); }
    ctx.globalAlpha = 1;
    naTela();
  }
  function planta(e, cor) {
    const salas = Object.entries(modelo.salas);
    const caneta = Math.max(1.2, 2 * p.u);
    const feito = trecho(e.traco, 0, 0.55);
    for (const [id, s] of salas) for (const chao of s.chaos ?? [s.chao]) piso(chao, chao === s.chao ? s.piso : s.outro, e[id], s.tabuas && chao === s.chao);

    noChao();
    for (const [id, s] of salas) {
      if (!s.nome) continue;
      ctx.textBaseline = "alphabetic";
      if (e[id] > 0.2 || e.cheia) {
        ctx.textAlign = "left"; ctx.font = `700 46px ${FONTE}`;
        ctx.fillStyle = e[id] > 0.2 ? `rgb(35 20 90 / ${0.86 * trecho(e[id], 0.2, 0.5)})` : `rgb(${cor.traco} / ${feito * e.cheia * (1 - trecho(e[id], 0, 0.2))})`;
        ctx.fillText(s.nome, ...s.letra);
      }
      if (e.cheia < 1) { // antes de ser escolhida, é uma sala como as outras
        ctx.textAlign = "center"; ctx.font = `500 34px ${FONTE}`; ctx.fillStyle = `rgb(${cor.traco} / ${0.6 * feito * (1 - e.cheia)})`;
        ctx.fillText(s.nome, (s.chao[0] + s.chao[2]) / 2, (s.chao[1] + s.chao[3]) / 2 + 10);
      }
    }

    if (e.fio) {
      ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = LATAO; ctx.fillStyle = LATAO; ctx.lineWidth = 8;
      const correr = (v, t) => {
        if (!t) return;
        const total = v.slice(1).reduce((soma, [x, y], i) => soma + Math.hypot(x - v[i][0], y - v[i][1]), 0);
        ctx.beginPath(); v.forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.setLineDash([total * t, total * 2]); ctx.stroke(); ctx.setLineDash([]);
      };
      const no = ([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); ctx.fill(); };
      correr(modelo.tronco, e.fio); no(modelo.tronco[0]);
      for (const [id, v] of Object.entries(modelo.ramais)) { const t = trecho(e[id], 0.15, 0.6); correr(v, t); if (t === 1) no(v[1]); }
    }
    naTela();

    for (const [x0, y0, x1, y1, sala] of modelo.paredes) {
      const some = 1 - trecho(e[sala], 0, 0.14);
      if (!some) continue;
      noChao(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0);
      ctx.fillStyle = `rgb(${cor.traco} / ${0.96 * e.cheia * some})`; ctx.fill();
      riscar(`rgb(${cor.traco} / ${0.8 * feito * some})`, caneta * 0.7);
    }
    for (const [x, y, r, de, ate, sala] of modelo.portas ?? []) {
      const some = (1 - trecho(e[sala], 0, 0.3)) * feito;
      if (!some) continue;
      noChao(); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + r * Math.cos(rad(de)), y + r * Math.sin(rad(de))); ctx.arc(x, y, r, rad(de), rad(ate));
      riscar(`rgb(${cor.traco} / ${0.75 * some})`, caneta * 0.7);
    }
    noChao(); ctx.beginPath();
    for (const f of modelo.moveis) if (e[f.sala] <= f.atraso) ctx.rect(f.x0, f.y0, f.x1 - f.x0, f.y1 - f.y0); // a pegada de cada móvel
    riscar(`rgb(${cor.traco} / ${0.6 * feito * e.cheia})`, caneta * 0.6);

    if (!e.cotas) return;
    const [ex, ey] = modelo.medidas;
    const recuo = -70;
    noChao(); ctx.beginPath();
    ctx.moveTo(ex[0], recuo); ctx.lineTo(ex.at(-1), recuo); for (const x of ex) { ctx.moveTo(x - 10, recuo + 10); ctx.lineTo(x + 10, recuo - 10); }
    ctx.moveTo(recuo, ey[0]); ctx.lineTo(recuo, ey.at(-1)); for (const y of ey) { ctx.moveTo(recuo - 10, y + 10); ctx.lineTo(recuo + 10, y - 10); }
    riscar(`rgb(255 214 110 / ${e.cotas})`, caneta * 0.7);
    noChao(); ctx.fillStyle = `rgb(255 224 140 / ${e.cotas})`; ctx.font = `600 32px ${FONTE}`; ctx.textAlign = "center";
    const metros = (a, b) => ((b - a) / 100).toFixed(2).replace(".", ",");
    ex.slice(1).forEach((b, i) => ctx.fillText(metros(ex[i], b), (ex[i] + b) / 2, recuo - 16));
    ey.slice(1).forEach((b, i) => { ctx.save(); ctx.translate(recuo - 16, (ey[i] + b) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(metros(ey[i], b), 0, 0); ctx.restore(); });
    naTela();
  }

  // ── O que sobe do papel ──
  function volumes(e, cor) {
    const pecas = [];
    for (const [x0, y0, x1, y1, sala, alto = ALTO] of modelo.paredes) {
      const k = trecho(e[sala], 0, 0.55);
      if (k) pecas.push({ x0, y0, x1, y1, alto: alto * brota(k), pinta: (q) => caixa(x0, y0, x1, y1, 0, q.alto, cor.parede) });
    }
    for (const [x0, y0, x1, y1, z0, z1, sala] of modelo.vidros ?? []) {
      const k = trecho(e[sala], 0.2, 0.7);
      if (k) pecas.push({ x0, y0, x1, y1, pinta: () => { const h = z0 + (z1 - z0) * k; face(`rgb(225 216 255 / ${0.26 * k})`, x0, y1, h, x1, y1, h, x1, y1, z0, x0, y1, z0); riscar(`rgb(255 255 255 / ${0.85 * k})`, 1.4 * p.u); } });
    }
    for (const f of modelo.moveis) {
      const k = trecho(e[f.sala], f.atraso, f.atraso + 0.42);
      if (k) pecas.push({ ...f, alto: f.alto * k, pinta: () => { const b = brota(k); for (const [x0, y0, x1, y1, z0, z1, tinta] of f.caixas) caixa(x0, y0, x1, y1, z0 * b, z1 * b, tinta); f.extra?.(m, b); } });
    }
    const emPe = (g, k) => ({ x0: g.x - 14, y0: g.y - 14, x1: g.x + 14, y1: g.y + 14, pinta: () => pessoa(g, k) });
    for (const g of modelo.equipe) {
      const k = trecho(e[g.sala], g.atraso, g.atraso + 0.4);
      if (k) pecas.push(emPe({ ...g, ...g.agora?.(e) }, brota(k)));
    }
    for (const viva of modelo.vivos?.(e, m) ?? []) pecas.push(viva.quem ? emPe(viva, viva.k) : viva);

    // Uma sombra só, para as que se cruzam não escurecerem duas vezes.
    noChao();
    ctx.beginPath();
    for (const { x0, y0, x1, y1, alto } of pecas) {
      if (!alto) continue;
      const [sx, sy] = [alto * 0.46, alto * 0.3];
      ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1 + sx, y0 + sy); ctx.lineTo(x1 + sx, y1 + sy); ctx.lineTo(x0 + sx, y1 + sy); ctx.lineTo(x0, y1); ctx.closePath();
    }
    naTela();
    ctx.fillStyle = `rgb(${cor.sombra})`;
    ctx.fill();
    for (const peca of emOrdem(pecas)) peca.pinta(peca);
  }

  return redesenharAoVoltar(canvas, {
    medir(densidade) {
      D = Math.min(window.devicePixelRatio || 1, densidade);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = Math.round(W * D);
      canvas.height = Math.round(H * D);
      return { largura: W, altura: H };
    },
    desenhar(e) {
      if (!W || !H) return;
      const cor = PAPEIS[e.papel];
      const celular = !modelo.regua && W < 900; // lá o texto fica embaixo da maquete, e não ao lado
      const cx = celular ? 0.5 : e.cx;
      const u = modelo.regua?.(W, H) ?? (celular ? Math.min(W / 880, H / 560) : Math.min(W / 1440, H / 800));
      const s = e.zoom * u;
      const [g, t] = [rad(e.giro + e.olhar), rad(e.tomba)];
      const [a, b, c, d] = [Math.cos(g) * s, Math.sin(g) * Math.sin(t) * s, -Math.sin(g) * s, Math.cos(g) * Math.sin(t) * s];
      p = { u, s, a, b, c, d, v: Math.cos(t) * s, cx, ox: cx * W - a * e.x - c * e.y, oy: e.cy * H - b * e.x - d * e.y };
      naTela();
      papel(cor);
      modelo.noPapel?.(e, m);
      planta(e, cor);
      volumes(e, cor);
      modelo.porCima?.(e, m);
      if (e.veu && !celular) {
        const [r, v, z] = canais(cor.fundo);
        const veu = ctx.createLinearGradient(0, 0, W * e.margem, 0);
        [[0, 0.96], [0.7, 0.86], [1, 0]].forEach(([onde, alfa]) => veu.addColorStop(onde, `rgb(${r} ${v} ${z} / ${alfa * e.veu})`));
        ctx.fillStyle = veu;
        ctx.fillRect(0, 0, W * e.margem, H);
      }
    },
  });
};
