import test, { after } from "node:test";
import assert from "node:assert/strict";
import { prisma, limparRestos, criarImobiliariaDeTeste, apagarImobiliaria, subirApi } from "./helpers.js";
import { catalogoRouter } from "../src/routes/catalogoRoutes.js";
import { financeiroRouter } from "../src/routes/financeiroRoutes.js";
import { leadRouter } from "../src/routes/leadRoutes.js";
import { propertyRouter } from "../src/routes/propertyRoutes.js";
import { publicRouter } from "../src/routes/publicRoutes.js";
import { area, importarImoveis } from "../src/services/importacaoService.js";

/* Os catálogos do imóvel que a imobiliária edita, e o que cada mudança arrasta:
   a base do contrato vai para os portais, a área excluída sai dos tipos de
   imóvel, o grupo renomeado continua nos atributos. */

let A, B, a, b;
const imovel = (extra = {}) => ({
  title: "Casa com quintal", description: "Uma casa ampla.", price: 3000, address: "Rua das Flores, 10", neighborhood: "Centro",
  city: "Santos", state: "SP", bedrooms: 2, parkingSpots: 1, suites: 0, squareFootage: 80, publicarPortais: false, ...extra,
});
const catalogos = async (quem = a) => (await quem.get("/api/catalogos")).json;
const criar = (corpo, quem = a) => quem.post("/api/catalogos", corpo);
let api;

test.before(async () => {
  await limparRestos();
  A = await criarImobiliariaDeTeste();
  B = await criarImobiliariaDeTeste();
  await prisma.cargo.updateMany({ where: { tenantId: { in: [A.tenant.id, B.tenant.id] } }, data: { gerenciarFinanceiro: true } });
  api = await subirApi({
    "/api/catalogos": catalogoRouter, "/api/properties": propertyRouter, "/api/leads": leadRouter,
    "/api/financeiro": financeiroRouter, "/public": publicRouter,
  });
  a = api.comoTenant(A);
  b = api.comoTenant(B);
});

after(async () => {
  await api?.fechar?.();
  if (A) await apagarImobiliaria(A.tenant.id);
  if (B) await apagarImobiliaria(B.tenant.id);
  await limparRestos();
  await prisma.$disconnect();
});

test("a primeira leitura semeia os de fábrica, respeita o que estava desmarcado e liga os imóveis antigos", async () => {
  await prisma.tenant.update({ where: { id: A.tenant.id }, data: { tiposContrato: ["VENDA", "LOCACAO"] } });
  const antigo = await prisma.property.create({
    data: { tenantId: A.tenant.id, title: "Antigo", description: "", price: 1, address: "x", tipoContrato: "LOCACAO" },
  });
  // Duas telas abrindo juntas não podem semear em dobro.
  const [c] = await Promise.all([catalogos(), catalogos()]);
  assert.deepEqual(c.contratos.map((x) => [x.nome, x.ativo]), [["Venda", true], ["Locação", true], ["Permuta", false], ["Built to Suit", false]]);
  assert.equal(c.areas.length, 4);
  const depois = await prisma.property.findUnique({ where: { id: antigo.id } });
  assert.equal(depois.contratoId, c.contratos[1].id);
  assert.equal(depois.updatedAt.getTime(), antigo.updatedAt.getTime(), "ligar o catálogo não é editar o imóvel");
  assert.equal((await catalogos()).contratos[1].emUso, 1);
  await prisma.property.delete({ where: { id: antigo.id } });
});

test("o tipo de contrato criado vale no imóvel, e os portais recebem a base dele", async () => {
  assert.equal((await criar({ tipo: "CONTRATO", nome: "Temporada" })).status, 400, "sem base o portal não saberia o que é");
  const novo = await criar({ tipo: "CONTRATO", nome: "Temporada", base: "LOCACAO", cor: "#112233" });
  assert.equal(novo.status, 201);
  assert.equal((await criar({ tipo: "CONTRATO", nome: "temporada", base: "VENDA" })).status, 409);

  const casa = await a.post("/api/properties", imovel({ contratoId: novo.json.id, status: "ACTIVE" }));
  assert.equal(casa.status, 201, JSON.stringify(casa.json));
  assert.equal(casa.json.tipoContrato, "LOCACAO");
  assert.equal(casa.json.contrato.nome, "Temporada");
  const publica = await a.get(`/public/${A.tenant.slug}/properties/${casa.json.id}`);
  assert.equal(publica.json.property.contrato.nome, "Temporada");

  // Trocar a base leva o imóvel junto.
  assert.equal((await a.put(`/api/catalogos/${novo.json.id}`, { base: "VENDA" })).status, 200);
  assert.equal((await prisma.property.findUnique({ where: { id: casa.json.id } })).tipoContrato, "VENDA");

  const recusado = await a.del(`/api/catalogos/${novo.json.id}`);
  assert.equal(recusado.status, 409);
  assert.match(recusado.json.error, /1 imóvel usa/);

  // Desmarcado: o imóvel que já estava nele continua editável; outro não entra.
  await a.put(`/api/catalogos/${novo.json.id}`, { ativo: false });
  assert.equal((await a.put(`/api/properties/${casa.json.id}`, { contratoId: novo.json.id, price: 10 })).status, 200);
  assert.equal((await a.post("/api/properties", imovel({ contratoId: novo.json.id }))).status, 400);

  const filtrada = await a.get(`/api/properties?contrato=${novo.json.id}`);
  assert.equal(filtrada.json.total, 1);

  await a.del(`/api/properties/${casa.json.id}`);
  assert.equal((await a.del(`/api/catalogos/${novo.json.id}`)).status, 204);
});

test("sempre sobra um tipo de contrato marcado", async () => {
  const { contratos } = await catalogos();
  const [venda, locacao] = contratos;
  assert.equal((await a.put(`/api/catalogos/${locacao.id}`, { ativo: false })).status, 200);
  assert.equal((await a.put(`/api/catalogos/${venda.id}`, { ativo: false })).status, 400);
  assert.equal((await a.del(`/api/catalogos/${venda.id}`)).status, 400);
  await a.put(`/api/catalogos/${locacao.id}`, { ativo: true });
});

test("campo de área criado guarda valor no imóvel, e excluído sai dos tipos de imóvel", async () => {
  const { json: varanda } = await criar({ tipo: "AREA", nome: "Área da varanda" });
  await a.put(`/api/properties/tipos/${A.tipo.id}`, { areaFields: ["areaTotal", varanda.chave] });
  const casa = await a.post("/api/properties", imovel({ areasExtras: { [varanda.chave]: 12.5, inventada: 9 }, tipoContrato: "VENDA", status: "ACTIVE" }));
  assert.deepEqual(casa.json.areasExtras, { [varanda.chave]: 12.5 }, "chave fora do catálogo não entra");

  const publica = await a.get(`/public/${A.tenant.slug}/properties/${casa.json.id}`);
  assert.ok(publica.json.camposArea.some((c) => c.nome === "Área da varanda"));

  assert.equal((await catalogos()).areas.find((x) => x.id === varanda.id).emUso, 1);
  assert.equal((await a.del(`/api/catalogos/${varanda.id}`)).status, 204);
  assert.deepEqual((await prisma.tipoImovel.findUnique({ where: { id: A.tipo.id } })).areaFields, ["areaTotal"]);
});

test("grupo nasce vazio ou pelo atributo, e renomear e excluir alcançam os atributos", async () => {
  await criar({ tipo: "GRUPO", nome: "Segurança" });
  const { json: atributo } = await a.post(`/api/properties/tipos/${A.tipo.id}/atributos`, { descricao: "Mar", grupo: " Vista " });
  const { grupos } = await catalogos();
  const vista = grupos.find((g) => g.nome === "Vista");
  assert.equal(vista.emUso, 1);
  assert.equal(grupos.find((g) => g.nome === "Segurança").emUso, 0);

  const grupoDoAtributo = async () => (await prisma.modeloAtributo.findUnique({ where: { id: atributo.id } })).grupo;
  await a.put(`/api/catalogos/${vista.id}`, { nome: "Vista da janela" });
  assert.equal(await grupoDoAtributo(), "Vista da janela");
  await a.del(`/api/catalogos/${vista.id}`);
  assert.equal(await grupoDoAtributo(), null);
  assert.ok(!(await catalogos()).grupos.some((g) => /Vista/.test(g.nome)), "excluído não volta na leitura seguinte");
});

test("B não vê, não edita e não usa o catálogo da A", async () => {
  const { json: daA } = await criar({ tipo: "CONTRATO", nome: "Só da A", base: "VENDA" });
  assert.ok(!(await catalogos(b)).contratos.some((c) => c.nome === "Só da A"));
  assert.equal((await b.put(`/api/catalogos/${daA.id}`, { nome: "roubado" })).status, 404);
  assert.equal((await b.del(`/api/catalogos/${daA.id}`)).status, 404);
  assert.equal((await b.post("/api/properties", imovel({ contratoId: daA.id }))).status, 400);
});

test("lead cadastrado à mão: com dono, histórico e só em imóvel da casa", async () => {
  const novo = (tenantId) => prisma.property.create({ data: { tenantId, title: "Casa", description: "", price: 1, address: "x" } });
  const [daA, daB] = await Promise.all([novo(A.tenant.id), novo(B.tenant.id)]);
  assert.equal((await a.post("/api/leads", { propertyId: daA.id })).status, 400, "sem nenhum contato");
  assert.equal((await a.post("/api/leads", { nome: "Ana", propertyId: daB.id })).status, 400);
  const r = await a.post("/api/leads", { nome: "Ana", telefone: "13 99999-0000", propertyId: daA.id });
  assert.equal(r.status, 201, JSON.stringify(r.json));
  assert.equal(r.json.source, "manual");
  assert.equal(await prisma.leadEvento.count({ where: { leadId: r.json.id, tipo: "CRIADO" } }), 1);
  assert.equal((await prisma.property.findUnique({ where: { id: daA.id } })).leadCount, 1);
});

test("categoria do financeiro renomeada não mexe na da outra imobiliária", async () => {
  const conta = (quem) => quem.post("/api/financeiro", { tipo: "PAGAR", descricao: "Luz", categoria: "Contas", valor: 10, vencimento: "2027-01-31" });
  await conta(a); await conta(b);
  assert.equal((await a.put("/api/financeiro/categorias", { de: "Contas", para: "Escritório" })).json.alteradas, 1);
  assert.deepEqual((await b.get("/api/financeiro")).json.categorias, ["Contas"]);
});

test("a importação traz contrato, vagas e áreas, e a releitura não apaga o que foi digitado", async () => {
  assert.deepEqual([area("62.5"), area("1.250"), area("62,5"), area(""), area("0")], [62.5, 1250, 62.5, null, null]);

  const linha = { origemExterna: "zz-1", title: "Apê", price: "2500", tipoContrato: "LOCACAO", parkingSpots: "2", suites: "1", banheiros: "", areaPrivativa: "62.5", cep: "11000-000" };
  await importarImoveis(A.tenant.id, [linha]);
  const ler = () => prisma.property.findFirst({ where: { tenantId: A.tenant.id, origemExterna: "zz-1" }, include: { contrato: true } });
  let p = await ler();
  assert.deepEqual([p.tipoContrato, p.contrato.nome, p.parkingSpots, p.suites, p.areaPrivativa, p.squareFootage, p.cep],
    ["LOCACAO", "Locação", 2, 1, 62.5, 62.5, "11000-000"]);

  const soDaA = (await catalogos()).contratos.find((c) => c.nome === "Só da A");
  await a.put(`/api/properties/${p.id}`, { contratoId: soDaA.id, banheiros: 3 });
  await importarImoveis(A.tenant.id, [linha]);
  p = await ler();
  assert.equal(p.contrato.nome, "Só da A");
  assert.equal(p.banheiros, 3);
});
