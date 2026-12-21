import test, { after } from "node:test";
import assert from "node:assert/strict";
import { prisma, limparRestos, criarImobiliariaDeTeste, apagarImobiliaria, subirApi } from "./helpers.js";
import { relatorioRouter } from "../src/routes/relatorioRoutes.js";
import { authRouter } from "../src/routes/authRoutes.js";
import { vendaRouter } from "../src/routes/vendaRoutes.js";
import { enviarAgendados, periodoDoEnvio, proximaVez } from "../src/services/relatoriosAgendados.js";
import { responderPergunta } from "../src/services/chatIA.js";

/* A tabela que vira Excel, PDF, e-mail e resposta da IA. Dois riscos: levar o
   dado de outra imobiliária, e abrir por um caminho o que o cargo não abre pelo
   outro. */

const br = (t) => new Date(`${t}:00-03:00`);

test("o próximo envio cai na hora de Brasília, e nunca no passado", () => {
  assert.deepEqual(proximaVez("DIARIO", 8, br("2026-12-21T07:59")), br("2026-12-21T08:00"));
  assert.deepEqual(proximaVez("DIARIO", 8, br("2026-12-21T08:00")), br("2026-12-22T08:00"));
  assert.deepEqual(proximaVez("SEMANAL", 8, br("2026-12-21T09:00")), br("2026-12-28T08:00"));
  assert.deepEqual(proximaVez("MENSAL", 8, br("2026-12-21T09:00")), br("2027-01-01T08:00"));
  assert.deepEqual(proximaVez("DIARIO", 23, br("2026-12-21T22:30")), br("2026-12-21T23:00"), "às 22h30 daqui já é outro dia em UTC");
});

test("o período do envio é fechado e termina ontem", () => {
  const segunda = br("2026-12-21T08:00");
  assert.deepEqual(periodoDoEnvio("DIARIO", segunda), { de: "2026-12-20", ate: "2026-12-20" });
  assert.deepEqual(periodoDoEnvio("SEMANAL", segunda), { de: "2026-12-14", ate: "2026-12-20" });
  assert.deepEqual(periodoDoEnvio("MENSAL", br("2027-01-01T08:00")), { de: "2026-12-01", ate: "2026-12-31" });
});

let A, B, api, eu, outra;
test.before(async () => {
  await limparRestos();
  [A, B] = [await criarImobiliariaDeTeste(), await criarImobiliariaDeTeste()];
  await prisma.cargo.updateMany({ where: { id: { in: [A.cargoAdmin.id, B.cargoAdmin.id] } }, data: { verPainelGestor: true, gerenciarFinanceiro: true } });
  api = await subirApi({ "/api/relatorios": relatorioRouter, "/api/auth": authRouter, "/api/vendas": vendaRouter });
  [eu, outra] = [api.comoTenant(A), api.comoTenant(B)];
  for (const [t, nome] of [[A, "Cliente da A"], [B, "Cliente da B"]]) {
    const cliente = await prisma.cliente.create({ data: { tenantId: t.tenant.id, nome, cpf: "111", telefone: "11999990000" } });
    const imovel = await prisma.property.create({ data: { tenantId: t.tenant.id, title: `Casa do ${nome}`, description: "x", price: 300000, propertyType: "Casa", address: "Rua 1", city: "São Paulo", status: "ACTIVE" } });
    await prisma.venda.create({ data: { tenantId: t.tenant.id, clienteId: cliente.id, propertyId: imovel.id, usuarioId: t.usuario.id, tipo: "VENDA", valor: 300000, comissao: 18000, data: new Date("2026-11-30") } });
  }
});
after(async () => { await api?.fechar?.(); await apagarImobiliaria(A?.tenant.id); await apagarImobiliaria(B?.tenant.id); await prisma.$disconnect(); });

test("todo relatório monta, e só com o que é da imobiliária", async () => {
  for (const chave of ["leads", "atendimento", "vendas", "comissoes", "metas", "imoveis", "clientes", "auditoria", "financeiro"]) {
    const r = await eu.get(`/api/relatorios/${chave}/dados?de=2026-11-01&ate=2026-11-30`);
    assert.equal(r.status, 200, `${chave}: ${JSON.stringify(r.json)}`);
    assert.ok(r.json.linhas.every((l) => l.length === r.json.colunas.length), chave);
    assert.ok(!JSON.stringify(r.json).includes("Cliente da B"), chave);
  }
  const vendas = await eu.get("/api/relatorios/vendas/dados?de=2026-11-30&ate=2026-11-30");
  assert.equal(vendas.json.linhas.length, 1, "o último dia do período entra");
  assert.equal((await eu.get("/api/relatorios/constructor/dados")).status, 404);
  const trilha = await prisma.auditoria.findMany({ where: { tenantId: A.tenant.id, acao: "EXPORTOU" } });
  assert.equal(trilha.length, 10, "cada exportação deixa rastro");
});

test("sem a permissão da tela ou sem a de exportar a tabela não sai; no Básico, só o e-mail", async () => {
  const mudar = (data) => prisma.cargo.update({ where: { id: A.cargoAdmin.id }, data });
  await mudar({ gerenciarClientes: false });
  assert.equal((await eu.get("/api/relatorios/clientes/dados")).status, 403);
  await mudar({ gerenciarClientes: true, exportarDados: false });
  assert.equal((await eu.get("/api/relatorios/clientes/dados")).status, 403);
  await mudar({ exportarDados: true });
  await prisma.tenant.update({ where: { id: A.tenant.id }, data: { plano: "BASICO" } });
  assert.equal((await eu.get("/api/relatorios/vendas/dados")).status, 200);
  assert.equal((await eu.get("/api/relatorios/metas?mes=2026-11")).status, 200);
  assert.equal((await eu.get("/api/vendas/resumo")).status, 200, "a tela de funil abre no Básico: é o que a landing vende");
  assert.equal((await eu.put("/api/relatorios/agendados/leads", { frequencia: "DIARIO", hora: 8 })).status, 403);
  await prisma.tenant.update({ where: { id: A.tenant.id }, data: { plano: "PREMIUM" } });
});

test("metas: grava, compara com o vendido e não alcança o corretor de outra", async () => {
  const mes = "2026-11";
  assert.equal((await eu.put("/api/relatorios/metas", { usuarioId: B.usuario.id, mes, valor: 1 })).status, 404);
  const r = await eu.put("/api/relatorios/metas", { usuarioId: A.usuario.id, mes, valor: 400000 });
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.casa, { meta: 400000, realizado: 300000, atingido: 0.75 });
  assert.equal((await outra.get(`/api/relatorios/metas?mes=${mes}`)).json.casa.meta, 0);
  assert.equal((await eu.put("/api/relatorios/metas", { usuarioId: A.usuario.id, mes, valor: null })).json.casa.atingido, null);
});

test("envio agendado: sai uma vez, e para quando o cargo perde o relatório", async () => {
  assert.equal((await eu.put("/api/relatorios/agendados/clientes", { frequencia: "DIARIO", hora: 8 })).status, 200);
  assert.deepEqual((await outra.get("/api/relatorios/agendados")).json.agendados, []);
  const meu = { usuarioId: A.usuario.id };
  const vencer = () => prisma.relatorioAgendado.updateMany({ where: meu, data: { proximoEm: new Date(Date.now() - 1000) } });
  await vencer();
  await Promise.all([enviarAgendados(), enviarAgendados()]); // duas instâncias
  const depois = await prisma.relatorioAgendado.findFirst({ where: meu });
  assert.ok(depois.proximoEm > new Date() && depois.ultimoEm, JSON.stringify(depois));
  await prisma.cargo.update({ where: { id: A.cargoAdmin.id }, data: { gerenciarClientes: false } });
  await vencer(); await enviarAgendados();
  assert.match((await prisma.relatorioAgendado.findFirst({ where: meu })).ultimoErro, /não abre mais/);
  await prisma.cargo.update({ where: { id: A.cargoAdmin.id }, data: { gerenciarClientes: true } });
  assert.equal((await eu.del("/api/relatorios/agendados/clientes")).status, 204);
});

test("filtros lembrados: uma tela não apaga a outra, e lixo é recusado", async () => {
  const dia = "2026-12-21";
  assert.equal((await eu.put("/api/auth/meus-filtros/leads", { filtros: { estagio: "NOVO" }, dia })).status, 204);
  assert.equal((await eu.put("/api/auth/meus-filtros/vendas", { filtros: { de: "2026-12-01" }, dia })).status, 204);
  assert.equal((await eu.put("/api/auth/meus-filtros/qualquer", { filtros: {}, dia })).status, 400);
  assert.equal((await eu.put("/api/auth/meus-filtros/leads", { filtros: { x: "a".repeat(3000) }, dia })).status, 400);
  const { filtrosLembrados } = await prisma.usuario.findUnique({ where: { id: A.usuario.id } });
  assert.deepEqual(filtrosLembrados, { leads: { filtros: { estagio: "NOVO" }, dia }, vendas: { filtros: { de: "2026-12-01" }, dia } });
  assert.equal((await prisma.usuario.findUnique({ where: { id: B.usuario.id } })).filtrosLembrados, null);
});

test("a IA só lê o que o cargo abre, e nunca recebe contato nem documento", async () => {
  const recebido = [];
  const roteiro = (pedidos) => async ({ contents }) => {
    const ultimo = contents.at(-1).parts;
    if (ultimo[0].functionResponse) { recebido.push(...ultimo.map((p) => p.functionResponse.response)); return { role: "model", parts: [{ text: "Pronto." }] }; }
    return { role: "model", parts: pedidos.map((args) => ({ functionCall: { name: "consultar_relatorio", args } })) };
  };
  const cargo = await prisma.cargo.findUnique({ where: { id: A.cargoAdmin.id } });
  const r = await responderPergunta({
    pergunta: "?", tenant: A.tenant, cargo: { ...cargo, verAuditoria: false },
    conversar: roteiro([{ relatorio: "clientes" }, { relatorio: "auditoria" }, { relatorio: "vendas", de: "2026-11-01", ate: "2026-11-30", tenantId: B.tenant.id }]),
  });
  assert.deepEqual(r, { resposta: "Pronto.", consultados: ["Clientes", "Vendas e aluguéis"] });
  assert.ok(JSON.stringify(recebido[0]).includes("Cliente da A"));
  assert.ok(!/11999990000|Cliente da B|"CPF"/.test(JSON.stringify(recebido)));
  assert.ok(recebido[1].erro, "auditoria sem permissão");
  assert.match(recebido[2].somaDeTodasAsLinhas.Valor, /300\.000,00/);
});
