import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth } from "../middlewares/authMiddleware.js";
import { requireTenant } from "../middlewares/tenantMiddleware.js";
import { requirePermissao } from "../middlewares/permissaoMiddleware.js";
import { requirePlano } from "../middlewares/planoMiddleware.js";
import { CHAVES_DE_RELATORIO, mesDe, metasDoMes, montarRelatorio, podeVerRelatorio } from "../services/relatorios.js";
import { FREQUENCIAS, proximaVez } from "../services/relatoriosAgendados.js";
import { anotarNaTrilha } from "../services/auditoria.js";

export const relatorioRouter = Router();
relatorioRouter.use(requireAuth);
relatorioRouter.use(requireTenant);

const erro500 = (res, onde, erro, mensagem) => {
  console.error(`[relatorios] ${onde}:`, erro);
  return res.status(500).json({ error: mensagem });
};

/* ── Metas ────────────────────────────────────────────────────────────────── */

relatorioRouter.get("/metas", requirePermissao("verRelatorios"), async (req, res) => {
  try {
    return res.json(await metasDoMes(req.tenant.id, mesDe(`${req.query.mes || ""}-01`)));
  } catch (erro) { return erro500(res, "metas", erro, "Erro ao carregar as metas."); }
});

const metaSchema = z.object({
  usuarioId: z.string().min(1),
  mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Mês inválido."),
  // Nulo ou zero tira a meta.
  valor: z.coerce.number().min(0).max(9_999_999_999).nullable(),
});

relatorioRouter.put("/metas", requirePermissao("verPainelGestor"), async (req, res) => {
  const lido = metaSchema.safeParse(req.body || {});
  if (!lido.success) return res.status(400).json({ error: lido.error.issues[0].message });
  try {
    const { usuarioId, valor } = lido.data;
    const [ano, mes] = lido.data.mes.split("-").map(Number);
    const pessoa = await prisma.usuario.findFirst({ where: { id: usuarioId, tenantId: req.tenant.id }, select: { id: true, nome: true } });
    if (!pessoa) return res.status(404).json({ error: "Corretor não encontrado." });
    const chave = { usuarioId_ano_mes: { usuarioId, ano, mes } };
    if (valor) await prisma.metaCorretor.upsert({ where: chave, update: { valor }, create: { tenantId: req.tenant.id, usuarioId, ano, mes, valor } });
    else await prisma.metaCorretor.deleteMany({ where: { usuarioId, ano, mes, tenantId: req.tenant.id } });
    await anotarNaTrilha(prisma, req, { acao: "ALTEROU", entidade: "MetaCorretor", entidadeId: usuarioId, resumo: `${pessoa.nome}, ${String(mes).padStart(2, "0")}/${ano}`, dados: { valor: valor || null } });
    return res.json(await metasDoMes(req.tenant.id, { ano, mes }));
  } catch (erro) { return erro500(res, "gravar meta", erro, "Erro ao salvar a meta."); }
});

/* ── Os envios por e-mail DESTA pessoa ────────────────────────────────────── */

const dosMeus = (req) => ({ usuarioId: req.authUserId, tenantId: req.tenant.id });

relatorioRouter.get("/agendados", async (req, res) => {
  try {
    const agendados = await prisma.relatorioAgendado.findMany({
      where: dosMeus(req), orderBy: { criadoEm: "asc" },
      select: { relatorio: true, frequencia: true, hora: true, ativo: true, proximoEm: true, ultimoEm: true, ultimoErro: true },
    });
    return res.json({ agendados });
  } catch (erro) { return erro500(res, "agendados", erro, "Erro ao carregar os envios."); }
});

const agendaSchema = z.object({ frequencia: z.enum(FREQUENCIAS), hora: z.coerce.number().int().min(0).max(23) });

/* Por e-mail é do Profissional, como o relatório mensal: é o que a tabela de
   planos vende. Ver e baixar é de todo plano. */
relatorioRouter.put("/agendados/:chave", requirePlano(1, "Profissional"), async (req, res) => {
  const { chave } = req.params;
  if (!podeVerRelatorio(chave, req.authCargo)) return res.status(403).json({ error: "Seu cargo não abre este relatório." });
  if (!req.authCargo?.exportarDados) return res.status(403).json({ error: "Seu cargo não pode exportar dados." });
  const lido = agendaSchema.safeParse(req.body || {});
  if (!lido.success) return res.status(400).json({ error: "Escolha a frequência e a hora." });
  try {
    const eu = await prisma.usuario.findUnique({ where: { id: req.authUserId }, select: { email: true } });
    if (!eu?.email) return res.status(400).json({ error: "Cadastre seu e-mail no perfil para receber relatórios." });
    const dados = { ...lido.data, ativo: true, ultimoErro: null, proximoEm: proximaVez(lido.data.frequencia, lido.data.hora) };
    await prisma.relatorioAgendado.upsert({
      where: { usuarioId_relatorio: { usuarioId: req.authUserId, relatorio: chave } },
      update: dados, create: { ...dosMeus(req), relatorio: chave, ...dados },
    });
    return res.json({ ok: true, email: eu.email, proximoEm: dados.proximoEm });
  } catch (erro) { return erro500(res, "agendar", erro, "Erro ao agendar o envio."); }
});

relatorioRouter.delete("/agendados/:chave", async (req, res) => {
  try {
    await prisma.relatorioAgendado.deleteMany({ where: { ...dosMeus(req), relatorio: req.params.chave } });
    return res.status(204).send();
  } catch (erro) { return erro500(res, "cancelar", erro, "Erro ao cancelar o envio."); }
});

/* ── A tabela inteira, para o Excel e o PDF ───────────────────────────────── */

relatorioRouter.get("/:chave/dados", async (req, res) => {
  const { chave } = req.params;
  if (!CHAVES_DE_RELATORIO.includes(chave)) return res.status(404).json({ error: "Relatório não encontrado." });
  if (!podeVerRelatorio(chave, req.authCargo)) return res.status(403).json({ error: "Seu cargo não abre este relatório." });
  if (!req.authCargo?.exportarDados) return res.status(403).json({ error: "Seu cargo não pode exportar dados." });
  try {
    const relatorio = await montarRelatorio(chave, req.tenant, req.query);
    /* Quem levou a base embora é a pergunta que a LGPD faz, e a leitura comum
       não deixa rastro. */
    if (!req.authDemo) {
      await anotarNaTrilha(prisma, req, { acao: "EXPORTOU", entidade: "Relatorio", entidadeId: chave, resumo: relatorio.titulo,
        dados: { linhas: relatorio.linhas.length, formato: req.query.formato === "pdf" ? "pdf" : "excel" } });
    }
    return res.json(relatorio);
  } catch (erro) { return erro500(res, `exportar ${chave}`, erro, "Erro ao montar o relatório."); }
});
