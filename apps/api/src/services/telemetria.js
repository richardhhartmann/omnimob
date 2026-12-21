import { prisma } from "../db.js";
import { hojeEmBrasilia } from "./relatorios.js";

/* Quanto cada rota demora e quantas vezes falha, por dia.

   Junta na memória e grava de minuto em minuto: uma escrita por requisição
   dobraria a carga do banco para medir a carga do banco. A chave é a rota como
   foi DECLARADA (`/api/leads/:id`), nunca o endereço: id e chave de cliente não
   entram aqui. */
const LENTA_MS = 2000;
const DIAS_GUARDADOS = 60;
let juntado = new Map();

export function medirRotas(req, res, next) {
  const inicio = process.hrtime.bigint();
  res.on("finish", () => {
    if (!req.route?.path || req.originalUrl === "/health") return;
    const ms = Math.round(Number(process.hrtime.bigint() - inicio) / 1e6);
    const chave = `${hojeEmBrasilia()} ${req.method} ${req.baseUrl}${req.route.path === "/" ? "" : req.route.path}`.slice(0, 200);
    const r = juntado.get(chave) || { chamadas: 0, erros: 0, lentas: 0, soma: 0, maximo: 0 };
    r.chamadas += 1; r.soma += ms; r.maximo = Math.max(r.maximo, ms);
    if (res.statusCode >= 500) r.erros += 1;
    if (ms >= LENTA_MS) r.lentas += 1;
    juntado.set(chave, r);
  });
  next();
}

export async function gravarTelemetria() {
  const lote = juntado;
  juntado = new Map();
  for (const [chave, r] of lote) {
    const dia = chave.slice(0, 10);
    const rota = chave.slice(11);
    await prisma.$executeRaw`INSERT INTO tb_telemetria_rota (dia, rota, chamadas, erros, lentas, "somaMs", "maximoMs")
      VALUES (${dia}::date, ${rota}, ${r.chamadas}, ${r.erros}, ${r.lentas}, ${BigInt(r.soma)}, ${r.maximo})
      ON CONFLICT (dia, rota) DO UPDATE SET chamadas = tb_telemetria_rota.chamadas + EXCLUDED.chamadas,
        erros = tb_telemetria_rota.erros + EXCLUDED.erros, lentas = tb_telemetria_rota.lentas + EXCLUDED.lentas,
        "somaMs" = tb_telemetria_rota."somaMs" + EXCLUDED."somaMs", "maximoMs" = GREATEST(tb_telemetria_rota."maximoMs", EXCLUDED."maximoMs")`;
  }
}

export function iniciarTelemetria() {
  const falhou = (e) => console.error("[telemetria]", e.message);
  setInterval(() => gravarTelemetria().catch(falhou), 60_000).unref();
  const limpar = () => prisma.telemetriaRota.deleteMany({ where: { dia: { lt: new Date(Date.now() - DIAS_GUARDADOS * 864e5) } } }).catch(falhou);
  setInterval(limpar, 864e5).unref();
}

export async function lerTelemetria(dias) {
  const desde = new Date(new Date(hojeEmBrasilia()).getTime() - (dias - 1) * 864e5);
  const linhas = await prisma.telemetriaRota.findMany({ where: { dia: { gte: desde } } });
  const somar = (chaveDe) => {
    const m = new Map();
    for (const l of linhas) {
      const k = chaveDe(l);
      const a = m.get(k) || { chamadas: 0, erros: 0, lentas: 0, soma: 0, maximoMs: 0 };
      a.chamadas += l.chamadas; a.erros += l.erros; a.lentas += l.lentas; a.soma += Number(l.somaMs); a.maximoMs = Math.max(a.maximoMs, l.maximoMs);
      m.set(k, a);
    }
    return [...m].map(([k, { soma, ...a }]) => ({ chave: k, ...a, mediaMs: Math.round(soma / a.chamadas) }));
  };
  return {
    lentaMs: LENTA_MS,
    rotas: somar((l) => l.rota).sort((a, b) => b.mediaMs * b.chamadas - a.mediaMs * a.chamadas),
    dias: somar((l) => l.dia.toISOString().slice(0, 10)).sort((a, b) => a.chave.localeCompare(b.chave)),
  };
}
