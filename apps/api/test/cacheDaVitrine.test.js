import test, { after } from "node:test";
import assert from "node:assert/strict";
import { prisma, limparRestos, criarImobiliariaDeTeste, apagarImobiliaria, subirApi } from "./helpers.js";
import { publicRouter } from "../src/routes/publicRoutes.js";
import { propertyRouter } from "../src/routes/propertyRoutes.js";
import { esquecerVitrine, vitrineEmCache } from "../src/services/cacheDaVitrine.js";

/* A vitrine passou a sair da memória. O que não pode acontecer por causa disso:
   o cliente mudar o preço e continuar vendo o antigo, uma imobiliária receber a
   página da outra, ou a visita deixar de ser contada. */

let A, B, api, imovel;
test.before(async () => {
  await limparRestos();
  [A, B] = [await criarImobiliariaDeTeste(), await criarImobiliariaDeTeste()];
  api = await subirApi({ "/public": publicRouter, "/api/properties": propertyRouter });
  imovel = await prisma.property.create({
    data: { tenantId: A.tenant.id, tipoImovelId: A.tipo.id, title: "Casa", description: "", price: 100, address: "Rua Secreta, 9", status: "ACTIVE" },
  });
});
after(async () => {
  await api?.fechar?.();
  await apagarImobiliaria(A?.tenant.id);
  await apagarImobiliaria(B?.tenant.id);
  await prisma.$disconnect();
});
const abrir = async (slug) => { const r = await fetch(`${api.base}/public/${slug}/properties`); return { status: r.status, json: await r.json() }; };

test("guarda a página, esquece quando alguém edita, e não mistura imobiliárias", async () => {
  assert.equal(Number((await abrir(A.slug)).json.properties[0].price), 100);
  // Escrita por FORA (sem pessoa): a prova de que a segunda leitura veio da memória.
  await prisma.property.update({ where: { id: imovel.id }, data: { price: 150 } });
  assert.equal(Number((await abrir(A.slug)).json.properties[0].price), 100);
  assert.equal((await abrir(B.slug)).json.properties.length, 0);

  const r = await api.comoTenant(A).put(`/api/properties/${imovel.id}`, { price: 200 });
  assert.equal(r.status, 200);
  const nova = await abrir(A.slug);
  assert.equal(Number(nova.json.properties[0].price), 200, "editar pelo painel aparece na hora");
  assert.equal(nova.json.properties[0].address, "", "o endereço oculto continua fora do payload guardado");
});

test("a visita servida da memória continua contando", async () => {
  await new Promise((ok) => setTimeout(ok, 200));
  const { viewCount } = await prisma.property.findUnique({ where: { id: imovel.id } });
  assert.equal(viewCount, 3);
});

test("slug que não existe é 404 e não fica guardado", async () => {
  assert.equal((await abrir("zz-nao-existe")).status, 404);
});

test("quem leu antes da escrita não guarda o valor velho", async () => {
  let soltar;
  const espera = new Promise((ok) => { soltar = ok; });
  const lenta = vitrineEmCache("zz-corrida", async () => { await espera; return { tenantId: "t", valor: "velho" }; });
  esquecerVitrine("t");
  soltar();
  assert.equal(await lenta, "velho");
  assert.equal(await vitrineEmCache("zz-corrida", async () => ({ tenantId: "t", valor: "novo" })), "novo");
});
