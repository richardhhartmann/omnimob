import test from "node:test";
import assert from "node:assert/strict";
import { prisma, PREFIXO, limparRestos, criarImobiliariaDeTeste, subirApi } from "./helpers.js";
import { exemplos, HOSTIL } from "./exemplosDeEmail.js";
import { agendaRouter } from "../src/routes/agendaRoutes.js";
import { authRouter } from "../src/routes/authRoutes.js";
import { leadRouter } from "../src/routes/leadRoutes.js";
import { publicRouter } from "../src/routes/publicRoutes.js";
import { registrarPagamento } from "../src/services/pagamentos.js";
import { avisarPagamentoRecusado } from "../src/services/avisosPorEmail.js";
import { enviarEmailsAgendados } from "../src/services/emailsAgendados.js";
import { assinarConvite } from "../src/services/trialService.js";

/* Todo e-mail inteiro e seguro, e os automáticos uma vez só, para a pessoa certa. */

/* Um Resend de mentira: guarda o que sairia. O `fetch` falso intercepta TODA
   chamada ao Resend, então a chave falsa nunca chega à rede. */
const caixa = [];
const fetchDeVerdade = globalThis.fetch;
let falhar = false;
let A, B, api, corretor;

test.before(async () => {
  globalThis.fetch = async (url, opcoes) => {
    if (!String(url).startsWith("https://api.resend.com/")) return fetchDeVerdade(url, opcoes);
    if (falhar) return new Response("{}", { status: 500 });
    caixa.push(JSON.parse(opcoes.body));
    return Response.json({ id: "falso" });
  };
  process.env.RESEND_API_KEY = "re_falso";
  process.env.EMAIL_DESLIGADO = "";
  await limparRestos();
  [A, B] = [await criarImobiliariaDeTeste(), await criarImobiliariaDeTeste()];
  await prisma.cargo.update({ where: { id: A.cargoAdmin.id }, data: { verPainelGestor: true, gerenciarFinanceiro: true } });
  await prisma.usuario.update({ where: { id: A.usuario.id }, data: { email: "chefe@exemplo.test" } });
  await prisma.usuario.update({ where: { id: B.usuario.id }, data: { email: "outra@exemplo.test" } });
  corretor = await prisma.usuario.create({ data: { nome: "Caio", login: `${PREFIXO}caio`, senha: "x", email: "caio@exemplo.test", tenantId: A.tenant.id, cargoCodigo: A.cargoComum.id } });
  api = await subirApi({ "/agenda": agendaRouter, "/auth": authRouter, "/leads": leadRouter, "/public": publicRouter });
});
test.after(async () => {
  process.env.EMAIL_DESLIGADO = "1";
  await api?.fechar(); await limparRestos(); await prisma.$disconnect();
  globalThis.fetch = fetchDeVerdade;
});

const para = (email) => caixa.filter((m) => m.to.includes(email));
/** Os avisos de evento são disparados e esquecidos: espera chegar. */
async function chegou(email, assunto, vezes = 1) {
  for (let i = 0; i < 100; i += 1) {
    const achados = para(email).filter((m) => assunto.test(m.subject));
    if (achados.length >= vezes) return achados;
    await new Promise((r) => { setTimeout(r, 30); });
  }
  return assert.fail(`não chegou ${assunto} para ${email}: ${caixa.map((m) => `${m.to} ${m.subject}`).join(" | ")}`);
}
const rodada = (agora, ids = [A.tenant.id, B.tenant.id]) => enviarEmailsAgendados({ agora: new Date(agora), somenteIds: ids });

test("todo e-mail sai inteiro, com texto puro, e o que a pessoa digitou não vira HTML", () => {
  for (const [nome, e] of [...Object.entries(exemplos()), ...Object.entries(exemplos(HOSTIL)).map(([n, v]) => [`${n} (hostil)`, v])]) {
    assert.ok(e.subject && !/[\r\n]/.test(e.subject), `${nome}: assunto`);
    assert.ok(e.body?.length > 40, `${nome}: texto puro`);
    for (const parte of [e.subject, e.body, e.html]) assert.doesNotMatch(parte, /undefined|\[object|\bNaN\b|Invalid Date|>null</, nome);
    assert.doesNotMatch(e.html, /<img src=x/, `${nome}: HTML do cliente passou`);
    assert.doesNotMatch(e.html, /&amp;(?:amp|lt|quot|#39);/, `${nome}: escapado duas vezes`);
    assert.doesNotMatch(e.html, />\s*,\s*</, `${nome}: vírgula solta entre as peças`);
    assert.match(e.html, /omnimob\.app\/email\/(?:noite|manha|entardecer)\.jpg/, `${nome}: sem a cena`);
    assert.ok(e.html.split('bgcolor="#d4af37"').length <= 2, `${nome}: mais de um botão dourado`);
  }
  const { RelatorioMensal } = exemplos();
  for (const parte of [RelatorioMensal.body, RelatorioMensal.html]) assert.match(parte, /3,8%/);
});

test("o botão do teste novo entra sozinho, pede a senha nova e só funciona uma vez", async () => {
  const slug = `${PREFIXO}entrada`;
  const post = (rota, corpo) => fetchDeVerdade(`${api.base}${rota}`, { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost:5173" }, body: JSON.stringify(corpo) });
  const criado = await post("/public/trial/confirmar", { token: assinarConvite({ imobiliaria: "Casa Nova", email: "nova@exemplo.test", planoDesejado: "BASICO", slug }) });
  assert.equal(criado.status, 201, await criado.clone().text());
  const [email] = await chegou("nova@exemplo.test", /está no ar/);
  const link = new URL(email.html.match(/href="([^"]*\/redefinir-senha\?[^"]*)"/)[1].replaceAll("&amp;", "&"));
  assert.equal(link.searchParams.get("convite"), "1");
  const token = link.searchParams.get("token");

  const confere = await fetchDeVerdade(`${api.base}/auth/redefinir-senha/${encodeURIComponent(token)}`);
  assert.equal(confere.status, 200);
  const sessao = await (await post("/auth/redefinir-senha", { token, novaSenha: "Vitrine#2027" })).json();
  assert.ok(sessao.token, "a troca já devolve a sessão");
  assert.equal(sessao.tenant.slug, slug);
  assert.equal((await prisma.usuario.findFirst({ where: { tenant: { slug } } })).forcaAlterarSenha, false);

  const denovo = await post("/auth/redefinir-senha", { token, novaSenha: "Outra#2027x" });
  assert.equal((await denovo.json()).code, "TOKEN_USADO");
  assert.equal(para("nova@exemplo.test").filter((m) => /senha.*alterada/.test(m.subject)).length, 0, "a primeira senha não é uma troca");
});

test("pagamento: um comprovante por pagamento, e nenhum da cortesia ou de fatura antiga", async () => {
  const pagar = (dados) => registrarPagamento({ tenantId: A.tenant.id, provedor: "STRIPE", valor: 299, externoId: `${PREFIXO}in_1`, ...dados });
  await pagar(); await pagar(); await pagar();
  await pagar({ externoId: `${PREFIXO}velha`, pagoEm: new Date(Date.now() - 30 * 864e5) });
  await pagar({ externoId: `${PREFIXO}aberta`, status: "PENDENTE" });
  await registrarPagamento({ tenantId: A.tenant.id, provedor: "MANUAL", valor: 299 });
  await chegou(A.tenant.email, /Pagamento recebido/);
  await avisarPagamentoRecusado(A.tenant.id, { faturaId: "in_2", valor: 299 });
  await avisarPagamentoRecusado(A.tenant.id, { faturaId: "in_2", valor: 299 });
  await new Promise((r) => { setTimeout(r, 200); });
  assert.equal(para(A.tenant.email).filter((m) => /Pagamento recebido/.test(m.subject)).length, 1);
  assert.equal(para(A.tenant.email).filter((m) => /não passou/.test(m.subject)).length, 1);
  assert.equal(para(B.tenant.email).length, 0);
});

test("o envio que falha volta a ser tentado", async () => {
  falhar = true;
  await avisarPagamentoRecusado(B.tenant.id, { faturaId: "in_3", valor: 10 });
  falhar = false;
  assert.equal(para(B.tenant.email).length, 0);
  assert.equal(await avisarPagamentoRecusado(B.tenant.id, { faturaId: "in_3", valor: 10 }), true);
});

test("lead repassado e compromisso: avisa a outra pessoa, e nunca quem fez", async () => {
  const imovel = await prisma.property.create({ data: { tenantId: A.tenant.id, title: "Apartamento 142", description: "", price: 1, address: "Rua A, 1" } });
  const lead = await prisma.propertyLead.create({ data: { tenantId: A.tenant.id, propertyId: imovel.id, name: "Ana", phone: "11988887777", email: "ana@exemplo.test", message: "Quero visitar" } });
  const cab = { authorization: `Bearer ${A.token}`, "x-tenant-slug": A.slug, "content-type": "application/json" };
  const passar = (responsavelId) => fetchDeVerdade(`${api.base}/leads/${lead.id}`, { method: "PATCH", headers: cab, body: JSON.stringify({ responsavelId }) });
  assert.equal((await passar(A.usuario.id)).status, 200);
  assert.equal((await passar(corretor.id)).status, 200);
  await chegou("caio@exemplo.test", /Agora é com você: Ana/);
  assert.equal(para("chefe@exemplo.test").length, 0);

  const inicio = new Date(Date.now() + 3 * 864e5); inicio.setUTCHours(13, 0, 0, 0);
  const marcar = (usuarioId) => fetchDeVerdade(`${api.base}/agenda`, { method: "POST", headers: cab, body: JSON.stringify({ titulo: "Visita ao 142", inicio, fim: new Date(+inicio + 36e5), usuarioId }) });
  for (const id of [A.usuario.id, corretor.id]) { const r = await marcar(id); assert.equal(r.status, 201, await r.text()); }
  await chegou("caio@exemplo.test", /Na sua agenda: Visita ao 142/);
  assert.equal(para("chefe@exemplo.test").length, 0);
});

test("fim do teste e primeiro imóvel: na hora certa, e uma vez", async () => {
  const agora = Date.parse("2027-03-10T10:00:00-03:00");
  await prisma.tenant.update({ where: { id: B.tenant.id }, data: { statusPagamento: "TRIAL", proximoVencimento: new Date(agora + 3 * 864e5), createdAt: new Date(agora - 3 * 864e5) } });
  const chaves = (r) => r.map((e) => e.chave).sort();
  assert.deepEqual(await rodada("2027-03-10T03:00:00-03:00", [B.tenant.id]), [], "de madrugada, não");
  assert.deepEqual(chaves(await rodada(agora, [B.tenant.id])), ["primeiro-imovel", "teste-acabando:2027-03-13"]);
  assert.deepEqual(await rodada(agora + 36e5, [B.tenant.id]), []);

  await prisma.tenant.update({ where: { id: B.tenant.id }, data: { ativo: false, suspensoEm: new Date(agora) } });
  assert.deepEqual(await rodada(agora + 10 * 864e5, [B.tenant.id]), [], "a vinte dias da remoção ainda é cedo");
  assert.deepEqual(chaves(await rodada(agora + 24 * 864e5, [B.tenant.id])), ["remocao:2027-04-09"]);
  await prisma.tenant.update({ where: { id: B.tenant.id }, data: { ativo: true, suspensoEm: null, statusPagamento: "EM_DIA" } });
});

test("plano que não renova sozinho: avisa ao vencer e na véspera do fim do acesso", async () => {
  const vence = Date.parse("2027-05-10T15:00:00-03:00");
  const em = async (dias, dados = {}) => {
    await prisma.tenant.update({ where: { id: B.tenant.id }, data: { statusPagamento: "EM_DIA", ativo: true, proximoVencimento: new Date(vence), cobrancaProvedor: "MERCADO_PAGO", assinaturaId: null, ...dados } });
    return (await rodada(vence + dias * 864e5, [B.tenant.id])).map((e) => e.chave).filter((c) => c.startsWith("plano-vencido"));
  };
  assert.deepEqual(await em(0.1), [], "no dia do vencimento, ainda não");
  assert.deepEqual(await em(1, { assinaturaId: "sub_x", cobrancaProvedor: null }), [], "no cartão, nunca");
  assert.deepEqual(await em(1), ["plano-vencido:2027-05-10:inicio"]);
  assert.deepEqual(await em(2), []);
  assert.deepEqual(await em(4), ["plano-vencido:2027-05-10:fim"]);
  assert.deepEqual(await em(5), []);
  assert.deepEqual(await em(6), []);
  const [email] = para(B.tenant.email).filter((m) => /venceu: o acesso vai até/.test(m.subject));
  assert.match(email.subject, /15 de maio de 2027/);
  await prisma.tenant.update({ where: { id: B.tenant.id }, data: { proximoVencimento: null, cobrancaProvedor: null } });
});

test("agenda do dia e contas da semana: de manhã, cada um com o seu", async () => {
  const dia = (h) => new Date(`2027-03-15T${h}:00-03:00`); // segunda-feira
  await prisma.compromisso.createMany({ data: [
    { tenantId: A.tenant.id, usuarioId: corretor.id, titulo: "Visita da manhã", inicio: dia("09:00"), fim: dia("10:00") },
    { tenantId: A.tenant.id, usuarioId: corretor.id, titulo: "Desmarcada", inicio: dia("11:00"), fim: dia("12:00"), status: "CANCELADO" },
    { tenantId: A.tenant.id, usuarioId: A.usuario.id, titulo: "Reunião do chefe", inicio: dia("23:00"), fim: dia("23:30") },
    { tenantId: B.tenant.id, usuarioId: B.usuario.id, titulo: "Coisa da B", inicio: dia("09:00"), fim: dia("10:00") },
  ] });
  await prisma.lancamento.createMany({ data: [
    { tenantId: A.tenant.id, tipo: "PAGAR", descricao: "Aluguel da loja", valor: "1500.10", vencimento: new Date("2027-03-12") },
    { tenantId: A.tenant.id, tipo: "PAGAR", descricao: "Internet", valor: "99.90", vencimento: new Date("2027-03-21") },
    { tenantId: A.tenant.id, tipo: "PAGAR", descricao: "Só na outra semana", valor: "1", vencimento: new Date("2027-03-22") },
    { tenantId: A.tenant.id, tipo: "RECEBER", descricao: "Já recebida", valor: "5", vencimento: new Date("2027-03-15"), pagoEm: new Date("2027-03-14") },
    { tenantId: B.tenant.id, tipo: "PAGAR", descricao: "Conta da B", valor: "7", vencimento: new Date("2027-03-16") },
  ] });
  assert.deepEqual(await rodada(dia("06:30")), []);
  await rodada(dia("07:30")); await rodada(dia("08:00"));

  const doCorretor = await chegou("caio@exemplo.test", /compromisso hoje/);
  assert.equal(doCorretor.length, 1);
  assert.match(doCorretor[0].text, /09:00 às 10:00: Visita: Visita da manhã/);
  assert.doesNotMatch(doCorretor[0].text, /Desmarcada|Reunião do chefe|Coisa da B/);
  assert.match((await chegou("chefe@exemplo.test", /compromisso hoje/))[0].text, /23:00/);

  const contas = await chegou("chefe@exemplo.test", /Contas da semana/);
  assert.equal(contas.length, 1);
  assert.match(contas[0].subject.replace(/\s/g, " "), /R\$ 1\.600,00 a pagar, R\$ 0,00 a receber/);
  assert.doesNotMatch(contas[0].text, /outra semana|Já recebida|Conta da B/);
  assert.equal(caixa.filter((m) => /Contas da semana/.test(m.subject) && m.to.includes("caio@exemplo.test")).length, 0, "o cargo do corretor não abre o financeiro");
});
