import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { prisma, limparRestos, criarImobiliariaDeTeste, apagarImobiliaria, subirApi } from "./helpers.js";
import { propertyRouter } from "../src/routes/propertyRoutes.js";
import { leadRouter } from "../src/routes/leadRoutes.js";
import { tenantRouter } from "../src/routes/tenantRoutes.js";
import { socialRouter } from "../src/routes/socialRoutes.js";

/* ── O que esta suíte guarda ─────────────────────────────────────────────────

   As listas do painel perdiam registros EM SILÊNCIO: o portfólio carregava os 50
   imóveis mais novos e a busca filtrava só esses, então o 51º "não existia". O
   mesmo com o 101º lead. Aqui a base passa do tamanho da página de propósito.

   E a porta das rotas de imóvel: `requireTenant` confere o token mas não relê a
   pessoa, e por isso a foto do imóvel aceitava a sessão de demonstração, o
   usuário desativado e o cargo sem permissão.
   ────────────────────────────────────────────────────────────────────────── */

let A, B, api, comoA, comoB, antigo;

test.before(async () => {
  await limparRestos();
  A = await criarImobiliariaDeTeste();
  B = await criarImobiliariaDeTeste();
  api = await subirApi({
    "/api/properties": propertyRouter, "/api/leads": leadRouter,
    "/api/tenants": tenantRouter, "/api/social": socialRouter,
  });
  comoA = api.comoTenant(A);
  comoB = api.comoTenant(B);

  const base = { tenantId: A.tenant.id, tipoImovelId: A.tipo.id, description: "", address: "Rua A", status: "ACTIVE" };
  antigo = await prisma.property.create({
    data: { ...base, title: "Cobertura do Farol", propertyType: "Cobertura", city: "Torres", price: 900000, bedrooms: 4, createdAt: new Date("2020-01-01") },
  });
  // Todos no MESMO instante, como numa importação: é o empate que embaralhava páginas.
  const agora = new Date();
  await prisma.property.createMany({
    data: Array.from({ length: 119 }, (_, i) => ({
      ...base, title: `Casa ${i}`, propertyType: "Casa", city: "Pelotas", price: 100000 + i, bedrooms: 2, createdAt: agora,
      status: i < 20 ? "INACTIVE" : "ACTIVE",
    })),
  });
  await prisma.property.create({
    data: { ...base, tenantId: B.tenant.id, tipoImovelId: B.tipo.id, title: "Cobertura do Farol da B", propertyType: "Cobertura", city: "Natal", price: 1 },
  });
  await prisma.propertyLead.createMany({
    data: Array.from({ length: 109 }, (_, i) => ({ tenantId: A.tenant.id, propertyId: antigo.id, name: `Lead ${i}`, phone: i % 2 ? "53999990000" : null })),
  });
  await prisma.propertyLead.create({
    data: { tenantId: A.tenant.id, propertyId: antigo.id, name: "Dona Quitéria", email: "quiteria@exemplo.test", createdAt: new Date("2020-01-01") },
  });
});

after(async () => {
  await api?.fechar?.();
  await apagarImobiliaria(A?.tenant.id);
  await apagarImobiliaria(B?.tenant.id);
  await prisma.$disconnect();
});

test("imóveis: a busca e os filtros alcançam o que não está na primeira página", async () => {
  const achou = await comoA.get("/api/properties?limit=24&busca=farol");
  assert.equal(achou.json.total, 1, "o imóvel mais antigo é encontrado, e o da B não");
  assert.equal(achou.json.properties[0].id, antigo.id);

  const caros = await comoA.get("/api/properties?precoMin=500000&quartos=3&cidade=Torres&tipo=Cobertura");
  assert.deepEqual(caros.json.properties.map((p) => p.id), [antigo.id]);
  assert.equal((await comoA.get("/api/properties?precoMax=100009")).json.total, 10);
  assert.equal((await comoA.get("/api/properties?status=ACTIVE&limit=1")).json.total, 100);
});

test("imóveis: percorrer as páginas traz cada um uma vez, mesmo com datas iguais", async () => {
  const ids = [];
  for (let p = 1; p <= 5; p += 1) {
    ids.push(...(await comoA.get(`/api/properties?limit=24&page=${p}`)).json.properties.map((x) => x.id));
  }
  assert.equal(ids.length, 120);
  assert.equal(new Set(ids).size, 120);
});

test("imóveis: o seletor recebe o acervo inteiro e os filtros são da casa", async () => {
  assert.equal((await comoA.get("/api/properties/opcoes")).json.properties.length, 120);
  assert.equal((await comoB.get("/api/properties/opcoes")).json.properties.length, 1);
  const { contratos, ...filtros } = (await comoA.get("/api/properties/filtros")).json;
  assert.deepEqual(filtros, { cidades: ["Pelotas", "Torres"], tipos: ["Casa", "Cobertura"] });
  assert.deepEqual(contratos.map((c) => c.nome).sort(), ["Built to Suit", "Locação", "Permuta", "Venda"]);
});

test("leads: busca, contato e contadores varrem a base inteira", async () => {
  const r = await comoA.get("/api/leads?limit=8&busca=quit%C3%A9ria");
  assert.equal(r.json.total, 1);
  assert.equal(r.json.leads[0].name, "Dona Quitéria");
  assert.equal(r.json.comWhatsapp, 54, "contador da casa, e não da página");
  assert.equal(r.json.recentes, 109);
  assert.deepEqual(r.json.imoveis, [{ id: antigo.id, title: "Cobertura do Farol" }]);
  assert.equal((await comoA.get("/api/leads?contato=whatsapp")).json.total, 54);
  assert.equal((await comoA.get("/api/leads?contato=email")).json.total, 1);
  assert.equal((await comoA.get("/api/leads?ordem=antigos&limit=1")).json.leads[0].name, "Dona Quitéria");
  assert.equal((await comoB.get("/api/leads?busca=quit")).json.total, 0);
});

test("leads: 'parados' não apaga o estágio escolhido", async () => {
  assert.equal((await comoA.get("/api/leads?parados=1")).json.total, 1);
  assert.equal((await comoA.get("/api/leads?parados=1&estagio=PROPOSTA")).json.total, 0);
});

test("a porta: demonstração não escreve foto, desativado não lê, cargo sem permissão não mexe", async () => {
  const assinar = (extra) => jwt.sign(
    { userId: A.usuario.id, tenantId: A.tenant.id, ...extra }, process.env.JWT_SECRET || "omnimob-dev-secret", { expiresIn: "5m" },
  );
  const demo = api.comoTenant({ slug: A.slug, token: assinar({ escopo: "demo" }) });
  const foto = await demo.post(`/api/properties/${antigo.id}/images`, { url: "https://exemplo.test/x.jpg" });
  assert.equal(foto.status, 403);
  assert.equal(foto.json.code, "SOMENTE_DEMO");
  assert.equal((await demo.get("/api/social/oauth/url")).status, 403, "ligar o Facebook começa num GET, mas é escrita");

  const semPermissao = await prisma.cargo.create({ data: { tenantId: A.tenant.id, descricao: "Só olha", acessarPainel: true } });
  const pessoa = await prisma.usuario.create({
    data: { tenantId: A.tenant.id, cargoCodigo: semPermissao.id, nome: "Olheiro", login: `olho-${A.slug}`, senha: "x" },
  });
  const olheiro = api.comoTenant({ slug: A.slug, token: assinar({ userId: pessoa.id }) });
  assert.equal((await olheiro.post(`/api/properties/${antigo.id}/images`, { url: "https://exemplo.test/x.jpg" })).status, 403);
  assert.equal((await olheiro.get("/api/properties")).status, 200);

  await prisma.usuario.update({ where: { id: pessoa.id }, data: { ativo: false } });
  for (const rota of ["/api/properties", "/api/tenants/me", "/api/social/status"]) {
    assert.equal((await olheiro.get(rota)).status, 401, `${rota} atendeu um usuário desativado`);
  }
  assert.equal(await prisma.propertyImage.count({ where: { propertyId: antigo.id } }), 0);
});
