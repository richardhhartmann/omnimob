import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { prisma, limparRestos, criarImobiliariaDeTeste, apagarImobiliaria, subirApi } from "./helpers.js";
import { buscaRouter } from "../src/routes/buscaRoutes.js";
import { interpretar } from "../src/services/busca.js";

/* A busca lê DEZ tabelas numa consulta só, escrita em SQL. O que esta suíte
   guarda é o que uma consulta assim erra calada: mostrar o que é de outra
   imobiliária, ou o que o cargo da pessoa não abre em tela nenhuma. */

const JWT_SECRET = process.env.JWT_SECRET || "omnimob-dev-secret";

test("interpretar: o assunto na primeira palavra, o verbo que sai e o número com máscara", () => {
  assert.deepEqual(interpretar("Ver Negócio #42"), { assunto: "negocios", frase: "42", termos: ["42"], digitos: "" });
  assert.deepEqual(interpretar("  José   CENTRO "), { assunto: null, frase: "jose centro", termos: ["jose", "centro"], digitos: "" });
  assert.equal(interpretar("(53) 99999-0000").digitos, "53999990000");
  // Só o nome do assunto é um termo comum: quem responde é a lista de telas.
  assert.equal(interpretar("clientes").assunto, null);
  assert.deepEqual(interpretar("  # ").termos, []);
});

let A, B, api, a, b, corretor, colega, imovel, negocio, chamado;
const tipos = (r, tipo) => r.json.itens.filter((i) => i.tipo === tipo);

test.before(async () => {
  await limparRestos();
  [A, B] = [await criarImobiliariaDeTeste(), await criarImobiliariaDeTeste()];
  await prisma.tenant.updateMany({ where: { id: { in: [A.tenant.id, B.tenant.id] } }, data: { modulos: ["HUB", "FLOW"] } });
  await prisma.cargo.updateMany({
    where: { id: { in: [A.cargoAdmin.id, B.cargoAdmin.id] } },
    data: { verPainelGestor: true, gerenciarFinanceiro: true, acessarFlow: true, gerenciarNegocios: true, gerenciarContratos: true },
  });
  const pessoa = (nome, login) => prisma.usuario.create({ data: { tenantId: A.tenant.id, cargoCodigo: A.cargoComum.id, nome, login: `${login}-${A.slug}`, senha: "x" } });
  const eu = await pessoa("Corretor Zebrino", "cor");
  colega = await pessoa("Colega Zebrino", "col");

  for (const t of [A, B]) {
    const tenantId = t.tenant.id;
    const p = await prisma.property.create({ data: { tenantId, tipoImovelId: t.tipo.id, title: "Sobrado Zebrino", description: "", propertyType: "Casa", address: "Rua São João, 10", neighborhood: "Três Vendas", city: "Pelotas", price: 450000, status: "ACTIVE" } });
    const c = await prisma.cliente.create({ data: { tenantId, nome: "José Zebrino", telefone: "(53) 99123-4567", cpf: "123.456.789-09" } });
    await prisma.propertyLead.create({ data: { tenantId, propertyId: p.id, name: "Lead Zebrino", phone: "53988880000" } });
    await prisma.lancamento.create({ data: { tenantId, tipo: "RECEBER", descricao: "Aluguel Zebrino", valor: 1200, vencimento: new Date("2027-01-10") } });
    const n = await prisma.negocio.create({ data: { tenantId, titulo: "Venda Zebrino", propertyId: p.id, compradorId: c.id } });
    await prisma.contrato.create({ data: { tenantId, negocioId: n.id, titulo: "Minuta Zebrino", corpo: "x" } });
    const ch = await prisma.chamado.create({ data: { tenantId, usuarioId: t.usuario.id, titulo: "Dúvida Zebrino", descricao: "x" } });
    if (t === A) { imovel = p; negocio = n; chamado = ch; }
  }
  const compromisso = (usuarioId, titulo) => prisma.compromisso.create({ data: { tenantId: A.tenant.id, usuarioId, titulo, inicio: new Date("2027-01-05T01:30:00Z"), fim: new Date("2027-01-05T02:30:00Z") } });
  await compromisso(eu.id, "Visita Zebrino minha");
  await compromisso(colega.id, "Visita Zebrino do colega");
  await prisma.chamado.create({ data: { tenantId: A.tenant.id, usuarioId: A.usuario.id, titulo: "Interno Zebrino", descricao: "x", interno: true } });

  api = await subirApi({ "/api/busca": buscaRouter });
  [a, b] = [api.comoTenant(A), api.comoTenant(B)];
  corretor = api.comoTenant({ slug: A.slug, token: jwt.sign({ userId: eu.id, tenantId: A.tenant.id, cargoCodigo: A.cargoComum.id }, JWT_SECRET, { expiresIn: "10m" }) });
});
after(async () => {
  await api?.fechar?.();
  await apagarImobiliaria(A?.tenant.id);
  await apagarImobiliaria(B?.tenant.id);
  await prisma.$disconnect();
});

test("o Administrador acha um de cada assunto, e nada da outra imobiliária", async () => {
  const r = await a.get("/api/busca?q=zebrino");
  assert.equal(r.status, 200, JSON.stringify(r.json));
  for (const tipo of ["imoveis", "clientes", "leads", "negocios", "contratos", "financeiro", "chamados"]) assert.equal(tipos(r, tipo).length, 1, tipo);
  assert.equal(tipos(r, "usuarios").length, 2);
  assert.equal(tipos(r, "agenda").length, 2, "quem gerencia a equipe vê a de todos");

  const daB = new Set((await b.get("/api/busca?q=zebrino")).json.itens.map((i) => `${i.tipo}:${i.id}`));
  for (const i of r.json.itens) assert.ok(!daB.has(`${i.tipo}:${i.id}`), `${i.tipo} da A apareceu na B`);
});

test("o corretor só acha o que o cargo dele abre, e da agenda e dos chamados só os dele", async () => {
  const r = await corretor.get("/api/busca?q=zebrino");
  assert.deepEqual([...new Set(r.json.itens.map((i) => i.tipo))].sort(), ["agenda", "imoveis"]);
  assert.deepEqual(tipos(r, "agenda").map((i) => i.titulo), ["Visita Zebrino minha"]);
  // Sem `verRelatorios` a página do imóvel não abre: leva à lista filtrada.
  assert.equal(tipos(r, "imoveis")[0].href, "/imoveis/portfolio?busca=Sobrado%20Zebrino");
  assert.deepEqual((await corretor.get(`/api/busca?q=chamado ${chamado.numero}`)).json.itens, []);
});

test("sem acento, em qualquer ordem, por telefone com outra máscara e por código", async () => {
  assert.equal(tipos(await a.get("/api/busca?q=jose zeb"), "clientes")[0].titulo, "José Zebrino");
  assert.equal(tipos(await a.get(`/api/busca?q=${encodeURIComponent("vendas TRES sobrado")}`), "imoveis")[0].id, imovel.id);
  for (const q of ["53 991234567", "12345678909"]) assert.equal(tipos(await a.get(`/api/busca?q=${encodeURIComponent(q)}`), "clientes").length, 1, q);
  const n = await a.get(`/api/busca?q=${encodeURIComponent(`negócio ${negocio.codigo}`)}`);
  assert.equal(n.json.itens[0].href, `/flow/negocios/${negocio.id}`);
  assert.ok(n.json.itens.every((i) => i.tipo === "negocios"));
});

test("o que a pessoa digita não vira SQL nem curinga, e o dia da agenda é o de Brasília", async () => {
  for (const q of ["%%", "__", "'; DROP TABLE x; --", "\\\\"]) {
    const r = await a.get(`/api/busca?q=${encodeURIComponent(q)}`);
    assert.deepEqual([r.status, r.json.itens], [200, []], q);
  }
  assert.match(tipos(await a.get("/api/busca?q=visita zebrino minha"), "agenda")[0].href, /dia=2027-01-04&/);
});

test("sem o Omniflow contratado, negócio e contrato não aparecem", async () => {
  await prisma.tenant.update({ where: { id: A.tenant.id }, data: { modulos: ["HUB"] } });
  try {
    const r = await a.get("/api/busca?q=zebrino");
    assert.equal(tipos(r, "negocios").length + tipos(r, "contratos").length, 0);
    assert.equal(tipos(r, "imoveis").length, 1);
  } finally { await prisma.tenant.update({ where: { id: A.tenant.id }, data: { modulos: ["HUB", "FLOW"] } }); }
});
