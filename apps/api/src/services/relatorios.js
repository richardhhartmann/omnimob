import { prisma } from "../db.js";
import { filtroDaLista } from "./imoveis.js";
import { filtroDeLeads, funilDeAtendimento } from "./leads.js";
import { resumoDeVendas } from "./vendas.js";

/* ────────────────────────────────────────────────────────────────────────────
   Os relatórios em forma de TABELA: colunas com tipo e linhas de valores crus.

   Uma montagem só para quatro leitores: o Excel, o PDF, o e-mail agendado e o
   chat com IA. Quem formata (R$, data, planilha) é cada um deles.

   Cada relatório diz a permissão do cargo que o abre, e `podeVerRelatorio` é
   conferida também na hora do ENVIO agendado: quem mudou de cargo para de
   receber sem ninguém lembrar de cancelar. Ver e baixar é de todo plano;
   receber por e-mail é do Profissional (ver `relatorioRoutes`).
   ──────────────────────────────────────────────────────────────────────────── */

const DIA = /^\d{4}-\d{2}-\d{2}$/;
/* shortcut: planilha com até 20 mil linhas, gerar em arquivo no servidor quando
   uma imobiliária passar disso. */
const TETO = 20_000;

/** O período em instantes, com o dia contado em Brasília. */
export function janela({ de, ate } = {}) {
  const j = {};
  if (DIA.test(de || "")) j.gte = new Date(`${de}T00:00:00-03:00`);
  if (DIA.test(ate || "")) j.lte = new Date(`${ate}T23:59:59.999-03:00`);
  return Object.keys(j).length ? j : null;
}
/** O mesmo período para coluna de DATA (sem hora): o dia, e não o instante. */
export function janelaDeDias({ de, ate } = {}) {
  const j = {};
  if (DIA.test(de || "")) j.gte = new Date(de);
  if (DIA.test(ate || "")) j.lte = new Date(ate);
  return Object.keys(j).length ? j : null;
}

const num = (v) => (v === null || v === undefined ? null : Number(v));
const ESTAGIO = { NOVO: "Novo", EM_ATENDIMENTO: "Em atendimento", VISITA: "Visita", PROPOSTA: "Proposta", GANHO: "Ganho", PERDIDO: "Perdido" };
const STATUS_IMOVEL = { DRAFT: "Rascunho", ACTIVE: "Ativo", INACTIVE: "Inativo" };

const RELATORIOS = {
  leads: {
    titulo: "Leads", permissao: "verRelatorios",
    colunas: [["Chegou em", "datahora"], ["Nome", "texto"], ["E-mail", "texto"], ["WhatsApp", "texto"], ["Imóvel", "texto"],
      ["Estágio", "texto"], ["Responsável", "texto"], ["Origem", "texto"], ["Motivo da perda", "texto"], ["Mensagem", "texto"]],
    async linhas(tenant, q) {
      const leads = await prisma.propertyLead.findMany({
        where: filtroDeLeads(q, tenant, janela(q)), orderBy: { createdAt: q.ordem === "antigos" ? "asc" : "desc" }, take: TETO,
        include: { property: { select: { title: true } }, responsavel: { select: { nome: true } } },
      });
      return leads.map((l) => [l.createdAt, l.name, l.email, l.phone, l.property?.title, ESTAGIO[l.estagio], l.responsavel?.nome || "Sem responsável", l.source, l.motivoPerda, l.message]);
    },
  },
  atendimento: {
    titulo: "Funil de atendimento", permissao: "verRelatorios",
    colunas: [["Corretor", "texto"], ["Leads", "numero"], ["Abertos", "numero"], ["Parados", "numero"], ["Ganhos", "numero"], ["Perdidos", "numero"], ["1º retorno (min)", "numero"]],
    async linhas(tenant, q) {
      const j = janela(q) || {};
      const ate = j.lte || new Date();
      const f = await funilDeAtendimento(tenant, { de: j.gte || new Date(ate.getTime() - 30 * 864e5), ate });
      return f.porResponsavel.map((p) => [p.nome, p.total, p.abertos, p.parados, p.ganhos, p.perdidos, p.tempoMedioPrimeiroContatoMin]);
    },
  },
  vendas: {
    titulo: "Vendas e aluguéis", permissao: "verRelatorios",
    colunas: [["Data", "data"], ["Tipo", "texto"], ["Imóvel", "texto"], ["Cliente", "texto"], ["Corretor", "texto"], ["Valor", "moeda"], ["Comissão", "moeda"], ["Observações", "texto"]],
    async linhas(tenant, q) {
      const j = janelaDeDias(q);
      const vendas = await prisma.venda.findMany({
        where: { tenantId: tenant.id, ...(j ? { data: j } : {}) }, orderBy: { data: "desc" }, take: TETO,
        include: { property: { select: { title: true } }, cliente: { select: { nome: true } }, usuario: { select: { nome: true } } },
      });
      return vendas.map((v) => [v.data, v.tipo === "VENDA" ? "Venda" : "Aluguel", v.property?.title, v.cliente?.nome, v.usuario?.nome, num(v.valor), num(v.comissao), v.observacoes]);
    },
  },
  comissoes: {
    titulo: "Comissões por corretor", permissao: "verRelatorios",
    colunas: [["Corretor", "texto"], ["Fechamentos", "numero"], ["Movimentado", "moeda"], ["Comissão", "moeda"]],
    async linhas(tenant, q) {
      const { porCorretor } = await resumoDeVendas(tenant.id, q);
      return porCorretor.map((c) => [c.nome, c.quantidade, c.valor, c.comissao]);
    },
  },
  metas: {
    titulo: "Metas do mês", permissao: "verRelatorios",
    colunas: [["Corretor", "texto"], ["Meta", "moeda"], ["Realizado", "moeda"], ["Atingido", "percentual"], ["Falta", "moeda"]],
    async linhas(tenant, q) {
      const { corretores } = await metasDoMes(tenant.id, mesDe(q.ate || q.de));
      return corretores.map((c) => [c.nome, c.meta, c.realizado, c.atingido, c.meta === null ? null : Math.max(0, c.meta - c.realizado)]);
    },
  },
  imoveis: {
    titulo: "Imóveis", permissao: "gerenciarImoveis",
    colunas: [["Título", "texto"], ["Tipo", "texto"], ["Situação", "texto"], ["Preço", "moeda"], ["Cidade", "texto"], ["Bairro", "texto"],
      ["Quartos", "numero"], ["Vagas", "numero"], ["Área (m²)", "numero"], ["Visitas", "numero"], ["Leads", "numero"], ["Cadastrado em", "datahora"]],
    async linhas(tenant, q) {
      const imoveis = await prisma.property.findMany({ where: filtroDaLista(q, tenant.id), orderBy: { createdAt: "desc" }, take: TETO });
      return imoveis.map((p) => [p.title, p.propertyType, STATUS_IMOVEL[p.status], num(p.price), p.city, p.neighborhood, p.bedrooms, p.parkingSpots, p.squareFootage, p.viewCount, p.leadCount, p.createdAt]);
    },
  },
  clientes: {
    titulo: "Clientes", permissao: "gerenciarClientes",
    colunas: [["Nome", "texto"], ["CPF", "texto"], ["E-mail", "texto"], ["Telefone", "texto"], ["WhatsApp", "texto"], ["Cidade", "texto"], ["Estado", "texto"], ["Ativo", "texto"], ["Cadastrado em", "datahora"]],
    async linhas(tenant, q) {
      const contem = { contains: String(q.busca || "").trim(), mode: "insensitive" };
      const clientes = await prisma.cliente.findMany({
        where: { tenantId: tenant.id, ...(contem.contains ? { OR: ["nome", "cpf", "email", "telefone"].map((c) => ({ [c]: contem })) } : {}),
          ...(["true", "false"].includes(q.ativo) ? { ativo: q.ativo === "true" } : {}),
          ...(q.divulgacao === "1" ? { aceitaDivulgacao: true } : {}),
          ...(typeof q.cidade === "string" && q.cidade ? { cidade: q.cidade } : {}) },
        orderBy: { nome: "asc" }, take: TETO,
      });
      const mes = Number(q.aniversario); // 1 a 12
      return clientes.filter((c) => !mes || (c.nascimento && c.nascimento.getUTCMonth() + 1 === mes)).map((c) => [c.nome, c.cpf, c.email, c.telefone, c.whatsapp, c.cidade, c.estado, c.ativo ? "Sim" : "Não", c.createdAt]);
    },
  },
  auditoria: {
    titulo: "Registro de atividade", permissao: "verAuditoria",
    colunas: [["Quando", "datahora"], ["Quem", "texto"], ["Ação", "texto"], ["O quê", "texto"], ["Registro", "texto"], ["IP", "texto"]],
    async linhas(tenant, q) {
      const j = janela(q);
      const texto = (v) => (typeof v === "string" && v ? v : undefined);
      const busca = texto(q.busca) && { contains: q.busca, mode: "insensitive" };
      const registros = await prisma.auditoria.findMany({
        where: { tenantId: tenant.id, acao: texto(q.acao), entidade: texto(q.entidade), usuarioId: texto(q.usuarioId), ...(j ? { createdAt: j } : {}),
          ...(busca ? { OR: [{ resumo: busca }, { usuarioNome: busca }, { entidadeId: q.busca }] } : {}) },
        orderBy: { createdAt: "desc" }, take: TETO,
      });
      return registros.map((r) => [r.createdAt, r.usuarioNome, r.acao, r.entidade, r.resumo, r.ip]);
    },
  },
  financeiro: {
    titulo: "Contas a pagar e a receber", permissao: "gerenciarFinanceiro",
    colunas: [["Vencimento", "data"], ["Tipo", "texto"], ["Descrição", "texto"], ["Categoria", "texto"], ["Cliente", "texto"], ["Imóvel", "texto"], ["Valor", "moeda"], ["Situação", "texto"], ["Pago em", "data"]],
    async linhas(tenant, q) {
      const contas = await prisma.lancamento.findMany({
        where: filtroDeLancamentos(q, tenant.id), orderBy: { vencimento: "asc" }, take: TETO,
        include: { cliente: { select: { nome: true } }, property: { select: { title: true } } },
      });
      return contas.map((c) => [c.vencimento, c.tipo === "PAGAR" ? "A pagar" : "A receber", c.descricao, c.categoria, c.cliente?.nome, c.property?.title, num(c.valor), SITUACAO[situacaoDe(c)], c.pagoEm]);
    },
  },
};

export const CHAVES_DE_RELATORIO = Object.keys(RELATORIOS);

export function podeVerRelatorio(chave, cargo) {
  return Object.hasOwn(RELATORIOS, chave) && Boolean(cargo?.[RELATORIOS[chave].permissao]);
}

/** `{ titulo, colunas: [{ titulo, tipo }], linhas: [[…]], cortado }`. */
export async function montarRelatorio(chave, tenant, filtros = {}) {
  const r = RELATORIOS[chave];
  const linhas = await r.linhas(tenant, filtros);
  return { chave, titulo: r.titulo, colunas: r.colunas.map(([titulo, tipo]) => ({ titulo, tipo })), linhas, cortado: linhas.length >= TETO };
}

const FUSO = "America/Sao_Paulo";
/** O valor como texto, para o e-mail e para a IA. */
export function formatarCelula(valor, tipo) {
  if (valor === null || valor === undefined || valor === "") return "";
  if (tipo === "moeda") return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  if (tipo === "percentual") return `${Math.round(valor * 100)}%`;
  if (tipo === "data") return new Date(valor).toLocaleDateString("pt-BR", { timeZone: "UTC" });
  if (tipo === "datahora") return new Date(valor).toLocaleString("pt-BR", { timeZone: FUSO, dateStyle: "short", timeStyle: "short" });
  if (tipo === "numero") return Number(valor).toLocaleString("pt-BR");
  return String(valor);
}

/* ── Metas ────────────────────────────────────────────────────────────────── */

/** Hoje em Brasília, AAAA-MM-DD. */
export const hojeEmBrasilia = (agora = new Date()) => agora.toLocaleDateString("en-CA", { timeZone: FUSO });

export function mesDe(dia) {
  const [ano, mes] = (DIA.test(dia || "") ? dia : hojeEmBrasilia()).split("-").map(Number);
  return { ano, mes };
}

/** A equipe ativa, a meta de cada um e o que já fechou no mês. */
export async function metasDoMes(tenantId, { ano, mes }) {
  const data = { gte: new Date(Date.UTC(ano, mes - 1, 1)), lt: new Date(Date.UTC(ano, mes, 1)) };
  const [equipe, metas, vendas] = await Promise.all([
    prisma.usuario.findMany({ where: { tenantId }, select: { id: true, nome: true, ativo: true }, orderBy: { nome: "asc" } }),
    prisma.metaCorretor.findMany({ where: { tenantId, ano, mes } }),
    prisma.venda.groupBy({ by: ["usuarioId"], where: { tenantId, data }, _sum: { valor: true }, _count: { _all: true } }),
  ]);
  const metaDe = new Map(metas.map((m) => [m.usuarioId, Number(m.valor)]));
  const vendaDe = new Map(vendas.map((v) => [v.usuarioId, v]));
  const corretores = equipe
    // Quem saiu continua na conta do mês em que teve meta ou venda.
    .filter((u) => u.ativo || metaDe.has(u.id) || vendaDe.has(u.id))
    .map((u) => {
      const meta = metaDe.get(u.id) ?? null;
      const realizado = Number(vendaDe.get(u.id)?._sum.valor ?? 0);
      return { usuarioId: u.id, nome: u.nome, meta, realizado, fechamentos: vendaDe.get(u.id)?._count._all ?? 0, atingido: meta ? realizado / meta : null };
    });
  const meta = corretores.reduce((s, c) => s + (c.meta || 0), 0);
  const realizado = corretores.reduce((s, c) => s + c.realizado, 0);
  return { ano, mes, corretores, casa: { meta, realizado, atingido: meta ? realizado / meta : null } };
}

/* ── Contas a pagar e a receber ───────────────────────────────────────────── */

export const SITUACAO = { PAGA: "Paga", ATRASADA: "Atrasada", ABERTA: "Em aberto" };
export const situacaoDe = (c, hoje = hojeEmBrasilia()) =>
  c.pagoEm ? "PAGA" : c.vencimento.toISOString().slice(0, 10) < hoje ? "ATRASADA" : "ABERTA";

export function filtroDeLancamentos({ tipo, situacao, busca, categoria, de, ate }, tenantId) {
  const hoje = new Date(hojeEmBrasilia());
  const j = janelaDeDias({ de, ate });
  const contem = { contains: String(busca || "").trim(), mode: "insensitive" };
  return {
    tenantId,
    ...(["PAGAR", "RECEBER"].includes(tipo) ? { tipo } : {}),
    ...(typeof categoria === "string" && categoria ? { categoria } : {}),
    AND: [
      j ? { vencimento: j } : {},
      situacao === "PAGA" ? { pagoEm: { not: null } } : situacao === "ATRASADA" ? { pagoEm: null, vencimento: { lt: hoje } } : situacao === "ABERTA" ? { pagoEm: null } : {},
      contem.contains ? { OR: [{ descricao: contem }, { categoria: contem }, { cliente: { nome: contem } }, { property: { title: contem } }] } : {},
    ],
  };
}
