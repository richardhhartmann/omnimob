/* ────────────────────────────────────────────────────────────────────────────
   A cidade da landing: céu, sol, horizonte e a fachada do prédio, em canvas 2D.

   Não tem relógio nem laço próprio: `desenhar(estado)` é função do estado, e quem
   muda o estado é a rolagem (ver `rolagem.js`). Parada a página, custo zero.

   Vetorial de propósito. A câmera mergulha da rua até dentro de UMA janela
   (~20×), e uma imagem desse tamanho borraria ou pesaria megas.

   O mundo tem a origem no CENTRO DA JANELA 142 — é nela que a câmera mergulha e
   dela que se afasta no fim. Uma unidade = 1px com a tela em 900 de altura.
   ──────────────────────────────────────────────────────────────────────────── */

const mistura = (a, b, t) => a + (b - a) * t;
const limita = (v) => Math.min(1, Math.max(0, v));
const suave = (v) => { const t = limita(v); return t * t * (3 - 2 * t); };
const mescla = (a, b, t) => a.map((v, i) => Math.round(mistura(v, b[i], t)));
const tinta = (c, alfa = 1) => `rgb(${c.join(" ")} / ${alfa})`;

// ── Fachada ─────────────────────────────────────────────────────────────────

const ANDARES = 19;
const ANDAR_DO_142 = 14;
const PE = 66; // piso a piso
const LAJE = 9;
/** A janela é 4:3 como a foto: a foto só precisa de escala para virar janela. */
export const JANELA = { w: 64, h: 48 };
const PILAR = 9;
const LATERAL = 16;
const MIOLO = 40; // a coluna da escada, em cobogó

// Borda esquerda de cada janela do andar (141 a 144), já na origem do 142.
const DE_142 = LATERAL + JANELA.w + PILAR + JANELA.w / 2;
const COLUNAS = [
  LATERAL,
  LATERAL + JANELA.w + PILAR,
  LATERAL + 2 * JANELA.w + 3 * PILAR + MIOLO,
  LATERAL + 3 * JANELA.w + 4 * PILAR + MIOLO,
].map((x) => x - DE_142);
const ESQUERDA = -DE_142;
const LARGURA = 2 * LATERAL + 4 * JANELA.w + 4 * PILAR + MIOLO;
const COBOGO = LATERAL + 2 * JANELA.w + 2 * PILAR - DE_142;
const topoDoAndar = (f) => (ANDAR_DO_142 - f) * PE - JANELA.h / 2 - LAJE;
export const TOPO = topoDoAndar(ANDARES);
const BASE = topoDoAndar(0);
export const CHAO = BASE + 54;
/** A rua, no pé da tela. */
export const RUA = 58;

// Sorteio com semente: a cidade é a mesma em toda visita.
export function sorteador(semente) {
  let a = semente;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* A espada-de-são-jorge do parapeito: onde a folha nasce, para onde aponta e a altura. O vaso é mais largo
   que ela de propósito: com folhas redondas em leque, a silhueta virava uma mão no vidro. */
const FOLHAS = [[-2.6, -4.6, 8.5], [-1.5, -2.2, 14], [-0.4, -0.9, 10.5], [0.5, 1.4, 17], [1.6, 3.2, 12], [2.6, 5.2, 7.5]];
const LUZES = ["#ffd38a", "#ffc871", "#f9b75c", "#ffdfae", "#ffcf86", "#f6c27c"];

const JANELAS = (() => {
  const r = sorteador(142);
  const lista = [];
  for (let f = 1; f <= ANDARES; f += 1) {
    COLUNAS.forEach((x, c) => {
      lista.push({
        do142: f === ANDAR_DO_142 && c === 1,
        x,
        y: topoDoAndar(f) + LAJE,
        // Quando `acesas` passa deste valor, a luz acende.
        liga: r(),
        luz: LUZES[Math.floor(r() * LUZES.length)],
        cortinaE: r() < 0.6 ? 0.1 + r() * 0.26 : 0,
        cortinaD: r() < 0.55 ? 0.1 + r() * 0.24 : 0,
        dentro: Math.floor(r() * 5),
        lado: r(),
        planta: r() < 0.3 ? 0.12 + r() * 0.62 : 0,
      });
    });
  }
  return lista;
})();

// ── Horizonte ───────────────────────────────────────────────────────────────

/* Três planos de prédios em silhueta. Alturas em fração da tela, larguras em
   unidades; cada plano é largo o bastante para o deslize lateral da história.
   `vale` rebaixa os prédios à esquerda, para o texto ter céu limpo atrás. */
function plano(semente, { largura, minimo, maximo, vao, vale }) {
  const r = sorteador(semente);
  const torres = [];
  let x = -200;
  while (x < 3600) {
    const w = largura * (0.55 + r() * 0.95);
    torres.push({
      x,
      w,
      h: (minimo + (maximo - minimo) * r() ** 1.5) * mistura(vale, 1, suave((x - 470) / 260)),
      recuo: r() < 0.32 ? 0.16 + r() * 0.2 : 0,
      antena: r() < 0.14 ? 0.03 + r() * 0.05 : 0,
      semente: Math.floor(r() * 1e6),
    });
    x += w + vao * r();
  }
  return torres;
}
const PLANOS = [
  { torres: plano(7, { largura: 74, minimo: 0.12, maximo: 0.3, vao: 10, vale: 0.62 }), deslize: 60, nevoa: 0.6 },
  { torres: plano(23, { largura: 92, minimo: 0.08, maximo: 0.23, vao: 26, vale: 0.62 }), deslize: 130, nevoa: 0.42 },
  { torres: plano(51, { largura: 118, minimo: 0.05, maximo: 0.15, vao: 14, vale: 0.8 }), deslize: 240, nevoa: 0.2 },
];

/* A rua: postes e ipês, os amarelos e os roxos de São Paulo, com uma ou outra copa escura. */
const COPAS = [[238, 188, 44], [150, 84, 214], [238, 188, 44], [58, 44, 112]];
const ARVORES = (() => {
  const r = sorteador(33);
  const lista = [];
  for (let x = -120; x < 3800; x += 58 + r() * 150) {
    lista.push({ x, cor: COPAS[Math.floor(r() * COPAS.length)], alto: 17 + r() * 13, copa: Array.from({ length: 9 }, () => [r() - 0.5, r(), 7.5 + r() * 6.5]) });
  }
  return lista;
})();

const ESTRELAS = (() => {
  const r = sorteador(5);
  return Array.from({ length: 130 }, () => ({ x: r(), y: r() ** 1.35 * 0.66, lado: 0.8 + r() ** 3 * 1.5, brilho: 0.25 + r() * 0.75 }));
})();

// ── As horas do dia ─────────────────────────────────────────────────────────

/* Cada hora: o céu de cima para baixo (4 paradas), os três planos do horizonte
   (longe → perto), a luz do sol e a fachada (parede, laje, vidro). Entre duas
   horas, mistura. São as cores da marca: preto no alto, roxo no meio e latão no horizonte. */
const HORAS = [
  [5.3, ["#0a0912", "#181236", "#4a34a2", "#eda968"], ["#3a2b86", "#271d5e", "#150f30"], "#ffb878", ["#241b4a", "#3b2f70", "#120d2a"]],
  [6.4, ["#2a2066", "#6a54ca", "#b69ce8", "#fdca8a"], ["#8b78d2", "#6352ae", "#40337a"], "#ffd49a", ["#544686", "#7f70b4", "#33285f"]],
  [7.8, ["#9d8ff2", "#bfb3f8", "#e4dbfc", "#fde5b6"], ["#bcb0e4", "#9d8ed4", "#7f6fbe"], "#fff0cf", ["#aaa0ce", "#cfc8e6", "#6c5f9e"]],
  [15, ["#8f80ee", "#b3a5f6", "#e2d3fa", "#ffdba8"], ["#b7a8e2", "#9585d0", "#7767ba"], "#fff0cf", ["#a59aca", "#cbc3e4", "#675a9a"]],
  [18.9, ["#0b0a16", "#1f164a", "#5b39a2", "#e38d62"], ["#3e2b82", "#2a1e5e", "#170f36"], "#f29c62", ["#2a2052", "#42357a", "#160f32"]],
  [20, ["#08070d", "#120d28", "#251b56", "#4f3da6"], ["#2d2268", "#1e174b", "#110c2a"], "#8f7ff0", ["#1f1842", "#352a66", "#0f0b24"]],
];

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const TABELA = HORAS.map(([h, ceu, longe, sol, fachada]) => ({
  h, ceu: ceu.map(rgb), longe: longe.map(rgb), sol: rgb(sol), fachada: fachada.map(rgb),
}));
TABELA.push(...TABELA.slice(0, 4).map((k) => ({ ...k, h: k.h + 24 }))); // o dia seguinte: a noite passa de 20 a 29,3
/** Quanto da noite já foi, das 20h em diante: de madrugada as estrelas e as janelas são menos. */
const daNoite = (hora) => limita((hora - 20) / 8.6);

function luzDaHora(hora) {
  let i = TABELA.findIndex((k) => k.h >= hora);
  if (i < 0) i = TABELA.length - 1;
  const b = TABELA[i];
  const a = TABELA[Math.max(0, i - 1)];
  const t = a === b ? 0 : (hora - a.h) / (b.h - a.h);
  const cada = (grupo) => a[grupo].map((c, k) => mescla(c, b[grupo][k], t));
  return { ceu: cada("ceu"), longe: cada("longe"), sol: mescla(a.sol, b.sol, t), fachada: cada("fachada") };
}

// ── Câmera ──────────────────────────────────────────────────────────────────

/* `mergulho` 0 = a fachada como na abertura; 1 = a janela 142 cobrindo a tela.
   `afasta` 0..1 leva da fachada ao prédio inteiro, no fim da história, e `sobe`
   1..0 traz o prédio de baixo da tela. O zoom anda em escala exponencial: linear,
   ele dispararia no começo e se arrastaria no fim. */
export function camera({ largura: W, altura: H, mergulho = 0, afasta = 0, sobe = 0 }) {
  const u = H / 900;
  const celular = W < 900; // o texto fica em cima, e o 142 embaixo dele, no meio
  const perto = Math.max(W / JANELA.w, H / JANELA.h) * 1.01;
  const inteiro = Math.min(u * 0.6, (H - RUA - 76) / (CHAO - TOPO + 113));
  const longe = mistura(celular ? Math.min(W / 290, H / 620) : u * 1.16, inteiro, suave(afasta));
  const z = longe * (perto / longe) ** mergulho;
  // O foco chega ao meio da tela antes de o zoom acabar, senão a janela sairia de quadro.
  const f = suave(mergulho * 1.35);
  return {
    z,
    x: mistura(celular ? W / 2 - (ESQUERDA + LARGURA / 2) * inteiro * suave(afasta) : W * 0.715, W / 2, f),
    y: mistura(mistura(H * (celular ? 0.7 : 0.47), H - RUA - CHAO * inteiro, suave(afasta)), H / 2, f) + H * 1.25 * sobe,
  };
}

/** Com a memória de vídeo no fim, o navegador joga o desenho fora e avisa quando o devolve: em branco, e sem as medidas. */
export function redesenharAoVoltar(canvas, peca) {
  const { medir, desenhar } = peca;
  let densidade;
  let ultima;
  peca.medir = (d) => medir(densidade = d);
  peca.desenhar = (cena) => desenhar(ultima = cena);
  canvas.addEventListener("contextrestored", () => { if (!ultima) return; medir(densidade); desenhar(ultima); });
  return peca;
}

// ── Desenho ─────────────────────────────────────────────────────────────────

function desenharCeu(ctx, W, H, hora, luz) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.94);
  [0, 0.36, 0.7, 1].forEach((p, i) => g.addColorStop(p, tinta(luz.ceu[i])));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const estrelado = Math.max(suave((6.3 - hora) / 1.6) * 0.8, suave((hora - 18.1) / 1.6) * (1 - 0.2 * daNoite(hora)));
  if (estrelado > 0.02) {
    for (const e of ESTRELAS) {
      ctx.fillStyle = `rgb(234 228 255 / ${estrelado * e.brilho * 0.7})`;
      ctx.fillRect(e.x * W, e.y * H, e.lado, e.lado);
    }
  }

  /* O sol corre entre a coluna de texto e a borda direita: nunca passa por trás
     do que se lê. O brilho existe antes de o disco nascer e depois de se pôr. */
  const s = (hora - 6.1) / (18.3 - 6.1);
  const x = W * mistura(0.44, 0.95, s);
  const y = H * (0.86 - 0.76 * Math.sin(Math.PI * Math.min(1.12, Math.max(-0.12, s))));
  const [r, gg, b] = luz.sol;
  const raio = H * 0.85;
  const forca = 0.55 * suave((hora - 4.6) / 1.4) * suave((19.9 - hora) / 1.6);
  if (forca > 0.01) {
    const halo = ctx.createRadialGradient(x, y, 0, x, y, raio);
    halo.addColorStop(0, `rgb(${r} ${gg} ${b} / ${forca})`);
    halo.addColorStop(0.35, `rgb(${r} ${gg} ${b} / ${forca * 0.34})`);
    halo.addColorStop(1, `rgb(${r} ${gg} ${b} / 0)`);
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);
  }
  if (s > -0.08 && s < 1.08) {
    ctx.fillStyle = `rgb(${r} ${gg} ${b} / 0.95)`;
    ctx.beginPath();
    ctx.arc(x, y, H * mistura(0.047, 0.032, Math.sin(Math.PI * limita(s))), 0, Math.PI * 2);
    ctx.fill();
  }
}

/* Dois marcos de São Paulo no plano do fundo: a torre do Altino Arantes, em
   degraus, e o X da Ponte Estaiada, com os cabos amarelos. */
function desenharMarcos(ctx, H, u, dx, cabos) {
  const torre = (150 - dx) * u;
  const alto = H * 0.235;
  for (const [largura, ate] of [[62, 0.58], [48, 0.76], [32, 0.88], [18, 0.96], [2, 1.14]]) {
    ctx.fillRect(torre - (largura * u) / 2, H - alto * ate, largura * u, alto * ate);
  }

  const mastro = (468 - dx) * u;
  const topo = H * 0.215;
  ctx.lineWidth = 6 * u;
  ctx.beginPath();
  for (const lado of [-1, 1]) {
    ctx.moveTo(mastro + lado * 21 * u, H);
    ctx.lineTo(mastro - lado * 19 * u, H - topo);
  }
  ctx.stroke();
  ctx.strokeStyle = cabos;
  ctx.lineWidth = Math.max(0.7, 0.9 * u);
  ctx.beginPath();
  for (const lado of [-1, 1]) {
    for (let n = 0; n < 11; n += 1) {
      ctx.moveTo(mastro + lado * (6 + n * 1.2) * u, H - topo * (0.66 + n * 0.031));
      ctx.lineTo(mastro + lado * (42 + n * 15) * u, H - topo * 0.2);
    }
  }
  ctx.stroke();
}

function desenharHorizonte(ctx, W, H, { hora, passeio, acesas }, luz) {
  const u = H / 900;
  const noite = Math.max(suave((6.6 - hora) / 1.2) * 0.5, suave((hora - 17.4) / 2) * (1 - 0.5 * daNoite(hora)));
  PLANOS.forEach((p, n) => {
    // A névoa: cada plano se desfaz na cor do horizonte, e o do fundo mais que os outros.
    const g = ctx.createLinearGradient(0, H * 0.72, 0, H * 0.96);
    g.addColorStop(0, tinta(luz.longe[n]));
    g.addColorStop(1, tinta(mescla(luz.longe[n], luz.ceu[3], p.nevoa * (1 - 0.6 * noite))));
    ctx.fillStyle = g;
    ctx.strokeStyle = g;
    if (n === 0) {
      desenharMarcos(ctx, H, u, passeio * p.deslize, tinta(mescla([222, 178, 52], luz.longe[0], 0.25 + 0.4 * noite), 0.85));
    }
    ctx.beginPath();
    const visiveis = [];
    for (const t of p.torres) {
      const x = (t.x - passeio * p.deslize) * u;
      const w = t.w * u;
      if (x > W || x + w < 0) continue;
      const h = t.h * H;
      ctx.rect(x, H - h, w, h);
      if (t.recuo) ctx.rect(x + w * t.recuo, H - h - 14 * u, w * (1 - 2 * t.recuo), 15 * u);
      if (t.antena) ctx.rect(x + w * 0.5, H - h - t.antena * H, 1.6 * u, t.antena * H);
      visiveis.push([t, x, w, h]);
    }
    ctx.fill();

    // De dia, a trama da fachada: lajes, brises ou janelas, só um tom mais clara.
    if (n > 0 && noite < 0.98) {
      ctx.fillStyle = `rgb(255 255 255 / ${0.13 * (1 - noite)})`;
      ctx.beginPath();
      for (const [t, x, w, h] of visiveis) {
        const tipo = t.semente % 3;
        const passo = (tipo === 1 ? 8 : 11) * u;
        const y = H - h + 7 * u;
        if (tipo === 0) for (let yy = y; yy < H; yy += passo) ctx.rect(x, yy, w, 1.6 * u);
        else if (tipo === 1) for (let xx = x + passo; xx < x + w - passo / 2; xx += passo) ctx.rect(xx, y, 1.5 * u, h);
        else for (let yy = y; yy < H; yy += passo * 1.25) for (let xx = x + passo * 0.6; xx < x + w - passo * 0.7; xx += passo) ctx.rect(xx, yy, passo * 0.46, passo * 0.6);
      }
      ctx.fill();
    }
    if (noite <= 0.02) return;
    ctx.fillStyle = `rgb(255 205 130 / ${noite * [0.26, 0.42, 0.6][n]})`;
    for (const [t, x, w, h] of visiveis) {
      const r = sorteador(t.semente);
      const passo = [7, 9, 12][n] * u;
      const lado = passo * 0.42;
      for (let yy = H - h + passo; yy < H - passo; yy += passo * 1.25) {
        for (let xx = x + passo * 0.6; xx < x + w - passo * 0.7; xx += passo) {
          if (r() < 0.2 + 0.34 * acesas) ctx.fillRect(xx, yy, lado, lado * 1.15);
        }
      }
    }
  });
  desenharRua(ctx, W, H, u, passeio, noite, luz);
}

function desenharArvore(ctx, a, x, y, u, noite, base) {
  const copa = mescla(base, a.cor, 0.92 - 0.58 * noite);
  ctx.fillStyle = tinta(mescla(base, [44, 30, 52], 0.6));
  ctx.fillRect(x - 1.3 * u, y - a.alto * u, 2.6 * u, a.alto * u);
  // Dois tons: a massa da copa e, por cima, as folhas que pegam luz.
  [[copa, 0, 1], [mescla(copa, [255, 246, 214], 0.2 * (1 - noite)), 3.2, 0.62]].forEach(([c, sobe, escala]) => {
    ctx.fillStyle = tinta(c);
    ctx.beginPath();
    for (const [dx, dy, raio] of a.copa) {
      const cx = x + (dx * 34 - sobe * 0.7) * u;
      const cy = y - (a.alto + 3 + dy * 19 + sobe) * u;
      ctx.moveTo(cx + raio * escala * u, cy);
      ctx.arc(cx, cy, raio * escala * u, 0, Math.PI * 2);
    }
    ctx.fill();
  });
}

function desenharRua(ctx, W, H, u, passeio, noite, luz) {
  const chao = H - RUA;
  const base = luz.longe[2];
  const dx = passeio * 380;
  for (let x = 60 - (dx % 390); x * u < W + 40; x += 390) {
    ctx.fillStyle = tinta(mescla(base, [14, 10, 28], 0.55));
    ctx.fillRect(x * u, chao - 64 * u, 2.2 * u, 64 * u);
    ctx.fillRect(x * u, chao - 64 * u, 20 * u, 2 * u);
    if (noite > 0.05) {
      const lx = (x + 18) * u;
      const ly = chao - 61 * u;
      const halo = ctx.createRadialGradient(lx, ly, 0, lx, ly, 62 * u);
      halo.addColorStop(0, `rgb(255 214 140 / ${0.75 * noite})`);
      halo.addColorStop(0.12, `rgb(255 200 120 / ${0.28 * noite})`);
      halo.addColorStop(1, "rgb(255 190 110 / 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(lx - 62 * u, ly - 62 * u, 124 * u, 124 * u);
    }
  }
  for (const a of ARVORES) {
    const x = (a.x - dx) * u;
    if (x > -40 && x < W + 40) desenharArvore(ctx, a, x, chao, u, noite, base);
  }
  ctx.fillStyle = tinta(mescla(luz.longe[2], [13, 11, 22], 0.72));
  ctx.fillRect(0, chao, W, RUA);
}

/* O que se vê dentro de uma janela acesa: contraluz, sem detalhe. */
function desenharDentro(ctx, j, w, h) {
  ctx.fillStyle = "rgb(94 52 20 / 0.42)";
  const x = j.x + w * (0.22 + j.lado * 0.4);
  const chao = j.y + h;
  if (j.dentro === 0) { // luminária de pé
    ctx.fillRect(x, chao - h * 0.62, w * 0.014, h * 0.62);
    ctx.beginPath();
    ctx.moveTo(x - w * 0.07, chao - h * 0.6);
    ctx.lineTo(x + w * 0.085, chao - h * 0.6);
    ctx.lineTo(x + w * 0.05, chao - h * 0.76);
    ctx.lineTo(x - w * 0.035, chao - h * 0.76);
    ctx.fill();
  } else if (j.dentro === 1) { // estante
    ctx.fillRect(x, chao - h * 0.7, w * 0.2, h * 0.7);
  } else if (j.dentro === 2) { // pessoa
    ctx.beginPath();
    ctx.arc(x, chao - h * 0.62, w * 0.038, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(x - w * 0.062, chao - h * 0.54, w * 0.124, h * 0.6, w * 0.045);
    ctx.fill();
  } else if (j.dentro === 3) { // sofá
    ctx.beginPath();
    ctx.roundRect(x - w * 0.16, chao - h * 0.3, w * 0.42, h * 0.32, w * 0.03);
    ctx.fill();
  }
}

function desenharFachada(ctx, W, H, estado, luz) {
  const cam = camera({ largura: W, altura: H, ...estado });
  const { z } = cam;
  // O pedaço do mundo que está na tela: o que fica fora nem é desenhado.
  const visto = { x0: -cam.x / z, x1: (W - cam.x) / z, y0: -cam.y / z, y1: (H - cam.y) / z };
  const [parede, laje, vidro] = luz.fachada.map((c) => tinta(c));
  const madrugada = suave((7 - estado.hora) / 1.5);

  ctx.save();
  ctx.translate(cam.x, cam.y);
  ctx.scale(z, z);

  // Cobertura: casa de máquinas, caixa-d'água e antena.
  ctx.fillStyle = vidro;
  ctx.fillRect(ESQUERDA + 118, TOPO - 44, 118, 46);
  ctx.fillRect(ESQUERDA + 262, TOPO - 26, 46, 28);
  ctx.fillRect(ESQUERDA + 150, TOPO - 112, 1.6, 70);
  ctx.fillRect(ESQUERDA + 144, TOPO - 98, 14, 1.2);
  ctx.fillRect(ESQUERDA + 146, TOPO - 86, 10, 1.2);
  ctx.fillStyle = "rgb(255 92 72 / 0.9)";
  ctx.beginPath();
  ctx.arc(ESQUERDA + 150.8, TOPO - 113, 2.1, 0, Math.PI * 2);
  ctx.fill();

  // O corpo.
  ctx.fillStyle = parede;
  ctx.fillRect(ESQUERDA, TOPO, LARGURA, BASE - TOPO);
  ctx.fillStyle = laje;
  ctx.fillRect(ESQUERDA - 5, TOPO - 10, LARGURA + 10, 12);

  // Térreo sobre pilotis.
  if (visto.y1 > BASE) {
    ctx.fillStyle = vidro;
    ctx.fillRect(ESQUERDA + 24, BASE, LARGURA - 48, CHAO - BASE);
    ctx.fillStyle = `rgb(255 205 130 / ${0.5 * estado.acesas})`;
    ctx.fillRect(ESQUERDA + 118, BASE + 12, 128, CHAO - BASE - 12);
    ctx.fillStyle = laje;
    for (let i = 0; i <= 6; i += 1) ctx.fillRect(ESQUERDA + 6 + i * ((LARGURA - 22) / 6), BASE, 10, CHAO - BASE);
    ctx.fillRect(ESQUERDA - 5, BASE - 1, LARGURA + 10, LAJE);
  }

  // Cobogó da escada: vazado, com a luz do corredor por trás.
  ctx.fillStyle = vidro;
  ctx.fillRect(COBOGO + PILAR, TOPO + LAJE, MIOLO, BASE - TOPO - LAJE);
  ctx.fillStyle = `rgb(255 205 130 / ${0.16 + 0.24 * estado.acesas})`;
  ctx.fillRect(COBOGO + PILAR, TOPO + LAJE, MIOLO, BASE - TOPO - LAJE);
  ctx.strokeStyle = parede;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  const cx = COBOGO + PILAR;
  if (visto.x1 > cx && visto.x0 < cx + MIOLO) {
    for (let x = 0; x <= MIOLO; x += 8) { ctx.moveTo(cx + x, TOPO); ctx.lineTo(cx + x, BASE); }
    const y0 = Math.max(TOPO, Math.floor(visto.y0 / 8) * 8);
    for (let y = y0; y < Math.min(BASE, visto.y1); y += 8) { ctx.moveTo(cx, y); ctx.lineTo(cx + MIOLO, y); }
    ctx.stroke();
  }

  const { w, h } = JANELA;
  for (const j of JANELAS) {
    if (j.do142 && !estado.com142) continue; // na história, o 142 é a foto, no DOM
    if (j.x > visto.x1 || j.x + w < visto.x0 || j.y > visto.y1 || j.y + h < visto.y0) continue;
    ctx.fillStyle = vidro;
    ctx.fillRect(j.x, j.y, w, h);
    // Reflexo do céu na metade de cima do vidro.
    ctx.fillStyle = `rgb(255 255 255 / ${0.035 + 0.05 * madrugada})`;
    ctx.beginPath();
    ctx.moveTo(j.x, j.y);
    ctx.lineTo(j.x + w * 0.72, j.y);
    ctx.lineTo(j.x + w * 0.3, j.y + h);
    ctx.lineTo(j.x, j.y + h);
    ctx.fill();

    const acesa = j.do142 ? estado.luz : suave((estado.acesas - j.liga * 0.94) / 0.05);
    if (acesa > 0) {
      ctx.globalAlpha = acesa;
      ctx.fillStyle = j.luz;
      ctx.fillRect(j.x, j.y, w, h);
      ctx.fillStyle = "rgb(120 62 20 / 0.2)";
      ctx.fillRect(j.x, j.y + h * 0.72, w, h * 0.28);
      desenharDentro(ctx, j, w, h);
      ctx.globalAlpha = 1;
    }
    // Cortinas, mais claras com a luz acesa.
    ctx.fillStyle = acesa > 0.5 ? "rgb(255 238 208 / 0.62)" : "rgb(255 255 255 / 0.07)";
    if (j.cortinaE) ctx.fillRect(j.x, j.y, w * j.cortinaE, h);
    if (j.cortinaD) ctx.fillRect(j.x + w * (1 - j.cortinaD), j.y, w * j.cortinaD, h);

    // Sombra da laje, caixilho e guarda-corpo de vidro.
    ctx.fillStyle = "rgb(8 4 22 / 0.34)";
    ctx.fillRect(j.x, j.y, w, 4);
    ctx.fillStyle = parede;
    ctx.fillRect(j.x + w / 2 - 0.8, j.y, 1.6, h);
    ctx.fillStyle = "rgb(210 200 255 / 0.1)";
    ctx.fillRect(j.x - 2, j.y + h * 0.62, w + 4, h * 0.38);
    ctx.fillStyle = laje;
    ctx.fillRect(j.x - 2, j.y + h * 0.62 - 1.2, w + 4, 1.6);
    if (j.planta) {
      const px = j.x + w * j.planta;
      const vaso = j.y + h * 0.86;
      ctx.fillStyle = "rgb(24 14 44 / 0.9)";
      ctx.beginPath();
      for (const [pe, ponta, alto] of FOLHAS) {
        ctx.moveTo(px + pe - 0.8, vaso);
        ctx.quadraticCurveTo(px + pe * 1.4 - 1.5, vaso - alto * 0.5, px + ponta, vaso - alto);
        ctx.quadraticCurveTo(px + pe * 1.4 + 1.5, vaso - alto * 0.5, px + pe + 0.8, vaso);
      }
      ctx.rect(px - 4.6, vaso, 9.2, 1.7);
      ctx.rect(px - 3.6, vaso, 7.2, h * 0.14);
      ctx.fill();
    }
  }

  // Lajes por cima das janelas, com a borda que pega a primeira luz.
  for (let f = 1; f <= ANDARES; f += 1) {
    const y = topoDoAndar(f);
    if (y > visto.y1 || y + LAJE < visto.y0) continue;
    ctx.fillStyle = laje;
    ctx.fillRect(ESQUERDA - 5, y, LARGURA + 10, LAJE);
    ctx.fillStyle = "rgb(8 4 22 / 0.28)";
    ctx.fillRect(ESQUERDA - 5, y + LAJE - 2, LARGURA + 10, 2);
    ctx.fillStyle = tinta(luz.sol, 0.55 * madrugada);
    ctx.fillRect(ESQUERDA - 5, y, 26, 1.3);
    ctx.fillRect(ESQUERDA - 5, y, 1.6, LAJE);
  }
  const lado = ctx.createLinearGradient(ESQUERDA, 0, ESQUERDA + LARGURA, 0);
  lado.addColorStop(0, tinta(luz.sol, 0.2 * madrugada));
  lado.addColorStop(0.35, "rgb(0 0 0 / 0)");
  lado.addColorStop(1, "rgb(6 3 18 / 0.42)");
  ctx.fillStyle = lado;
  ctx.fillRect(ESQUERDA - 5, TOPO - 10, LARGURA + 10, BASE - TOPO + 10);

  // O jardim da frente, que só aparece quando a câmera se afasta no fim.
  if (visto.y1 > CHAO) {
    ARVORES.slice(2, 9).forEach((a, n) => desenharArvore(ctx, a, ESQUERDA - 34 + n * 68, CHAO, 1.5, 0.8, luz.longe[2]));
  }
  ctx.restore();
}

/* A luz do 142 derramada na parede em volta: é ela que o olho acha primeiro. */
function desenharBrilho(ctx, W, H, estado) {
  const forca = estado.luz * (1 - estado.mergulho);
  if (forca < 0.01) return;
  const { x, y, z } = camera({ largura: W, altura: H, ...estado });
  const raio = 118 * z;
  const brilho = ctx.createRadialGradient(x, y, 0, x, y, raio);
  brilho.addColorStop(0.12, `rgb(255 196 110 / ${0.5 * forca})`);
  brilho.addColorStop(0.47, `rgb(255 186 96 / ${0.15 * forca})`);
  brilho.addColorStop(1, "rgb(255 186 96 / 0)");
  ctx.fillStyle = brilho;
  ctx.fillRect(x - raio, y - raio, 2 * raio, 2 * raio);
}

/* ── A peça ──────────────────────────────────────────────────────────────────
   estado: {
     hora      5.3 … 20   a luz do dia inteiro; dali em diante, a noite e o dia seguinte (29.3 são 5.3)
     fachada   bool       o prédio está em cena?
     com142    bool       desenha também a janela 142 (na história ela é a foto)
     mergulho  0 … 1      câmera: da rua para dentro da janela 142
     afasta    0 … 1      câmera: da fachada para o prédio inteiro
     sobe      1 … 0      o prédio entrando em cena por baixo
     luz       0 … 1      a luz da janela 142
     acesas    0 … 1      quantas janelas estão com a luz ligada (no prédio e em volta)
     passeio   0 … 1      deslize lateral do horizonte
   } */
export function criarCidade(canvas) {
  const ctx = canvas.getContext("2d", { alpha: false });
  let W = 0;
  let H = 0;

  return redesenharAoVoltar(canvas, {
    /** `densidade`: quantos pixels de verdade por pixel do CSS, no máximo. */
    medir(densidade) {
      const dpr = Math.min(window.devicePixelRatio || 1, densidade);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { largura: W, altura: H };
    },
    desenhar(cena) {
      if (!W || !H) return;
      const luz = luzDaHora(cena.hora);
      const estado = cena.hora > 28.6 ? { ...cena, hora: cena.hora - 24 } : cena;
      desenharCeu(ctx, W, H, estado.hora, luz);
      desenharHorizonte(ctx, W, H, estado, luz);
      if (!estado.fachada) return;
      desenharFachada(ctx, W, H, estado, luz);
      desenharBrilho(ctx, W, H, estado);
    },
  });
}
