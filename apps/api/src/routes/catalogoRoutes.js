import { randomBytes } from "node:crypto";
import { Router } from "express";
import prismaPkg from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth } from "../middlewares/authMiddleware.js";
import { requirePermissao } from "../middlewares/permissaoMiddleware.js";
import { requireTenant } from "../middlewares/tenantMiddleware.js";
import { catalogosDoTenant } from "../services/catalogosDoImovel.js";

const { TipoCatalogo, TipoContrato } = prismaPkg;

/* Tipos de contrato, campos de área e grupos de atributos do cadastro de imóvel. */
export const catalogoRouter = Router();
catalogoRouter.use(requireTenant, requireAuth);
const requireImoveis = requirePermissao("gerenciarImoveis");

const campos = {
  nome: z.string().trim().min(1, "Dê um nome.").max(60, "O nome passa de 60 letras."),
  descricao: z.string().trim().max(160, "A descrição passa de 160 letras."),
  cor: z.string().regex(/^#[0-9a-f]{6}$/i, "Cor inválida."),
  base: z.nativeEnum(TipoContrato, { errorMap: () => ({ message: "Escolha como os portais enxergam este tipo." }) }),
  ativo: z.boolean(),
};
const edicao = z.object(campos).partial();

const falhou = (res, erro, mensagem) => { console.error("[catalogos]", erro); return res.status(500).json({ error: mensagem }); };

/* Sem diferença entre maiúscula e minúscula: "Lazer" e "lazer" na mesma lista é erro de digitação. */
const nomeRepetido = (tenantId, tipo, nome, id = 0) =>
  prisma.itemCatalogo.count({ where: { tenantId, tipo, id: { not: id }, nome: { equals: nome, mode: "insensitive" } } });
const REPETIDO = { error: "Já existe um item com este nome." };

/** O item do endereço, se for desta imobiliária; senão já respondeu 404. */
async function meuItem(req, res) {
  const id = Number(req.params.id);
  const item = Number.isInteger(id) ? await prisma.itemCatalogo.findFirst({ where: { id, tenantId: req.tenant.id } }) : null;
  if (!item) res.status(404).json({ error: "Item não encontrado." });
  return item;
}

const outrosAtivos = (item) =>
  prisma.itemCatalogo.count({ where: { tenantId: item.tenantId, tipo: "CONTRATO", ativo: true, id: { not: item.id } } });

catalogoRouter.get("/", async (req, res) => {
  try {
    return res.json(await catalogosDoTenant(req.tenant.id));
  } catch (erro) { return falhou(res, erro, "Erro ao carregar os catálogos."); }
});

catalogoRouter.post("/", requireImoveis, async (req, res) => {
  const lido = edicao.extend({ tipo: z.nativeEnum(TipoCatalogo), nome: campos.nome }).safeParse(req.body || {});
  if (!lido.success) return res.status(400).json({ error: lido.error.issues[0].message });
  const { tipo, nome, descricao, cor, base, ativo } = lido.data;
  if (tipo === "CONTRATO" && !base) return res.status(400).json({ error: "Escolha como os portais enxergam este tipo." });
  try {
    // Lê antes de criar: numa conta nova, os de fábrica precisam nascer primeiro.
    await catalogosDoTenant(req.tenant.id);
    if (await nomeRepetido(req.tenant.id, tipo, nome)) return res.status(409).json(REPETIDO);
    const item = await prisma.itemCatalogo.create({
      data: {
        tenantId: req.tenant.id, tipo, nome,
        ...(tipo === "CONTRATO" ? { descricao, cor, base, ativo } : {}),
        ...(tipo === "AREA" ? { chave: `x_${randomBytes(6).toString("hex")}` } : {}),
      },
    });
    return res.status(201).json(item);
  } catch (erro) {
    if (erro.code === "P2002") return res.status(409).json(REPETIDO);
    return falhou(res, erro, "Erro ao criar.");
  }
});

catalogoRouter.put("/:id", requireImoveis, async (req, res) => {
  const lido = edicao.safeParse(req.body || {});
  if (!lido.success) return res.status(400).json({ error: lido.error.issues[0].message });
  try {
    const item = await meuItem(req, res);
    if (!item) return undefined;
    const { nome = item.nome, ...resto } = lido.data;
    const contrato = item.tipo === "CONTRATO" ? resto : {};
    if (nome !== item.nome && await nomeRepetido(req.tenant.id, item.tipo, nome, item.id)) return res.status(409).json(REPETIDO);
    if (item.ativo && contrato.ativo === false && !(await outrosAtivos(item))) {
      return res.status(400).json({ error: "Mantenha ao menos um tipo de contrato marcado." });
    }
    const where = { tenantId: req.tenant.id };
    const [salvo] = await prisma.$transaction([
      prisma.itemCatalogo.update({ where: { id: item.id }, data: { nome, ...contrato } }),
      // O grupo é guardado pelo nome no atributo, e a base, copiada no imóvel.
      ...(item.tipo === "GRUPO" && nome !== item.nome
        ? [prisma.modeloAtributo.updateMany({ where: { grupo: item.nome, tipo: where }, data: { grupo: nome } })] : []),
      ...(contrato.base && contrato.base !== item.base
        ? [prisma.property.updateMany({ where: { ...where, contratoId: item.id }, data: { tipoContrato: contrato.base } })] : []),
    ]);
    return res.json(salvo);
  } catch (erro) {
    if (erro.code === "P2002") return res.status(409).json(REPETIDO);
    return falhou(res, erro, "Erro ao salvar.");
  }
});

catalogoRouter.delete("/:id", requireImoveis, async (req, res) => {
  try {
    const item = await meuItem(req, res);
    if (!item) return undefined;
    const tenantId = req.tenant.id;
    const antes = [];

    if (item.tipo === "CONTRATO") {
      const imoveis = await prisma.property.count({ where: { tenantId, contratoId: item.id } });
      if (imoveis) {
        return res.status(409).json({
          error: `${imoveis} ${imoveis === 1 ? "imóvel usa" : "imóveis usam"} este tipo. Troque o tipo deles ou desmarque para tirar do cadastro.`,
        });
      }
      if (item.ativo && !(await outrosAtivos(item))) return res.status(400).json({ error: "Mantenha ao menos um tipo de contrato marcado." });
    }
    if (item.tipo === "AREA") {
      if (await prisma.itemCatalogo.count({ where: { tenantId, tipo: "AREA" } }) <= 1) {
        return res.status(400).json({ error: "Mantenha ao menos um campo de área." });
      }
      const tipos = await prisma.tipoImovel.findMany({ where: { tenantId }, select: { id: true, areaFields: true } });
      for (const t of tipos.filter((t) => Array.isArray(t.areaFields) && t.areaFields.includes(item.chave))) {
        antes.push(prisma.tipoImovel.update({ where: { id: t.id }, data: { areaFields: t.areaFields.filter((k) => k !== item.chave) } }));
      }
    }
    if (item.tipo === "GRUPO") {
      antes.push(prisma.modeloAtributo.updateMany({ where: { grupo: item.nome, tipo: { tenantId } }, data: { grupo: null } }));
    }

    await prisma.$transaction([...antes, prisma.itemCatalogo.delete({ where: { id: item.id } })]);
    return res.status(204).send();
  } catch (erro) { return falhou(res, erro, "Erro ao excluir."); }
});
