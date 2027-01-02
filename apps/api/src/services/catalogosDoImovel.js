import { prisma } from "../db.js";

/* Os catálogos do cadastro de imóvel que a imobiliária edita: tipos de
   contrato, campos de área e grupos de atributos.

   `Property.tipoContrato` (o enum) continua sendo o que os portais, o cruzamento
   e o "/mês" leem. O tipo criado pela imobiliária aponta para um dos quatro, a
   `base`: "Temporada" é nome e cor nossos, e uma locação para o ZAP. */

const CONTRATOS_DE_FABRICA = [
  { chave: "VENDA", nome: "Venda", descricao: "Transferência de propriedade", cor: "#10b981" },
  { chave: "LOCACAO", nome: "Locação", descricao: "Aluguel do imóvel", cor: "#6366f1" },
  { chave: "PERMUTA", nome: "Permuta", descricao: "Troca de bens", cor: "#d4af37" },
  { chave: "BUILT_TO_SUIT", nome: "Built to Suit", descricao: "Construção sob medida para locação comercial", cor: "#f472b6" },
];

/* As quatro que são coluna de `Property` e vão para os portais. */
const AREAS_DE_FABRICA = [
  { chave: "areaTerreno", nome: "Área do terreno" },
  { chave: "areaConstruida", nome: "Área construída" },
  { chave: "areaPrivativa", nome: "Área privativa" },
  { chave: "areaTotal", nome: "Área total" },
];
const COLUNAS_DE_AREA = AREAS_DE_FABRICA.map((a) => a.chave);

/* Semeia o que falta e liga os imóveis antigos ao tipo de contrato deles. Em SQL
   puro para não entrar na trilha de auditoria nem mexer no `updatedAt` do imóvel. */
async function garantirCatalogos(tenantId) {
  await Promise.all([
    prisma.$executeRaw`
      INSERT INTO tb_item_catalogo (tenant_id, cat_tipo, cat_chave, cat_nome, cat_descricao, cat_cor, cat_base, cat_ativo)
      SELECT t.id, 'CONTRATO', v.chave, v.nome, v.descricao, v.cor, v.chave::"TipoContrato",
             cardinality(t.tipos_contrato) = 0 OR v.chave::"TipoContrato" = ANY(t.tipos_contrato)
      FROM tb_tenants t, jsonb_to_recordset(${JSON.stringify(CONTRATOS_DE_FABRICA)}::jsonb) AS v(chave text, nome text, descricao text, cor text)
      WHERE t.id = ${tenantId} AND NOT EXISTS (SELECT 1 FROM tb_item_catalogo c WHERE c.tenant_id = t.id AND c.cat_tipo = 'CONTRATO')
      ON CONFLICT DO NOTHING`,
    prisma.$executeRaw`
      INSERT INTO tb_item_catalogo (tenant_id, cat_tipo, cat_chave, cat_nome)
      SELECT t.id, 'AREA', v.chave, v.nome
      FROM tb_tenants t, jsonb_to_recordset(${JSON.stringify(AREAS_DE_FABRICA)}::jsonb) AS v(chave text, nome text)
      WHERE t.id = ${tenantId} AND NOT EXISTS (SELECT 1 FROM tb_item_catalogo c WHERE c.tenant_id = t.id AND c.cat_tipo = 'AREA')
      ON CONFLICT DO NOTHING`,
    // Grupo nasce também no atributo (modelos de fábrica, importação): a lista acompanha o que está em uso.
    prisma.$executeRaw`
      INSERT INTO tb_item_catalogo (tenant_id, cat_tipo, cat_nome)
      SELECT DISTINCT t.tenant_id, 'GRUPO'::"TipoCatalogo", a.atr_grupo
      FROM tb_modelo_atributo a JOIN tb_tipo_imovel t ON t.tip_id = a.tip_id
      WHERE t.tenant_id = ${tenantId} AND a.atr_grupo <> ''
      ON CONFLICT DO NOTHING`,
  ]);
  await prisma.$executeRaw`
    UPDATE "Property" p SET prp_contrato_id = c.cat_id FROM tb_item_catalogo c
    WHERE p."tenantId" = ${tenantId} AND p.prp_contrato_id IS NULL
      AND c.tenant_id = p."tenantId" AND c.cat_tipo = 'CONTRATO' AND c.cat_chave = p.tipo_contrato::text`;
}

/** Os tipos de contrato da imobiliária, semeados na primeira leitura. */
export async function contratosDoTenant(tenantId) {
  const buscar = () => prisma.itemCatalogo.findMany({ where: { tenantId, tipo: "CONTRATO" }, orderBy: { id: "asc" } });
  const contratos = await buscar();
  if (contratos.length) return contratos;
  await garantirCatalogos(tenantId);
  return buscar();
}

/** O tipo que representa uma base: o de fábrica, ou o primeiro criado sobre ela. */
export function contratoDaBase(contratos, base) {
  return contratos.find((c) => c.chave === base) || contratos.find((c) => c.base === base) || null;
}

/** Os três catálogos, cada item com quantos registros o usam. */
export async function catalogosDoTenant(tenantId) {
  await garantirCatalogos(tenantId);
  const [itens, porContrato, tipos] = await Promise.all([
    prisma.itemCatalogo.findMany({ where: { tenantId }, orderBy: { id: "asc" } }),
    prisma.property.groupBy({ by: ["contratoId"], where: { tenantId }, _count: { _all: true } }),
    prisma.tipoImovel.findMany({ where: { tenantId }, select: { areaFields: true, atributos: { select: { grupo: true } } } }),
  ]);
  const doTipo = (tipo) => itens.filter((i) => i.tipo === tipo);
  const grupos = tipos.flatMap((t) => t.atributos.map((a) => a.grupo));
  return {
    contratos: doTipo("CONTRATO").map(({ id, chave, nome, descricao, cor, base, ativo }) => ({
      id, chave, nome, descricao, cor, base, ativo,
      emUso: porContrato.find((g) => g.contratoId === id)?._count._all ?? 0,
    })),
    areas: doTipo("AREA").map(({ id, chave, nome }) => ({
      id, chave, nome, nosPortais: COLUNAS_DE_AREA.includes(chave),
      emUso: tipos.filter((t) => Array.isArray(t.areaFields) && t.areaFields.includes(chave)).length,
    })),
    grupos: doTipo("GRUPO")
      .map(({ id, nome }) => ({ id, nome, emUso: grupos.filter((g) => g === nome).length }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
  };
}

/**
 * O tipo de contrato que o cadastro vai gravar, a partir do que veio no corpo.
 * O desmarcado só vale para o imóvel que já estava nele.
 *
 * @returns {{dados?: object, erro?: string}}
 */
export async function contratoParaGravar(tenantId, { contratoId, tipoContrato }, atual = null) {
  if (contratoId === undefined && tipoContrato === undefined) return { dados: {} };
  if (contratoId == null && tipoContrato == null) return { dados: { contratoId: null, tipoContrato: null } };
  // Quem manda só a base (rascunho antigo) e não a mudou fica no tipo em que estava.
  if (contratoId == null && atual?.tipoContrato === tipoContrato) return { dados: {} };

  const contratos = await contratosDoTenant(tenantId);
  const escolhido = contratoId != null
    ? contratos.find((c) => c.id === contratoId)
    : contratoDaBase(contratos.filter((c) => c.ativo), tipoContrato);
  if (!escolhido || (!escolhido.ativo && escolhido.id !== atual?.contratoId)) {
    return { erro: "Este tipo de contrato não está habilitado para a sua imobiliária." };
  }
  return { dados: { contratoId: escolhido.id, tipoContrato: escolhido.base } };
}

/** Só as áreas que a imobiliária criou e que têm valor; o resto do corpo é descartado. */
export async function areasParaGravar(tenantId, areasExtras) {
  const entradas = Object.entries(areasExtras || {}).filter(([, v]) => v > 0);
  if (!entradas.length) return {};
  const areas = await prisma.itemCatalogo.findMany({
    where: { tenantId, tipo: "AREA", chave: { in: entradas.map(([k]) => k), notIn: COLUNAS_DE_AREA } },
    select: { chave: true },
  });
  return Object.fromEntries(entradas.filter(([k]) => areas.some((a) => a.chave === k)));
}

/** Nome de cada campo de área, para a página pública. Vazio = os nomes de fábrica. */
export function nomesDasAreas(tenantId) {
  return prisma.itemCatalogo.findMany({
    where: { tenantId, tipo: "AREA" }, orderBy: { id: "asc" }, select: { chave: true, nome: true },
  });
}
