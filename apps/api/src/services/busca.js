import prismaPkg from "@prisma/client";
import { prisma } from "../db.js";
import { CARGO_ADMIN } from "./cargosPadrao.js";
import { FLOW, cargoAlcancaModulo, tenantTemModulo } from "./modulos.js";
import { ROTULO_ESTAGIO } from "./flow/funil.js";

const { Prisma } = prismaPkg;

/* ────────────────────────────────────────────────────────────────────────────
   A BUSCA DO PAINEL (Ctrl+K) — os REGISTROS da imobiliária.

   As TELAS a tela já conhece (saem da barra lateral, com os filtros dela). Aqui
   se procura o que está gravado: imóvel, cliente, lead, negócio, contrato,
   compromisso, conta, pessoa da equipe, cargo e chamado.

   ── UMA CONSULTA SÓ ──

   Um `UNION ALL` com um pedaço por assunto, e não dez consultas: o banco fica
   longe, e dez idas a ele fariam a busca chegar depois de a pessoa desistir.

   ── QUEM VÊ O QUÊ ──

   Cada assunto repete a permissão da rota que o lista (`pode`) e o recorte de
   pessoa quando existe (`so`): a agenda e os chamados são de quem os marcou ou
   abriu. `test/busca.test.js` guarda os dois, e o `tenantId`.

   ── SEM ACENTO, E AS PALAVRAS EM QUALQUER ORDEM ──

   "jose centro" acha o José e "apartamento centro" casa título com bairro. O
   `translate` faz no banco o que o `normalize` faz aqui; a extensão `unaccent`
   pediria uma migração por tão pouco.

   shortcut: lê todas as linhas da imobiliária a cada busca; índice `pg_trgm`
   quando uma conta passar de umas 50 mil.
   ──────────────────────────────────────────────────────────────────────────── */

/** Quantos por assunto. A tela mostra "20+" quando vem um a mais. */
export const TETO = 20;

const COM = "ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑáàâãäéèêëíìîïóòôõöúùûüçñ";
const SEM = "AAAAAEEEEIIIIOOOOOUUUUCNaaaaaeeeeiiiiooooouuuucn";
const cru = Prisma.raw;
const chaoSql = (expressao) => Prisma.sql`lower(translate(${cru(expressao)}, ${COM}, ${SEM}))`;
const chao = (texto) => String(texto ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/* A primeira palavra pode dizer o assunto: "cliente maria", "negócio 42". */
const PALAVRAS = {
  imoveis: ["imovel", "imoveis"], clientes: ["cliente", "clientes"], leads: ["lead", "leads"],
  negocios: ["negocio", "negocios"], contratos: ["contrato", "contratos"], agenda: ["compromisso", "compromissos", "agenda", "visita"],
  financeiro: ["conta", "contas", "lancamento", "financeiro"], usuarios: ["usuario", "usuarios", "corretor", "corretora"],
  cargos: ["cargo", "cargos"], chamados: ["chamado", "chamados"],
};
const VERBOS = new Set(["ver", "abrir", "buscar", "procurar", "mostrar", "visualizar"]);

/** O que a pessoa quis dizer: `{ assunto, frase, termos, digitos }`. */
export function interpretar(texto) {
  let palavras = chao(texto).slice(0, 100).split(/\s+/).map((p) => p.replace(/^#+/, "")).filter(Boolean).slice(0, 8);
  if (palavras.length > 1 && VERBOS.has(palavras[0])) palavras = palavras.slice(1);
  const assunto = palavras.length > 1 ? Object.keys(PALAVRAS).find((a) => PALAVRAS[a].includes(palavras[0])) || null : null;
  if (assunto) palavras = palavras.slice(1);
  const frase = palavras.join(" ");
  /* CPF e telefone vêm com ponto, traço e parêntese, e são gravados de outro
     jeito: a comparação é só pelos algarismos. */
  const digitos = /^[\d\s().+/-]+$/.test(frase) ? frase.replace(/\D/g, "") : "";
  return { assunto, frase, termos: palavras, digitos: digitos.length >= 4 ? digitos : "" };
}

/* Cada assunto: de onde lê, o que compara e o que a tela mostra. Os textos em
   SQL são constantes deste arquivo; o que a pessoa digitou entra sempre como
   parâmetro. */
const cargo = (...chaves) => (q) => chaves.some((k) => q.cargo?.[k]);
const noFlow = (chave) => (q) => tenantTemModulo(q.tenant, FLOW) && cargoAlcancaModulo(q.cargo, FLOW) && Boolean(q.cargo?.[chave]);
const nomeDoCliente = (coluna) => `(SELECT clt_nome FROM tb_cliente WHERE clt_id = ${coluna})`;

const ASSUNTOS = {
  imoveis: {
    pode: cargo("gerenciarImoveis"), tabela: `"Property" t`, dono: `t."tenantId"`, id: "t.id", titulo: "t.title", quando: `t."updatedAt"`,
    texto: `t.title, t."propertyType", t.address, t.neighborhood, t.city, t.state, t.cep, t.prp_matricula, t.origem_externa, t.description`,
    dados: `'tipo', t."propertyType", 'bairro', t.neighborhood, 'cidade', t.city, 'preco', t.price, 'status', t.status,
            'foto', (SELECT i.url FROM "PropertyImage" i WHERE i."propertyId" = t.id ORDER BY i.position LIMIT 1)`,
  },
  clientes: {
    pode: cargo("gerenciarClientes"), tabela: "tb_cliente t", dono: "t.tenant_id", id: "t.clt_id", titulo: "t.clt_nome", quando: "t.updated_at",
    texto: "t.clt_nome, t.clt_email, t.clt_cpf, t.clt_telefone, t.clt_whatsapp", numeros: ["t.clt_cpf", "t.clt_telefone", "t.clt_whatsapp"],
    dados: "'telefone', coalesce(nullif(t.clt_whatsapp, ''), t.clt_telefone), 'email', t.clt_email, 'ativo', t.clt_ativo",
  },
  leads: {
    pode: cargo("verRelatorios"), tabela: `"PropertyLead" t`, dono: `t."tenantId"`, id: "t.id", titulo: "coalesce(nullif(t.name, ''), t.email, t.phone)", quando: `t."createdAt"`,
    texto: "t.name, t.email, t.phone", numeros: ["t.phone"],
    dados: `'estagio', t.estagio, 'imovel', (SELECT title FROM "Property" WHERE id = t."propertyId")`,
  },
  negocios: {
    pode: noFlow("gerenciarNegocios"), tabela: "tb_negocio t", dono: "t.tenant_id", id: "t.neg_id", titulo: "t.neg_titulo", quando: "t.updated_at", codigo: "t.neg_codigo",
    texto: `t.neg_codigo, t.neg_titulo, ${nomeDoCliente("t.neg_comprador_id")}, (SELECT title FROM "Property" WHERE id = t.property_id)`,
    dados: `'codigo', t.neg_codigo, 'estagio', t.neg_estagio, 'comprador', ${nomeDoCliente("t.neg_comprador_id")}`,
  },
  contratos: {
    pode: noFlow("gerenciarContratos"), tabela: "tb_contrato t JOIN tb_negocio n ON n.neg_id = t.neg_id", dono: "t.tenant_id", id: "t.ctr_id", titulo: "t.ctr_titulo", quando: "t.updated_at",
    texto: "t.ctr_titulo, n.neg_codigo, n.neg_titulo", dados: "'negocio', t.neg_id, 'codigo', n.neg_codigo, 'status', t.ctr_status",
  },
  agenda: {
    // A mesma porta e o mesmo recorte de `agendaRoutes`.
    pode: cargo("verRelatorios", "gerenciarClientes", "gerenciarImoveis"),
    so: (q) => (q.cargo?.verPainelGestor ? Prisma.empty : Prisma.sql`AND t."usuarioId" = ${q.usuarioId}`),
    tabela: "tb_compromisso t", dono: `t."tenantId"`, id: "t.id", titulo: "t.titulo", quando: "t.inicio",
    texto: `t.titulo, ${nomeDoCliente(`t."clienteId"`)}, (SELECT title FROM "Property" WHERE id = t."propertyId")`,
    dados: `'inicio', to_char(t.inicio, 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'cliente', ${nomeDoCliente(`t."clienteId"`)}`,
  },
  financeiro: {
    pode: cargo("gerenciarFinanceiro"), tabela: "tb_lancamento t", dono: `t."tenantId"`, id: "t.id", titulo: "t.descricao", quando: "t.vencimento",
    texto: `t.descricao, t.categoria, ${nomeDoCliente(`t."clienteId"`)}`,
    dados: `'tipo', t.tipo, 'valor', t.valor, 'vencimento', t.vencimento, 'pago', t."pagoEm" IS NOT NULL`,
  },
  usuarios: {
    pode: cargo("gerenciarUsuarios"), tabela: "tb_usuario t JOIN tb_cargo c ON c.crg_codigo = t.crg_codigo", dono: "t.tenant_id", id: "t.usu_id", titulo: "t.usu_nome", quando: "t.updated_at",
    texto: "t.usu_nome, t.usu_login, t.usu_email, t.usu_creci, t.usu_whatsapp", numeros: ["t.usu_whatsapp"],
    dados: "'cargo', c.crg_descricao, 'login', t.usu_login, 'ativo', t.usu_ativo, 'foto', t.usu_foto",
  },
  cargos: {
    pode: cargo("gerenciarCargos"), tabela: "tb_cargo t", dono: "t.tenant_id", id: "t.crg_codigo", titulo: "t.crg_descricao", quando: "now()",
    texto: "t.crg_descricao", dados: "'pessoas', (SELECT count(*) FROM tb_usuario u WHERE u.crg_codigo = t.crg_codigo)",
  },
  chamados: {
    // O mesmo recorte de `filtroVisivel`, em `chamadoRoutes`: cada um vê os seus,
    // o Administrador vê os da equipe, e o interno só a Omnimob dentro da conta.
    pode: () => true,
    so: (q) => Prisma.sql`${q.cargo?.descricao === CARGO_ADMIN ? Prisma.empty : Prisma.sql`AND t.usu_id = ${q.usuarioId}`} ${q.suporte ? Prisma.empty : Prisma.sql`AND NOT t.cha_interno`}`,
    tabela: "tb_chamado t", dono: "t.tenant_id", id: "t.cha_numero", titulo: "t.cha_titulo", quando: "t.updated_at", codigo: "t.cha_numero",
    texto: "t.cha_numero, t.cha_titulo, t.cha_descricao", dados: "'status', t.cha_status, 'quem', t.cha_usu_nome",
  },
};

function pedaco(assunto, a, q, { frase, termos, digitos }) {
  const texto = chaoSql(`concat_ws(' ', ${a.texto})`);
  const titulo = chaoSql(a.titulo);
  const todos = Prisma.join(termos.map((t) => Prisma.sql`strpos(${texto}, ${t}) > 0`), " AND ");
  const casa = digitos && a.numeros
    ? Prisma.sql`((${todos}) OR strpos(concat_ws(' ', ${cru(a.numeros.map((c) => `regexp_replace(${c}, '[^0-9]', '', 'g')`).join(", "))}), ${digitos}) > 0)`
    : Prisma.sql`(${todos})`;
  const codigo = a.codigo ? Prisma.sql`WHEN ${cru(a.codigo)}::text = ${frase} THEN 0` : Prisma.empty;
  return Prisma.sql`(
    SELECT ${assunto}::text AS assunto, ${cru(a.id)}::text AS id, ${cru(a.titulo)} AS titulo, jsonb_build_object(${cru(a.dados)}) AS dados,
           CASE ${codigo} WHEN strpos(${titulo}, ${frase}) = 1 THEN 1 WHEN strpos(${titulo}, ${frase}) > 0 THEN 2 ELSE 3 END AS peso,
           ${cru(a.quando)}::timestamp AS quando
      FROM ${cru(a.tabela)}
     WHERE ${cru(a.dono)} = ${q.tenant.id} AND ${casa} ${a.so ? a.so(q) : Prisma.empty}
     ORDER BY peso, quando DESC LIMIT ${TETO + 1})`;
}

/* ── O que a tela mostra ──────────────────────────────────────────────────── */

const reais = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const junta = (...partes) => partes.filter(Boolean).join(" · ");
const NO_FUSO = { timeZone: "America/Sao_Paulo" };
const ESTAGIO_DO_LEAD = { NOVO: "Novo", EM_ATENDIMENTO: "Em atendimento", VISITA: "Visita", PROPOSTA: "Proposta", GANHO: "Ganho", PERDIDO: "Perdido" };
const STATUS_DO_IMOVEL = { DRAFT: "Rascunho", INACTIVE: "Inativo" };
const STATUS_DO_CONTRATO = { RASCUNHO: "Rascunho", ENVIADO: "Enviado", PARCIAL: "Assinado em parte", ASSINADO: "Assinado", CANCELADO: "Cancelado", EXPIRADO: "Expirado", RECUSADO: "Recusado" };
const STATUS_DO_CHAMADO = { ABERTO: "Aberto", EM_ATENDIMENTO: "Em atendimento", AGUARDANDO_CLIENTE: "Aguardando você", RESOLVIDO: "Resolvido" };

/** `[descrição, endereço, foto?, título?]` de cada linha. */
const DESENHO = {
  imoveis: (d, id, titulo, q) => [
    junta(d.tipo, junta(d.bairro, d.cidade).replace(" · ", ", "), reais(d.preco), STATUS_DO_IMOVEL[d.status]),
    // A página do imóvel é de leitura e pede `verRelatorios`; sem ela, a lista filtrada.
    q.cargo?.verRelatorios ? `/imoveis/${id}` : `/imoveis/portfolio?busca=${encodeURIComponent(titulo)}`,
    d.foto,
  ],
  clientes: (d, id) => [junta(d.telefone, d.email, d.ativo ? "" : "Inativo"), `/clientes/${id}`],
  leads: (d, id, titulo) => [junta(ESTAGIO_DO_LEAD[d.estagio], d.imovel), `/relatorios?ver=leads&busca=${encodeURIComponent(titulo)}`],
  negocios: (d, id) => [junta(`Nº ${d.codigo}`, ROTULO_ESTAGIO[d.estagio], d.comprador), `/flow/negocios/${id}`],
  contratos: (d) => [junta(STATUS_DO_CONTRATO[d.status] || d.status, `Negócio nº ${d.codigo}`), `/flow/negocios/${d.negocio}`],
  agenda: (d, id) => {
    const quando = new Date(d.inicio);
    const dia = quando.toLocaleDateString("en-CA", NO_FUSO);
    return [junta(quando.toLocaleString("pt-BR", { ...NO_FUSO, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }), d.cliente), `/agenda?dia=${dia}&id=${id}`];
  },
  financeiro: (d, id, titulo) => [
    junta(d.tipo === "PAGAR" ? "A pagar" : "A receber", reais(d.valor), `vence em ${String(d.vencimento).slice(0, 10).split("-").reverse().join("/")}`, d.pago ? "Paga" : ""),
    `/financeiro?busca=${encodeURIComponent(titulo)}`,
  ],
  usuarios: (d, id) => [junta(d.cargo, d.login, d.ativo ? "" : "Inativo"), `/usuarios/${id}`, d.foto],
  cargos: (d, id) => [`${d.pessoas} ${Number(d.pessoas) === 1 ? "pessoa" : "pessoas"}`, `/cargos/${id}`],
  chamados: (d, id) => [junta(`Nº ${id}`, STATUS_DO_CHAMADO[d.status], d.quem), `/suporte/${id}`],
};

/**
 * @param q `{ tenant, cargo, usuarioId, suporte }` de quem pergunta.
 * @returns `[{ tipo, id, titulo, descricao, href, foto }]`, por assunto e dentro
 *          dele do mais parecido para o menos. Até `TETO + 1` por assunto.
 */
export async function buscarNoPainel(q, texto) {
  const lido = interpretar(texto);
  if (!lido.termos.length) return [];
  const consultas = Object.entries(ASSUNTOS)
    .filter(([nome, a]) => (!lido.assunto || lido.assunto === nome) && a.pode(q))
    .map(([nome, a]) => pedaco(nome, a, q, lido));
  if (!consultas.length) return [];
  const linhas = await prisma.$queryRaw(Prisma.join(consultas, " UNION ALL "));
  return linhas.map(({ assunto, id, titulo, dados }) => {
    const [descricao, href, foto] = DESENHO[assunto](dados, id, titulo || "", q);
    return { tipo: assunto, id, titulo: titulo || "Sem nome", descricao, href, foto: foto || null };
  });
}
