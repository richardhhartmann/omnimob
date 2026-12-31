import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth } from "../middlewares/authMiddleware.js";
import { requireTenant } from "../middlewares/tenantMiddleware.js";
import { requirePermissao } from "../middlewares/permissaoMiddleware.js";
import { avisarCompromisso } from "../services/avisosPorEmail.js";

/* A agenda da equipe. Cada um vê e mexe nos seus; quem gerencia a equipe
   (`verPainelGestor`) vê e marca para todos. */
export const agendaRouter = Router();
agendaRouter.use(requireAuth, requireTenant, requirePermissao("verRelatorios", "gerenciarClientes", "gerenciarImoveis"));

const gestor = (req) => Boolean(req.authCargo?.verPainelGestor);
const alcance = (req) => ({ tenantId: req.tenant.id, ...(gestor(req) ? {} : { usuarioId: req.authUserId }) });

const campos = z.object({
  tipo: z.enum(["VISITA", "REUNIAO", "VISTORIA", "OUTRO"]).default("VISITA"),
  titulo: z.string().trim().min(1, "Dê um título ao compromisso.").max(160),
  inicio: z.coerce.date(), fim: z.coerce.date(),
  status: z.enum(["MARCADO", "REALIZADO", "CANCELADO"]).default("MARCADO"),
  usuarioId: z.string().optional(),
  clienteId: z.string().nullish(), propertyId: z.string().nullish(), leadId: z.string().nullish(),
  observacao: z.string().trim().max(2000).default(""),
  // A pessoa viu o aviso de choque de horário e quer marcar assim mesmo.
  forcar: z.boolean().default(false),
}).refine((c) => c.fim > c.inicio, "O fim precisa ser depois do início.")
  .refine((c) => c.fim - c.inicio <= 24 * 3600_000, "Um compromisso dura no máximo um dia.");

const INCLUDE = {
  usuario: { select: { id: true, nome: true } }, cliente: { select: { id: true, nome: true, telefone: true, whatsapp: true } },
  property: { select: { id: true, title: true, address: true, neighborhood: true, city: true } }, lead: { select: { id: true, name: true, phone: true } },
};
const falhou = (res, erro, mensagem) => { console.error("[agenda]", erro); return res.status(500).json({ error: mensagem }); };

agendaRouter.get("/", async (req, res) => {
  const de = new Date(req.query.de), ate = new Date(req.query.ate);
  if (!(ate > de) || ate - de > 62 * 864e5) return res.status(400).json({ error: "Período inválido." });
  try {
    const pessoa = gestor(req) && typeof req.query.usuarioId === "string" && req.query.usuarioId ? { usuarioId: req.query.usuarioId } : {};
    const [compromissos, equipe] = await Promise.all([
      prisma.compromisso.findMany({ where: { ...alcance(req), ...pessoa, inicio: { lt: ate }, fim: { gt: de } }, include: INCLUDE, orderBy: { inicio: "asc" }, take: 1000 }),
      gestor(req) ? prisma.usuario.findMany({ where: { tenantId: req.tenant.id, ativo: true }, select: { id: true, nome: true }, orderBy: { nome: "asc" } }) : [],
    ]);
    return res.json({ compromissos, equipe });
  } catch (erro) { return falhou(res, erro, "Erro ao carregar a agenda."); }
});

/* Valida o corpo, os vínculos e o choque de horário. Devolve `{ dados }` ou já
   respondeu. */
async function preparar(req, res, atual = null) {
  const lido = campos.safeParse(req.body || {});
  if (!lido.success) { res.status(400).json({ error: lido.error.issues[0].message }); return null; }
  const { forcar, ...dados } = lido.data;
  dados.usuarioId = (gestor(req) && dados.usuarioId) || atual?.usuarioId || req.authUserId;
  const tenantId = req.tenant.id;
  const [pessoa, cliente, imovel, lead, choque] = await Promise.all([
    prisma.usuario.count({ where: { id: dados.usuarioId, tenantId } }),
    dados.clienteId ? prisma.cliente.count({ where: { id: dados.clienteId, tenantId } }) : 1,
    dados.propertyId ? prisma.property.count({ where: { id: dados.propertyId, tenantId } }) : 1,
    dados.leadId ? prisma.propertyLead.count({ where: { id: dados.leadId, tenantId } }) : 1,
    dados.status === "MARCADO" && !forcar
      ? prisma.compromisso.findFirst({ where: { tenantId, usuarioId: dados.usuarioId, status: "MARCADO", inicio: { lt: dados.fim }, fim: { gt: dados.inicio }, ...(atual ? { id: { not: atual.id } } : {}) }, select: { titulo: true, inicio: true, fim: true } })
      : null,
  ]);
  if (!pessoa || !cliente || !imovel || !lead) { res.status(404).json({ error: "Pessoa, cliente, imóvel ou lead não encontrado." }); return null; }
  if (choque) { res.status(409).json({ error: `Já existe um compromisso neste horário: ${choque.titulo}.`, code: "CHOQUE_DE_HORARIO", choque }); return null; }
  return dados;
}

agendaRouter.post("/", async (req, res) => {
  try {
    const dados = await preparar(req, res);
    if (!dados) return undefined;
    const novo = await prisma.compromisso.create({ data: { ...dados, tenantId: req.tenant.id }, include: INCLUDE });
    if (novo.usuarioId !== req.authUserId) avisarCompromisso({ compromisso: novo, quem: req.authUserNome || "Alguém da equipe" });
    return res.status(201).json(novo);
  } catch (erro) { return falhou(res, erro, "Erro ao marcar o compromisso."); }
});

agendaRouter.put("/:id", async (req, res) => {
  try {
    const meu = await prisma.compromisso.findFirst({ where: { id: req.params.id, ...alcance(req) }, select: { id: true, usuarioId: true } });
    if (!meu) return res.status(404).json({ error: "Compromisso não encontrado." });
    const dados = await preparar(req, res, meu);
    if (!dados) return undefined;
    const salvo = await prisma.compromisso.update({ where: { id: meu.id }, data: dados, include: INCLUDE });
    if (salvo.usuarioId !== meu.usuarioId && salvo.usuarioId !== req.authUserId) avisarCompromisso({ compromisso: salvo, quem: req.authUserNome || "Alguém da equipe" });
    return res.json(salvo);
  } catch (erro) { return falhou(res, erro, "Erro ao salvar o compromisso."); }
});

agendaRouter.delete("/:id", async (req, res) => {
  try {
    const meu = await prisma.compromisso.findFirst({ where: { id: req.params.id, ...alcance(req) }, select: { id: true } });
    if (!meu) return res.status(404).json({ error: "Compromisso não encontrado." });
    await prisma.compromisso.delete({ where: { id: meu.id } });
    return res.status(204).send();
  } catch (erro) { return falhou(res, erro, "Erro ao excluir o compromisso."); }
});
