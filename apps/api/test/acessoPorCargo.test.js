import test, { after } from "node:test";
import assert from "node:assert/strict";
import { prisma, limparRestos, criarImobiliariaDeTeste, apagarImobiliaria, subirApi } from "./helpers.js";
import { leadRouter } from "../src/routes/leadRoutes.js";
import { cargoRouter } from "../src/routes/cargoRoutes.js";
import { clienteRouter } from "../src/routes/clienteRoutes.js";
import { ipPermitido, motivoDaRestricao, normalizarHorario, normalizarIps } from "../src/services/restricaoDeAcesso.js";
import { anotarErroDeLogin, esquecerErrosDeLogin, precisaDeCaptcha } from "../src/services/captchaDoLogin.js";
import { sessaoParada } from "../src/services/sessoes.js";

/* Quem entra, de onde, quando, e o que pode apagar. Errar para menos tranca a
   equipe do lado de fora; errar para mais é a regra que não vale. */

const segunda = (hora) => new Date(`2026-12-21T${hora}:00-03:00`);
const comercial = { dias: [1, 2, 3, 4, 5], inicio: "08:00", fim: "18:00" };

test("horário: conta em Brasília, e o fim já está fora", () => {
  const cargo = { descricao: "Corretor", horarioAcesso: comercial };
  assert.equal(motivoDaRestricao(cargo, "", segunda("08:00")), null);
  assert.equal(motivoDaRestricao(cargo, "", segunda("17:59")), null);
  assert.match(motivoDaRestricao(cargo, "", segunda("18:00")), /08:00 às 18:00/);
  assert.ok(motivoDaRestricao(cargo, "", new Date("2026-12-20T12:00:00-03:00")), "domingo");
  assert.equal(motivoDaRestricao({ ...cargo, descricao: "Administrador" }, "", segunda("23:00")), null, "o Administrador nunca é trancado");
  assert.equal(normalizarHorario({ dias: [], inicio: "08:00", fim: "18:00" }), undefined);
  assert.equal(normalizarHorario({ dias: [1], inicio: "18:00", fim: "08:00" }), undefined);
});

test("rede: endereço, faixa e o IPv4 embrulhado em IPv6", () => {
  assert.ok(ipPermitido("::ffff:200.1.2.3", ["200.1.2.3"]));
  assert.ok(ipPermitido("200.1.2.77", ["10.0.0.1", "200.1.2.0/24"]));
  assert.ok(!ipPermitido("200.1.3.1", ["200.1.2.0/24"]));
  assert.ok(!ipPermitido("", ["200.1.2.3"]));
  assert.equal(normalizarIps(["200.1.2.999"]), undefined);
  assert.equal(normalizarIps(["0.0.0.0/0"]), undefined, "a internet inteira não é uma rede");
  assert.deepEqual(normalizarIps([" 200.1.2.3 ", "", "200.1.2.3"]), ["200.1.2.3"]);
});

test("captcha: só depois de três erros, e só com as chaves", () => {
  const req = { ip: "203.0.113.5" };
  for (let i = 0; i < 5; i += 1) anotarErroDeLogin(req, "ana");
  assert.equal(precisaDeCaptcha(req, "ana"), false, "sem chave não existe");
  Object.assign(process.env, { TURNSTILE_SITE_KEY: "s", TURNSTILE_SECRET_KEY: "x" });
  try {
    anotarErroDeLogin(req, "ana"); anotarErroDeLogin(req, "ana");
    assert.equal(precisaDeCaptcha(req, "ana"), false);
    anotarErroDeLogin(req, "ana");
    assert.ok(precisaDeCaptcha({ ip: "198.51.100.1" }, "ANA"), "vale pelo login, de qualquer IP");
    assert.ok(precisaDeCaptcha(req, "outra"), "e pelo IP, em qualquer login");
    esquecerErrosDeLogin(req, "ana");
    assert.equal(precisaDeCaptcha(req, "ana"), false);
  } finally { delete process.env.TURNSTILE_SITE_KEY; delete process.env.TURNSTILE_SECRET_KEY; }
});

let A, api;
test.before(async () => {
  await limparRestos();
  A = await criarImobiliariaDeTeste();
  api = await subirApi({ "/api/leads": leadRouter, "/api/cargos": cargoRouter, "/api/clientes": clienteRouter });
});
after(async () => { await api?.fechar?.(); await apagarImobiliaria(A?.tenant.id); await prisma.$disconnect(); });

test("o cargo sem exclusão recebe 403 no DELETE, e a regra vale na requisição seguinte", async () => {
  const cargoId = A.usuario.cargoCodigo;
  const cliente = await prisma.cliente.create({ data: { tenantId: A.tenant.id, nome: "Fica" } });
  await prisma.cargo.update({ where: { id: cargoId }, data: { descricao: "Corretor", excluirRegistros: false } });
  const eu = api.comoTenant(A);
  assert.equal((await eu.del(`/api/clientes/${cliente.id}/permanente`)).status, 403);
  assert.ok(await prisma.cliente.findUnique({ where: { id: cliente.id } }));
  await prisma.cargo.update({ where: { id: cargoId }, data: { ipsPermitidos: ["203.0.113.1"] } });
  const barrado = await eu.get("/api/leads");
  assert.equal(barrado.status, 401);
  assert.equal(barrado.json.code, "ACESSO_RESTRITO");
  await prisma.cargo.update({ where: { id: cargoId }, data: { ipsPermitidos: [], excluirRegistros: true, descricao: "Administrador" } });
  assert.equal((await eu.get("/api/leads")).status, 200);
});

test("o Administrador não aceita restrição, e horário inválido é recusado", async () => {
  const eu = api.comoTenant(A);
  const adm = await eu.put(`/api/cargos/${A.usuario.cargoCodigo}`, { horarioAcesso: comercial, ipsPermitidos: ["10.0.0.1"], excluirRegistros: false });
  assert.equal(adm.status, 200);
  assert.deepEqual([adm.json.horarioAcesso, adm.json.ipsPermitidos, adm.json.excluirRegistros], [null, [], true]);
  const novo = await eu.post("/api/cargos", { descricao: "Plantão", gerenciarImoveis: true, horarioAcesso: comercial, exportarDados: false });
  assert.equal(novo.status, 201);
  assert.deepEqual([novo.json.horarioAcesso, novo.json.exportarDados, novo.json.excluirRegistros], [comercial, false, true]);
  assert.equal((await eu.put(`/api/cargos/${novo.json.id}`, { horarioAcesso: { dias: [1], inicio: "9h", fim: "18:00" } })).status, 400);
});

test("sessão parada além do prazo da imobiliária cai; em uso, não", async () => {
  await prisma.tenant.update({ where: { id: A.tenant.id }, data: { inatividadeMin: 15 } });
  const agora = Date.now();
  const nova = (jti, minutos) => prisma.sessaoUsuario.create({ data: { jti, usuarioId: A.usuario.id, tenantId: A.tenant.id, ultimoUsoEm: new Date(agora - minutos * 60_000), expiraEm: new Date(agora + 864e5) } });
  await nova(`${A.slug}-velha`, 21); await nova(`${A.slug}-viva`, 10);
  assert.equal(await sessaoParada(`${A.slug}-velha`, agora), true);
  assert.equal(await sessaoParada(`${A.slug}-viva`, agora), false);
  assert.equal(await sessaoParada(`${A.slug}-viva`, agora + 14 * 60_000), false, "usar renova o prazo");
  assert.equal(await sessaoParada(`${A.slug}-viva`, agora + 35 * 60_000), true);
});
