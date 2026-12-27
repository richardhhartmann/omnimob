import test from "node:test";
import assert from "node:assert/strict";
import { prisma, criarImobiliariaDeTeste, apagarImobiliaria, subirApi } from "./helpers.js";
import { montarAvisoDeLead } from "../src/services/avisoDeLeadPorEmail.js";
import { emailLeadNovo } from "../src/services/emailTemplates.js";
import { publicRouter } from "../src/routes/publicRoutes.js";

test("o WhatsApp só aparece com telefone completo, e o texto do visitante sai escapado", () => {
  const com = (telefone) => emailLeadNovo({ imobiliaria: "Casa", nome: "Ana", telefone }).body;
  assert.match(com("(11) 98888-7777"), /wa\.me\/5511988887777/);
  assert.match(com("+55 11 98888-7777"), /wa\.me\/5511988887777/);
  assert.match(com("(55) 98888-7777"), /wa\.me\/5555988887777/); // DDD 55 não é o código do país
  assert.doesNotMatch(com("8888-7777"), /wa\.me/);

  const m = emailLeadNovo({ imobiliaria: "Casa", nome: "Ana\r\nBcc: x@y.z", mensagem: "<script>x</script>" });
  assert.doesNotMatch(m.subject, /[\r\n]/);
  assert.doesNotMatch(m.html, /<script>/);
});

test("quem recebe o aviso de lead novo", async (t) => {
  const a = await criarImobiliariaDeTeste();
  const b = await criarImobiliariaDeTeste();
  const api = await subirApi({ "/public": publicRouter });
  t.after(async () => {
    await api.fechar();
    await apagarImobiliaria(a.tenant.id);
    await apagarImobiliaria(b.tenant.id);
  });

  const imovel = await prisma.property.create({
    data: { tenantId: a.tenant.id, title: "Casa azul", description: "", price: 1, address: "Rua A, 1", status: "ACTIVE" },
  });
  const lead = await prisma.propertyLead.create({
    data: { tenantId: a.tenant.id, propertyId: imovel.id, name: "Ana", phone: "11988887777", responsavelId: a.usuario.id },
  });

  await t.test("a imobiliária e o responsável, pelo `id` da vitrine ou pelo `leadId` da captação", async () => {
    for (const dados of [{ id: lead.id }, { leadId: lead.id }]) {
      const m = await montarAvisoDeLead(a.tenant.id, dados);
      assert.deepEqual(m.to.sort(), [a.tenant.email, a.usuario.email].sort());
      assert.equal(m.subject, "Lead novo: Ana — Casa azul");
    }
  });

  await t.test("o id de um lead da A não leva nada dele para a B", async () => {
    const m = await montarAvisoDeLead(b.tenant.id, { id: lead.id });
    assert.deepEqual(m.to, [b.tenant.email]);
    assert.doesNotMatch(m.body, /Ana|Casa azul|11988887777/);
  });

  await t.test("portal sem imóvel reconhecido: não há lead gravado, e o contato chega assim mesmo", async () => {
    const m = await montarAvisoDeLead(a.tenant.id, { leadId: null, negocioId: null, nome: "Beto", telefone: "11977776666" });
    assert.deepEqual(m.to, [a.tenant.email]);
    assert.match(m.body, /Beto[\s\S]*11977776666/);
  });

  await t.test("corretor desativado e imobiliária cancelada não recebem", async () => {
    await prisma.usuario.update({ where: { id: a.usuario.id }, data: { ativo: false } });
    assert.deepEqual((await montarAvisoDeLead(a.tenant.id, { id: lead.id })).to, [a.tenant.email]);
    await prisma.tenant.update({ where: { id: a.tenant.id }, data: { statusPagamento: "CANCELADO" } });
    assert.equal(await montarAvisoDeLead(a.tenant.id, { id: lead.id }), null);
    await prisma.tenant.update({ where: { id: a.tenant.id }, data: { statusPagamento: "EM_DIA" } });
  });

  await t.test("o formulário da vitrine dispara o e-mail", async (tt) => {
    const avisos = [];
    tt.mock.method(console, "warn", (m) => avisos.push(String(m)));
    const r = await api.comoTenant({ token: "", slug: "" }).post(`/public/${a.slug}/properties/${imovel.id}/interest`, {
      name: "Carla", email: "carla@exemplo.test", phone: "11966665555",
    });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    for (let i = 0; i < 50 && !avisos.some((m) => m.includes("Lead novo: Carla")); i += 1) await new Promise((ok) => setTimeout(ok, 100));
    assert.ok(avisos.some((m) => m.includes(a.tenant.email) && m.includes("Lead novo: Carla — Casa azul")), avisos.join("\n"));
  });
});
