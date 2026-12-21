import { prisma } from "../db.js";
import { filtroDeParados, HORAS_PADRAO } from "./leadsParados.js";

/* As duas leituras de lead que mais de um lugar faz: a lista filtrada (tela e
   exportação) e o funil de atendimento (tela, relatório por e-mail e IA). */

/* Ordem do funil. A lista é a fonte para validar o que chega e para o
   relatório empilhar os estágios — uma só, para os dois não desencontrarem. */
export const ESTAGIOS = ["NOVO", "EM_ATENDIMENTO", "VISITA", "PROPOSTA", "GANHO", "PERDIDO"];

/* Os degraus do funil, sem a saída por baixo. É por esta ordem que o relatório
   diz "chegou até": quem está em PROPOSTA passou por VISITA mesmo que tenha
   pulado o clique. */
const DEGRAUS = ["NOVO", "EM_ATENDIMENTO", "VISITA", "PROPOSTA", "GANHO"];

/** O `where` da lista de leads, a partir do que a tela mandou na URL. */
export function filtroDeLeads(query, tenant, periodo = null) {
  const { propertyId, estagio, responsavelId, parados, contato, busca } = query;
  const termo = typeof busca === "string" ? busca.trim() : "";
  const contem = { contains: termo, mode: "insensitive" };
  const horas = tenant.leadParadoHoras || HORAS_PADRAO;
  const soParados = parados === "1";
  return {
    tenantId: tenant.id,
    ...(propertyId ? { propertyId } : {}),
    ...(ESTAGIOS.includes(String(estagio)) ? { estagio: String(estagio) } : {}),
    /* "sem" é filtro de verdade e não ausência de filtro: a caixa comum — os
       leads que a distribuição não conseguiu atribuir — é justamente a lista
       que alguém precisa abrir todo dia. */
    ...(responsavelId === "sem" ? { responsavelId: null } : responsavelId ? { responsavelId: String(responsavelId) } : {}),
    /* "Parado" é regra do servidor (`leadsParados.js`), e o filtro vem de lá
       também — a tela não sabe contar horas, só pedir. */
    /* Em `AND`, e não espalhado: `filtroDeParados` também filtra por
       `estagio`, e por cima apagava o estágio escolhido na tela. */
    AND: [
      soParados ? filtroDeParados({ horas }) : {},
      contato === "whatsapp" ? { phone: { not: null }, NOT: { phone: "" } } : {},
      contato === "email" ? { email: { not: null }, NOT: { email: "" } } : {},
      periodo ? { createdAt: periodo } : {},
      termo
        ? { OR: [{ name: contem }, { email: contem }, { phone: contem }, { message: contem }, { property: { title: contem } }] }
        : {},
    ],
  };
}

/* ── Funil de atendimento ────────────────────────────────────────────────────
   Onde os leads estão sendo perdidos, e por quê. É o relatório que o dono da
   imobiliária lê; a lista de leads é o que o corretor trabalha.

   "Chegou até X" conta quem está em X ou adiante, OU já passou por X (evento
   ESTAGIO com `para` = X) mesmo que tenha voltado. Lead perdido conta até o
   estágio mais alto que alcançou — é assim que se vê "perdemos 12 na proposta"
   em vez de "perdemos 12".

   Período pela data de CHEGADA do lead: a pergunta é "dos que entraram neste
   mês, quantos viraram visita?". Contar por data do evento misturaria safras.
   ────────────────────────────────────────────────────────────────────────── */
const TETO_FUNIL = 5000;

export async function funilDeAtendimento(tenant, { de, ate }) {
  const horas = tenant.leadParadoHoras || HORAS_PADRAO;
  const corteParado = new Date(Date.now() - horas * 3_600_000);

  const leads = await prisma.propertyLead.findMany({
    where: { tenantId: tenant.id, createdAt: { gte: de, lte: ate } },
    select: {
      estagio: true, motivoPerda: true, createdAt: true, primeiroContatoEm: true,
      responsavel: { select: { id: true, nome: true } },
      eventos: { select: { tipo: true, para: true, createdAt: true }, orderBy: { createdAt: "desc" } },
    },
    orderBy: { createdAt: "desc" },
    take: TETO_FUNIL,
  });

  const grau = (e) => DEGRAUS.indexOf(e);
  const maisAlto = (l) => {
    let g = l.estagio === "PERDIDO" ? 0 : grau(l.estagio);
    for (const ev of l.eventos) {
      if (ev.tipo === "ESTAGIO" && ev.para && ev.para !== "PERDIDO") g = Math.max(g, grau(ev.para));
    }
    return Math.max(g, 0);
  };

  const alcancaram = Object.fromEntries(DEGRAUS.map((d) => [d, 0]));
  const atuais = Object.fromEntries(ESTAGIOS.map((e) => [e, 0]));
  const perdidosPorDegrau = Object.fromEntries(DEGRAUS.map((d) => [d, 0]));
  const motivos = new Map();
  const porPessoa = new Map();
  let somaContatoMin = 0;
  let comContato = 0;
  let semContato = 0;
  let parados = 0;

  for (const l of leads) {
    atuais[l.estagio] += 1;
    const topo = maisAlto(l);
    for (let i = 0; i <= topo; i += 1) alcancaram[DEGRAUS[i]] += 1;

    const aberto = l.estagio !== "GANHO" && l.estagio !== "PERDIDO";
    const ultimo = l.eventos[0]?.createdAt || l.createdAt;
    const parado = aberto && new Date(ultimo) < corteParado;
    if (parado) parados += 1;

    if (l.primeiroContatoEm) {
      comContato += 1;
      somaContatoMin += (new Date(l.primeiroContatoEm) - new Date(l.createdAt)) / 60000;
    } else if (aberto) {
      semContato += 1;
    }

    if (l.estagio === "PERDIDO") {
      perdidosPorDegrau[DEGRAUS[topo]] += 1;
      const m = l.motivoPerda || "Sem motivo informado";
      motivos.set(m, (motivos.get(m) || 0) + 1);
    }

    const chave = l.responsavel?.id || "";
    if (!porPessoa.has(chave)) {
      porPessoa.set(chave, { id: chave || null, nome: l.responsavel?.nome || "Sem responsável", total: 0, ganhos: 0, perdidos: 0, abertos: 0, parados: 0, somaContatoMin: 0, comContato: 0 });
    }
    const p = porPessoa.get(chave);
    p.total += 1;
    if (l.estagio === "GANHO") p.ganhos += 1;
    else if (l.estagio === "PERDIDO") p.perdidos += 1;
    else p.abertos += 1;
    if (parado) p.parados += 1;
    if (l.primeiroContatoEm) {
      p.comContato += 1;
      p.somaContatoMin += (new Date(l.primeiroContatoEm) - new Date(l.createdAt)) / 60000;
    }
  }

  /* Taxa entre degraus vizinhos: de quem chegou em A, quantos chegaram em B.
     Nulo quando não há base — "0 de 0" não é 0%, é nada. */
  const taxas = {};
  for (let i = 1; i < DEGRAUS.length; i += 1) {
    const base = alcancaram[DEGRAUS[i - 1]];
    taxas[DEGRAUS[i]] = base ? Math.round((alcancaram[DEGRAUS[i]] / base) * 100) : null;
  }

  const encerrados = atuais.GANHO + atuais.PERDIDO;
  return {
    periodo: { de: de.toISOString(), ate: ate.toISOString() },
    total: leads.length,
    truncado: leads.length >= TETO_FUNIL,
    degraus: DEGRAUS,
    alcancaram,
    atuais,
    taxas,
    /* Conversão de ponta a ponta só com base: com três leads encerrados,
       "33%" é ruído com cara de indicador. Mesma régua do painel do Flow. */
    conversao: encerrados >= 5 ? Math.round((atuais.GANHO / encerrados) * 100) : null,
    perdidosPorDegrau,
    motivosPerda: [...motivos.entries()].map(([motivo, quantidade]) => ({ motivo, quantidade })).sort((a, b) => b.quantidade - a.quantidade),
    tempoMedioPrimeiroContatoMin: comContato ? Math.round(somaContatoMin / comContato) : null,
    semContato,
    parados,
    horasParaParado: horas,
    porResponsavel: [...porPessoa.values()]
      .map(({ somaContatoMin: soma, comContato: n, ...p }) => ({ ...p, tempoMedioPrimeiroContatoMin: n ? Math.round(soma / n) : null }))
      .sort((a, b) => b.total - a.total),
  };
}
