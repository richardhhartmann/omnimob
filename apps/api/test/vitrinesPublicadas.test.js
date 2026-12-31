import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { prisma, criarImobiliariaDeTeste, apagarImobiliaria, subirApi } from "./helpers.js";
import { publicRouter } from "../src/routes/publicRoutes.js";
import { tenantRouter } from "../src/routes/tenantRoutes.js";

/* `/vitrines` usa o nome e a marca do cliente como prova: só entra quem é cliente e autorizou. */
test("só aparece em /vitrines o cliente que autorizou", async (t) => {
  const a = await criarImobiliariaDeTeste();
  const api = await subirApi({ "/public": publicRouter, "/tenants": tenantRouter });
  const demo = process.env.DEMO_TENANT_SLUG;
  t.after(async () => {
    if (demo === undefined) delete process.env.DEMO_TENANT_SLUG; else process.env.DEMO_TENANT_SLUG = demo;
    await api.fechar(); await apagarImobiliaria(a.tenant.id); await prisma.$disconnect();
  });
  await prisma.property.create({
    data: {
      tenantId: a.tenant.id, title: "Casa", description: "x", price: 1, address: "Rua A", city: "Santos", state: "SP", status: "ACTIVE",
      tipoImovelId: a.tipo.id, images: { create: [{ tenantId: a.tenant.id, url: "https://res.cloudinary.com/x/a.jpg", position: 0 }] },
    },
  });
  const aparece = async () => (await (await fetch(`${api.base}/public/vitrines`)).json()).vitrines.some((v) => v.slug === a.slug);
  const autorizar = (usuarioId, valor) => api.comoTenant({
    slug: a.slug,
    token: jwt.sign({ userId: usuarioId, tenantId: a.tenant.id }, process.env.JWT_SECRET || "omnimob-dev-secret", { expiresIn: "10m" }),
  }).put("/tenants/me/configuracao", { aparecerNasVitrines: valor });

  assert.equal(await aparece(), false, "sem autorização");

  // Quem só edita a página salva o resto, mas não autoriza o uso da marca.
  await prisma.cargo.update({ where: { id: a.cargoComum.id }, data: { editarPagina: true } });
  const editor = await prisma.usuario.create({ data: { tenantId: a.tenant.id, cargoCodigo: a.cargoComum.id, nome: "Editor", login: `editor-${a.slug}`, senha: "x" } });
  assert.equal((await autorizar(editor.id, true)).status, 200);
  assert.equal(await aparece(), false, "o editor de página não autoriza");

  assert.equal((await autorizar(a.usuario.id, true)).status, 200);
  assert.equal(await aparece(), true, "autorizada");

  await prisma.tenant.update({ where: { id: a.tenant.id }, data: { statusPagamento: "TRIAL" } });
  assert.equal(await aparece(), false, "teste grátis não é cliente");
  await prisma.tenant.update({ where: { id: a.tenant.id }, data: { statusPagamento: "EM_DIA" } });

  process.env.DEMO_TENANT_SLUG = a.slug;
  assert.equal(await aparece(), false, "a demonstração nunca aparece, nem autorizada");
  delete process.env.DEMO_TENANT_SLUG;

  await autorizar(a.usuario.id, false);
  assert.equal(await aparece(), false, "desligou, saiu");
});
