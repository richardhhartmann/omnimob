import { randomUUID } from "node:crypto";
import { Router } from "express";
import prismaPkg from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth } from "../middlewares/authMiddleware.js";
import { requireTenant } from "../middlewares/tenantMiddleware.js";
import { requirePermissao } from "../middlewares/permissaoMiddleware.js";
import { filtroDeLancamentos, hojeEmBrasilia, situacaoDe } from "../services/relatorios.js";

const { Prisma } = prismaPkg;

/* Contas a pagar e a receber da imobiliária. É controle, não movimentação:
   nada aqui paga nem cobra ninguém. */
export const financeiroRouter = Router();
financeiroRouter.use(requireAuth, requireTenant, requirePermissao("gerenciarFinanceiro"));

const DIA = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.").refine((d) => !Number.isNaN(Date.parse(d)), "Data inválida.");
const campos = {
  tipo: z.enum(["PAGAR", "RECEBER"]),
  descricao: z.string().trim().min(1, "Descreva a conta.").max(200),
  categoria: z.string().trim().max(60).default(""),
  valor: z.coerce.number().positive("O valor precisa ser maior que zero.").max(9_999_999_999),
  vencimento: DIA,
  clienteId: z.string().nullish(),
  propertyId: z.string().nullish(),
  observacao: z.string().trim().max(2000).default(""),
};
const novaSchema = z.object({
  ...campos,
  parcelas: z.coerce.number().int().min(1).max(120).default(1),
  // Compra em 10x divide o valor; aluguel de 12 meses repete.
  dividir: z.boolean().default(false),
});
const edicaoSchema = z.object(campos).partial();

/** O mesmo dia, `n` meses depois; dia 31 cai no último dia do mês curto. */
export function somarMeses(dia, n) {
  const [a, m, d] = dia.split("-").map(Number);
  const ultimo = new Date(Date.UTC(a, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(a, m - 1 + n, Math.min(d, ultimo)));
}

/** Os valores das parcelas. O centavo que sobra vai na primeira. */
export function valoresDasParcelas(total, n, dividir) {
  const cheio = new Prisma.Decimal(total).toDecimalPlaces(2);
  if (!dividir) return Array(n).fill(cheio);
  const parte = cheio.div(n).toDecimalPlaces(2, Prisma.Decimal.ROUND_DOWN);
  return [cheio.minus(parte.times(n - 1)), ...Array(n - 1).fill(parte)];
}

const INCLUDE = { cliente: { select: { id: true, nome: true } }, property: { select: { id: true, title: true } } };
const serializar = (c) => ({ ...c, tenantId: undefined, valor: Number(c.valor), situacao: situacaoDe(c) });

/* Cliente e imóvel precisam ser DESTA imobiliária: o id vem do corpo. */
async function vinculoAlheio(tenantId, { clienteId, propertyId }) {
  const [cliente, imovel] = await Promise.all([
    clienteId ? prisma.cliente.count({ where: { id: clienteId, tenantId } }) : 1,
    propertyId ? prisma.property.count({ where: { id: propertyId, tenantId } }) : 1,
  ]);
  return !cliente ? "Cliente não encontrado." : !imovel ? "Imóvel não encontrado." : null;
}
const falhou = (res, erro, mensagem) => { console.error("[financeiro]", erro); return res.status(500).json({ error: mensagem }); };

financeiroRouter.get("/", async (req, res) => {
  try {
    const porPagina = 50;
    const pagina = Math.max(1, Math.trunc(Number(req.query.pagina)) || 1);
    const where = filtroDeLancamentos(req.query, req.tenant.id);
    const hoje = new Date(hojeEmBrasilia());
    const soma = (extra) => prisma.lancamento.groupBy({ by: ["tipo"], where: { AND: [where, extra] }, _sum: { valor: true } });
    const [contas, total, abertas, atrasadas, pagas, categorias] = await Promise.all([
      prisma.lancamento.findMany({ where, include: INCLUDE, orderBy: [{ vencimento: "asc" }, { id: "asc" }], skip: (pagina - 1) * porPagina, take: porPagina }),
      prisma.lancamento.count({ where }),
      soma({ pagoEm: null }), soma({ pagoEm: null, vencimento: { lt: hoje } }), soma({ pagoEm: { not: null } }),
      prisma.lancamento.findMany({ where: { tenantId: req.tenant.id, categoria: { not: "" } }, distinct: ["categoria"], select: { categoria: true }, orderBy: { categoria: "asc" }, take: 200 }),
    ]);
    const de = (grupos, tipo) => Number(grupos.find((g) => g.tipo === tipo)?._sum.valor ?? 0);
    const resumo = (tipo) => ({ aberto: de(abertas, tipo), atrasado: de(atrasadas, tipo), pago: de(pagas, tipo) });
    return res.json({ contas: contas.map(serializar), total, pagina, porPagina, categorias: categorias.map((c) => c.categoria), resumo: { receber: resumo("RECEBER"), pagar: resumo("PAGAR") } });
  } catch (erro) { return falhou(res, erro, "Erro ao listar as contas."); }
});

/* O fluxo do ano, mês a mês: o pago pelo mês em que foi PAGO, o aberto pelo mês
   em que VENCE. */
financeiroRouter.get("/fluxo", async (req, res) => {
  try {
    const ano = Math.trunc(Number(req.query.ano)) || Number(hojeEmBrasilia().slice(0, 4));
    if (ano < 2000 || ano > 2100) return res.status(400).json({ error: "Ano inválido." });
    const linhas = await prisma.$queryRaw`
      SELECT EXTRACT(MONTH FROM COALESCE("pagoEm", vencimento))::int AS mes, tipo, ("pagoEm" IS NOT NULL) AS pago, SUM(valor)::float8 AS valor
      FROM tb_lancamento WHERE "tenantId" = ${req.tenant.id} AND EXTRACT(YEAR FROM COALESCE("pagoEm", vencimento)) = ${ano} GROUP BY 1, 2, 3`;
    const meses = Array.from({ length: 12 }, (_, i) => {
      const v = (tipo, pago) => linhas.find((l) => l.mes === i + 1 && l.tipo === tipo && l.pago === pago)?.valor ?? 0;
      return { mes: i + 1, recebido: v("RECEBER", true), pago: v("PAGAR", true), aReceber: v("RECEBER", false), aPagar: v("PAGAR", false) };
    });
    return res.json({ ano, meses });
  } catch (erro) { return falhou(res, erro, "Erro ao montar o fluxo de caixa."); }
});

/* Categoria é só um nome na conta: renomear e excluir valem para todas que a usam. */
financeiroRouter.put("/categorias", async (req, res) => {
  const lido = z.object({ de: z.string().min(1), para: z.string().trim().max(60) }).safeParse(req.body || {});
  if (!lido.success) return res.status(400).json({ error: "Categoria inválida." });
  try {
    const { count } = await prisma.lancamento.updateMany({
      where: { tenantId: req.tenant.id, categoria: lido.data.de }, data: { categoria: lido.data.para },
    });
    return res.json({ alteradas: count });
  } catch (erro) { return falhou(res, erro, "Erro ao alterar a categoria."); }
});

financeiroRouter.post("/", async (req, res) => {
  const lido = novaSchema.safeParse(req.body || {});
  if (!lido.success) return res.status(400).json({ error: lido.error.issues[0].message });
  try {
    const { parcelas, dividir, valor, vencimento, ...resto } = lido.data;
    const erro = await vinculoAlheio(req.tenant.id, resto);
    if (erro) return res.status(404).json({ error: erro });
    const valores = valoresDasParcelas(valor, parcelas, dividir);
    if (valores.some((v) => v.lte(0))) return res.status(400).json({ error: "O valor é pequeno demais para tantas parcelas." });
    const grupo = parcelas > 1 ? randomUUID() : null;
    const contas = valores.map((v, i) => ({
      ...resto, valor: v, vencimento: somarMeses(vencimento, i), tenantId: req.tenant.id, criadoPorNome: req.authUserNome,
      ...(grupo ? { grupo, parcela: i + 1, parcelas } : {}),
    }));
    if (grupo) await prisma.lancamento.createMany({ data: contas });
    else await prisma.lancamento.create({ data: contas[0] });
    return res.status(201).json({ criadas: contas.length });
  } catch (erro) { return falhou(res, erro, "Erro ao salvar a conta."); }
});

/** A conta do endereço, se for desta imobiliária; senão já respondeu 404. */
async function minhaConta(req, res) {
  const conta = await prisma.lancamento.findFirst({ where: { id: req.params.id, tenantId: req.tenant.id } });
  if (!conta) res.status(404).json({ error: "Conta não encontrada." });
  return conta;
}

financeiroRouter.put("/:id", async (req, res) => {
  const lido = edicaoSchema.safeParse(req.body || {});
  if (!lido.success) return res.status(400).json({ error: lido.error.issues[0].message });
  try {
    const conta = await minhaConta(req, res);
    if (!conta) return undefined;
    const erro = await vinculoAlheio(req.tenant.id, lido.data);
    if (erro) return res.status(404).json({ error: erro });
    const { vencimento, ...resto } = lido.data;
    await prisma.lancamento.update({ where: { id: conta.id }, data: { ...resto, ...(vencimento ? { vencimento: new Date(vencimento) } : {}) } });
    return res.json({ ok: true });
  } catch (erro) { return falhou(res, erro, "Erro ao salvar a conta."); }
});

/** Dar baixa (`{ pagoEm: "AAAA-MM-DD" }`) ou reabrir (`{ pagoEm: null }`). */
financeiroRouter.post("/:id/baixa", async (req, res) => {
  const lido = z.object({ pagoEm: DIA.nullable() }).safeParse(req.body || {});
  if (!lido.success) return res.status(400).json({ error: "Data inválida." });
  try {
    const conta = await minhaConta(req, res);
    if (!conta) return undefined;
    await prisma.lancamento.update({ where: { id: conta.id }, data: { pagoEm: lido.data.pagoEm ? new Date(lido.data.pagoEm) : null } });
    return res.json({ ok: true });
  } catch (erro) { return falhou(res, erro, "Erro ao dar baixa."); }
});

/** `?grupo=1` leva junto as PRÓXIMAS parcelas em aberto; a paga nunca some. */
financeiroRouter.delete("/:id", async (req, res) => {
  try {
    const conta = await minhaConta(req, res);
    if (!conta) return undefined;
    if (req.query.grupo === "1" && conta.grupo) {
      const { count } = await prisma.lancamento.deleteMany({
        where: { tenantId: req.tenant.id, grupo: conta.grupo, pagoEm: null, vencimento: { gte: conta.vencimento } },
      });
      return res.json({ excluidas: count });
    }
    await prisma.lancamento.delete({ where: { id: conta.id } });
    return res.json({ excluidas: 1 });
  } catch (erro) { return falhou(res, erro, "Erro ao excluir a conta."); }
});
