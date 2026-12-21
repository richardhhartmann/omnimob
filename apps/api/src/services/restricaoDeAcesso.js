import { BlockList, isIP } from "node:net";
import { CARGO_ADMIN } from "./cargosPadrao.js";

/* De onde e quando um cargo entra no painel.

   Vale em TODA requisição (`requireAuth`), e não só no login: a sessão dura sete
   dias, e quem saiu do escritório às 18h com o painel aberto continuaria nele.

   O Administrador nunca é barrado: uma regra errada nele trancaria a imobiliária
   inteira do lado de fora, sem ninguém para consertar. */

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const semMapa = (ip) => String(ip || "").replace(/^::ffff:/i, "");

/** O horário pronto para gravar; `null` = sem restrição; `undefined` = inválido. */
export function normalizarHorario(bruto) {
  if (bruto === null || bruto === undefined || bruto === "") return null;
  const { dias, inicio, fim } = bruto;
  const lista = Array.isArray(dias) ? [...new Set(dias)].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort() : [];
  if (!lista.length || !HORA.test(inicio) || !HORA.test(fim) || inicio >= fim) return undefined;
  return { dias: lista, inicio, fim };
}

/** A lista de IPs pronta para gravar, ou `undefined` se algum não presta. */
export function normalizarIps(bruto) {
  if (bruto === null || bruto === undefined) return [];
  if (!Array.isArray(bruto) || bruto.length > 50) return undefined;
  const lista = [...new Set(bruto.map((i) => String(i).trim()).filter(Boolean))];
  return lista.every((i) => regra(i)) ? lista : undefined;
}

/* "200.1.2.3" ou "200.1.2.0/24" → o que a `BlockList` entende. */
function regra(texto) {
  const [ip, prefixo, resto] = String(texto).split("/");
  const versao = isIP(ip);
  if (!versao || resto !== undefined) return null;
  const teto = versao === 4 ? 32 : 128;
  if (prefixo !== undefined && !(/^\d{1,3}$/.test(prefixo) && Number(prefixo) >= 1 && Number(prefixo) <= teto)) return null;
  return { ip, tipo: `ipv${versao}`, prefixo: prefixo === undefined ? teto : Number(prefixo) };
}

export function ipPermitido(ip, lista) {
  const permitidos = new BlockList(); // "BlockList" é só o nome: aqui ela diz quem PODE
  for (const r of lista.map(regra)) if (r) permitidos.addSubnet(r.ip, r.prefixo, r.tipo);
  const limpo = semMapa(ip);
  const versao = isIP(limpo);
  return Boolean(versao) && permitidos.check(limpo, `ipv${versao}`);
}

function dentroDoHorario({ dias, inicio, fim }, agora) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(agora).map((x) => [x.type, x.value]));
  const hora = `${p.hour}:${p.minute}`;
  return dias.includes(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday)) && hora >= inicio && hora < fim;
}

/** Por que este cargo não entra agora, em português; `null` = pode entrar. */
export function motivoDaRestricao(cargo, ip, agora = new Date()) {
  if (!cargo || cargo.descricao === CARGO_ADMIN) return null;
  if (cargo.ipsPermitidos?.length && !ipPermitido(ip, cargo.ipsPermitidos)) {
    return "Seu cargo só acessa o painel pela rede da imobiliária.";
  }
  const h = cargo.horarioAcesso;
  if (h && !dentroDoHorario(h, agora)) return `Seu cargo acessa o painel das ${h.inicio} às ${h.fim}, nos dias definidos pelo administrador.`;
  return null;
}
