import "dotenv/config";
import { pagamentoConfigurado, tabelaDePrecos, trocarPreco } from "../src/services/pagamentoService.js";

/**
 * Muda o preço dos planos: cria os doze preços no Stripe e imprime as variáveis para colar no ambiente.
 *
 *   npm run stripe:precos -w apps/api -- --basico=99 --profissional=199 --premium=299 --flow=50             → ensaio
 *   npm run stripe:precos -w apps/api -- --basico=99 --profissional=199 --premium=299 --flow=50 --aplicar   → cria
 *
 * Só se informa o mensal: `--flow` é quanto o Omniflow soma, e o ano custa nove meses. Criar não muda o que o site
 * cobra; quem muda são as variáveis. `INFISICAL_ENV=prod` na frente para produção.
 */
const numero = (nome) => Number(process.argv.find((a) => a.startsWith(`--${nome}=`))?.split("=")[1]);
const aplicar = process.argv.includes("--aplicar");
const mensais = { BASICO: numero("basico"), PROFISSIONAL: numero("profissional"), PREMIUM: numero("premium") };
const flow = numero("flow");

async function principal() {
  if (!pagamentoConfigurado()) throw new Error("STRIPE_SECRET_KEY não configurada.");
  if (![...Object.values(mensais), flow].every((v) => v > 0)) throw new Error("Informe --basico, --profissional, --premium e --flow, em reais.");

  const conta = process.env.STRIPE_SECRET_KEY.startsWith("sk_live_") ? "PRODUÇÃO" : "testes";
  console.log(`Conta do Stripe: ${conta}\n`);

  const variavel = (id) => Object.keys(process.env).find((k) => k.startsWith("STRIPE_PRICE_") && process.env[k] === id);
  const linhas = [];
  for (const item of tabelaDePrecos(mensais, flow)) {
    // eslint-disable-next-line no-await-in-loop
    const { antigo, de, para, novo } = await trocarPreco(item, { ensaio: !aplicar });
    const nome = variavel(antigo);
    console.log(`${nome.padEnd(38)} R$ ${de} → R$ ${para}${novo === antigo ? "  (já estava)" : ""}`);
    linhas.push(`${nome}=${novo}`);
  }
  console.log(aplicar
    ? `\nCriados. Troque estas variáveis no ambiente da API:\n\n${linhas.join("\n")}`
    : "\nEnsaio: nada foi criado. Rode de novo com --aplicar.");
}

await principal().catch((e) => {
  console.error("erro:", e.message);
  process.exitCode = 1;
});
