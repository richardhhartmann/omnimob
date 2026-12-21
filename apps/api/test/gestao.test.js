import test, { after } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { prisma, PREFIXO, limparRestos, criarImobiliariaDeTeste, apagarImobiliaria, subirApi } from "./helpers.js";
import { financeiroRouter, somarMeses, valoresDasParcelas } from "../src/routes/financeiroRoutes.js";
import { agendaRouter } from "../src/routes/agendaRoutes.js";
import { notificacaoRouter } from "../src/routes/notificacaoRoutes.js";
import { videoaulaRouter, idDoYoutube } from "../src/routes/videoaulaRoutes.js";
import { adminRouter } from "../src/routes/adminRoutes.js";
import { autorizacao, enderecoValido } from "../src/services/avisoNoNavegador.js";
import { gravarTelemetria, lerTelemetria, medirRotas } from "../src/services/telemetria.js";

/* Financeiro, agenda, avisos, videoaulas e a parte nova do super-admin, na
   junção rota + query: o que é da A não aparece nem se mexe pela B. */

const JWT_SECRET = process.env.JWT_SECRET || "omnimob-dev-secret";

test("parcelas: a soma fecha no centavo, e o dia 31 não pula o mês", () => {
  const v = valoresDasParcelas(100, 3, true).map(Number);
  assert.deepEqual(v, [33.34, 33.33, 33.33]);
  assert.deepEqual(valoresDasParcelas(1500, 2, false).map(Number), [1500, 1500]);
  const dias = [0, 1, 2, 12].map((n) => somarMeses("2027-01-31", n).toISOString().slice(0, 10));
  assert.deepEqual(dias, ["2027-01-31", "2027-02-28", "2027-03-31", "2028-01-31"]);
});

test("o endereço do vídeo vira id, e outro site não passa", () => {
  for (const u of ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3s", "https://youtu.be/dQw4w9WgXcQ?si=x", "youtube.com/shorts/dQw4w9WgXcQ"]) assert.equal(idDoYoutube(u), "dQw4w9WgXcQ", u);
  for (const u of ["https://evil.test/watch?v=dQw4w9WgXcQ", "https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ", "", null]) assert.equal(idDoYoutube(u), null, String(u));
});

test("aviso no navegador: só vai para os serviços conhecidos, com assinatura válida", () => {
  assert.ok(enderecoValido("https://fcm.googleapis.com/fcm/send/abc"));
  for (const u of ["http://fcm.googleapis.com/x", "https://169.254.169.254/x", "https://fcm.googleapis.com.evil.test/x", "https://fcm.googleapis.com:8443/x", null]) assert.ok(!enderecoValido(u), String(u));
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  const j = publicKey.export({ format: "jwk" });
  const b = (s) => Buffer.from(s, "base64url");
  process.env.VAPID_PUBLIC_KEY = Buffer.concat([Buffer.from([4]), b(j.x), b(j.y)]).toString("base64url");
  process.env.VAPID_PRIVATE_KEY = privateKey.export({ format: "jwk" }).d;
  try {
    const t = autorizacao("https://fcm.googleapis.com/fcm/send/abc").match(/^vapid t=([^,]+), k=/)[1];
    assert.equal(jwt.verify(t, publicKey.export({ type: "spki", format: "pem" }), { algorithms: ["ES256"] }).aud, "https://fcm.googleapis.com");
  } finally { delete process.env.VAPID_PUBLIC_KEY; delete process.env.VAPID_PRIVATE_KEY; }
});

let A, B, api, a, b, corretor, superAdmin, cargoSuper;
test.before(async () => {
  await limparRestos();
  [A, B] = [await criarImobiliariaDeTeste(), await criarImobiliariaDeTeste()];
  await prisma.cargo.updateMany({ where: { id: { in: [A.cargoAdmin.id, B.cargoAdmin.id] } }, data: { verPainelGestor: true, gerenciarFinanceiro: true } });
  const pessoa = await prisma.usuario.create({ data: { tenantId: A.tenant.id, cargoCodigo: A.cargoComum.id, nome: "Corretor da A", login: `cor-${A.slug}`, senha: "x" } });
  cargoSuper = await prisma.cargoSuperAdmin.create({ data: { nome: `${PREFIXO}Suporte`, verAcessos: true, verTutoriais: true, verUso: true } });
  const pessoaSuper = await prisma.superAdmin.create({ data: { nome: `${PREFIXO}s`, email: `${PREFIXO}s@exemplo.test`, senha: "x", cargoId: cargoSuper.id } });
  api = await subirApi({ "/api/financeiro": financeiroRouter, "/api/agenda": agendaRouter, "/api/notificacoes": notificacaoRouter, "/api/videoaulas": videoaulaRouter, "/api/admin": adminRouter });
  [a, b] = [api.comoTenant(A), api.comoTenant(B)];
  corretor = { id: pessoa.id, ...api.comoTenant({ slug: A.slug, token: jwt.sign({ userId: pessoa.id, tenantId: A.tenant.id, cargoCodigo: A.cargoComum.id }, JWT_SECRET, { expiresIn: "10m" }) }) };
  superAdmin = api.comoTenant({ slug: "", token: jwt.sign({ role: "SUPERADMIN", superAdminId: pessoaSuper.id, email: pessoaSuper.email }, JWT_SECRET, { expiresIn: "10m" }) });
});
after(async () => {
  await api?.fechar?.();
  await apagarImobiliaria(A?.tenant.id); await apagarImobiliaria(B?.tenant.id);
  await prisma.superAdmin.deleteMany({ where: { email: { startsWith: PREFIXO } } });
  await prisma.cargoSuperAdmin.deleteMany({ where: { nome: { startsWith: PREFIXO } } });
  await prisma.videoaula.deleteMany({ where: { titulo: { startsWith: PREFIXO } } });
  await prisma.telemetriaRota.deleteMany({ where: { rota: { contains: PREFIXO } } });
  await prisma.$disconnect();
});

test("financeiro: parcela, baixa, exclusão do grupo e o muro entre as imobiliárias", async () => {
  assert.equal((await corretor.get("/api/financeiro")).status, 403);
  const nova = await a.post("/api/financeiro", { tipo: "RECEBER", descricao: "Comissão", valor: 100, vencimento: "2027-01-31", parcelas: 3, dividir: true });
  assert.deepEqual([nova.status, nova.json], [201, { criadas: 3 }]);
  await a.post("/api/financeiro", { tipo: "PAGAR", descricao: "Luz atrasada", valor: "250.5", vencimento: "2020-01-10" });
  const lista = (await a.get("/api/financeiro")).json;
  assert.equal(lista.total, 4);
  assert.deepEqual(lista.resumo, { receber: { aberto: 100, atrasado: 0, pago: 0 }, pagar: { aberto: 250.5, atrasado: 250.5, pago: 0 } });
  const [luz, primeira, segunda] = lista.contas;
  assert.equal(luz.situacao, "ATRASADA");

  assert.equal((await b.get("/api/financeiro")).json.total, 0);
  for (const r of [await b.put(`/api/financeiro/${luz.id}`, { valor: 1 }), await b.post(`/api/financeiro/${luz.id}/baixa`, { pagoEm: null }), await b.del(`/api/financeiro/${luz.id}`)]) assert.equal(r.status, 404);
  const clienteDaB = await prisma.cliente.create({ data: { tenantId: B.tenant.id, nome: "B" } });
  assert.equal((await a.put(`/api/financeiro/${luz.id}`, { clienteId: clienteDaB.id })).status, 404);
  assert.equal((await a.post("/api/financeiro", { tipo: "PAGAR", descricao: "x", valor: 0, vencimento: "2027-01-01" })).status, 400);

  await a.post(`/api/financeiro/${primeira.id}/baixa`, { pagoEm: "2027-02-02" });
  const fluxo = (await a.get("/api/financeiro/fluxo?ano=2027")).json.meses;
  assert.deepEqual([fluxo[0].aReceber, fluxo[1].recebido, fluxo[1].aReceber], [0, 33.34, 33.33], "o pago conta no mês em que foi pago");
  assert.deepEqual((await a.del(`/api/financeiro/${segunda.id}?grupo=1`)).json, { excluidas: 2 });
  assert.equal((await a.get("/api/financeiro")).json.total, 2, "a parcela paga fica");
});

test("agenda: choque avisa e deixa forçar; o corretor só vê e mexe nos seus", async () => {
  const hora = (h) => `2027-03-10T${h}:00-03:00`;
  const visita = (h1, h2, mais = {}) => ({ titulo: "Visita", inicio: hora(h1), fim: hora(h2), ...mais });
  const minha = await corretor.post("/api/agenda", visita("10:00", "11:00", { usuarioId: A.usuario.id }));
  assert.equal(minha.status, 201);
  assert.equal(minha.json.usuario.id, corretor.id, "o corretor não marca na agenda de outro");
  const choque = await a.post("/api/agenda", visita("10:30", "11:30", { usuarioId: corretor.id }));
  assert.equal(choque.status, 409);
  assert.equal((await a.post("/api/agenda", visita("11:00", "12:00", { usuarioId: corretor.id }))).status, 201, "encostar não é chocar");
  assert.equal((await a.post("/api/agenda", visita("10:30", "11:30", { usuarioId: corretor.id, forcar: true }))).status, 201);
  const doGestor = await a.post("/api/agenda", visita("10:00", "11:00"));
  assert.equal(doGestor.status, 201);
  const periodo = `?de=${encodeURIComponent(hora("00:00"))}&ate=${encodeURIComponent(hora("23:00"))}`;
  assert.equal((await corretor.get(`/api/agenda${periodo}`)).json.compromissos.length, 3);
  assert.equal((await a.get(`/api/agenda${periodo}`)).json.compromissos.length, 4);
  assert.equal((await b.get(`/api/agenda${periodo}`)).json.compromissos.length, 0);
  assert.equal((await corretor.del(`/api/agenda/${doGestor.json.id}`)).status, 404);
  assert.equal((await b.put(`/api/agenda/${minha.json.id}`, visita("10:00", "11:00"))).status, 404);
  assert.equal((await b.post("/api/agenda", visita("10:00", "11:00", { usuarioId: corretor.id }))).status, 404);
  assert.equal((await corretor.put(`/api/agenda/${minha.json.id}`, visita("10:00", "10:50", { forcar: true }))).status, 200);
  const editada = await a.put(`/api/agenda/${minha.json.id}`, visita("10:00", "10:40", { forcar: true }));
  assert.equal(editada.json.usuario.id, corretor.id, "o gestor que edita não vira o responsável");
});

test("aviso no navegador: o mesmo computador passa a ser de quem entrou por último", async () => {
  const endpoint = `https://fcm.googleapis.com/fcm/send/${PREFIXO}`;
  assert.equal((await a.post("/api/notificacoes/inscricao", { endpoint: "https://interno.test/x" })).status, 400);
  assert.equal((await a.post("/api/notificacoes/inscricao", { endpoint })).status, 204);
  assert.equal((await corretor.post("/api/notificacoes/inscricao", { endpoint })).status, 204);
  assert.equal((await prisma.inscricaoPush.findUnique({ where: { endpoint } })).usuarioId, corretor.id);
  assert.equal((await a.get("/api/notificacoes/chave")).json.chave, null);
});

test("super-admin: ficha sem senha, videoaula publicada só no módulo contratado", async () => {
  const achadas = (await superAdmin.get(`/api/admin/pessoas?busca=${encodeURIComponent(`cor-${A.slug}`)}`)).json.pessoas;
  assert.deepEqual(achadas.map((p) => p.id), [corretor.id]);
  const ficha = await superAdmin.get(`/api/admin/pessoas/${corretor.id}`);
  assert.equal(ficha.status, 200);
  assert.ok(!("senha" in ficha.json) && ficha.json.atividade.length > 0);

  const endereco = "https://youtu.be/dQw4w9WgXcQ";
  assert.equal((await superAdmin.post("/api/admin/videoaulas", { titulo: "x", endereco: "https://vimeo.com/1" })).status, 400);
  const hub = await superAdmin.post("/api/admin/videoaulas", { titulo: `${PREFIXO}hub`, endereco, publicada: true });
  assert.equal(hub.status, 201);
  await superAdmin.post("/api/admin/videoaulas", { titulo: `${PREFIXO}flow`, endereco, modulo: "FLOW", publicada: true });
  await superAdmin.post("/api/admin/videoaulas", { titulo: `${PREFIXO}rascunho`, endereco });
  const vistas = (await a.get("/api/videoaulas")).json.videoaulas.filter((v) => v.titulo.startsWith(PREFIXO));
  assert.deepEqual(vistas.map((v) => v.titulo), [`${PREFIXO}hub`]);

  await prisma.cargoSuperAdmin.update({ where: { id: cargoSuper.id }, data: { verAcessos: false, verTutoriais: false, verUso: false } });
  for (const caminho of ["pessoas", `pessoas/${corretor.id}`, "videoaulas", "telemetria"]) assert.equal((await superAdmin.get(`/api/admin/${caminho}`)).status, 403, caminho);
});

test("telemetria: junta por rota declarada, sem o id do endereço", async () => {
  const chamar = (statusCode) => {
    let fim; const req = { method: "GET", originalUrl: "/x/123", baseUrl: `/${PREFIXO}`, route: { path: "/:id" } };
    medirRotas(req, { statusCode, on: (_e, f) => { fim = f; } }, () => {}); fim();
  };
  chamar(200); chamar(500); await gravarTelemetria(); chamar(200); await gravarTelemetria();
  const linha = (await lerTelemetria(1)).rotas.find((r) => r.chave.includes(PREFIXO));
  assert.deepEqual([linha.chave, linha.chamadas, linha.erros], [`GET /${PREFIXO}/:id`, 3, 1]);
});
