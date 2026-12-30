import test from "node:test";
import assert from "node:assert/strict";
import { PREFIXO, prisma, limparRestos, subirApi } from "./helpers.js";
import { publicRouter } from "../src/routes/publicRoutes.js";
import { assinarConvite } from "../src/services/trialService.js";
import { trialSchema } from "../src/validators/interesseValidators.js";

/* O interruptor do Omniflow na landing só mudava o preço: quem o ligava recebia o teste sem o módulo. */

let api;
test.before(async () => { await limparRestos(); api = await subirApi({ "/public": publicRouter }); });
test.after(async () => { await api?.fechar(); await limparRestos(); await prisma.$disconnect(); });

test("o pedido leva a escolha, e sem ela o teste é só do Omnimob", () => {
  const pedido = { imobiliaria: "Casa Nova", email: "a@exemplo.test", planoDesejado: "BASICO" };
  assert.equal(trialSchema.parse({ ...pedido, comFlow: true }).comFlow, true);
  assert.equal(trialSchema.parse(pedido).comFlow, false);
});

for (const [caso, comFlow, modulos] of [["com", true, ["HUB", "FLOW"]], ["sem", undefined, ["HUB"]]]) {
  test(`o teste ${caso} o Omniflow nasce com os módulos ${modulos.join(" e ")}`, async () => {
    const slug = `${PREFIXO}${caso}-flow`;
    const token = assinarConvite({ imobiliaria: "Casa Nova", email: `${slug}@exemplo.test`, planoDesejado: "PROFISSIONAL", comFlow, slug });
    const r = await fetch(`${api.base}/public/trial/confirmar`, { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost:5173" }, body: JSON.stringify({ token }) });
    assert.ok(r.ok, `${r.status} ${await r.clone().text()}`);
    const tenant = await prisma.tenant.findUnique({ where: { slug } });
    assert.deepEqual([tenant.plano, tenant.modulos], ["PROFISSIONAL", modulos]);
  });
}
