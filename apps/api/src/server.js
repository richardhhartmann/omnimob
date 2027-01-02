import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { prisma, plataformaExterna } from "./db.js";
import { adminRouter } from "./routes/adminRoutes.js";
import { aiRouter } from "./routes/aiRoutes.js";
import { vendaRouter } from "./routes/vendaRoutes.js";
import { relatorioRouter } from "./routes/relatorioRoutes.js";
import { iniciarRelatoriosAgendados } from "./services/relatoriosAgendados.js";
import { iniciarEmailsAgendados } from "./services/emailsAgendados.js";
import { iniciarTelemetria, medirRotas } from "./services/telemetria.js";
import { financeiroRouter } from "./routes/financeiroRoutes.js";
import { agendaRouter } from "./routes/agendaRoutes.js";
import { buscaRouter } from "./routes/buscaRoutes.js";
import { notificacaoRouter } from "./routes/notificacaoRoutes.js";
import { videoaulaRouter } from "./routes/videoaulaRoutes.js";
import { auditoriaRouter } from "./routes/auditoriaRoutes.js";
import { authRouter } from "./routes/authRoutes.js";
import { cargoRouter } from "./routes/cargoRoutes.js";
import { chamadoRouter } from "./routes/chamadoRoutes.js";
import { avaliacaoRouter } from "./routes/avaliacaoRoutes.js";
import { comunicadoRouter } from "./routes/comunicadoRoutes.js";
import { novidadeRouter, rascunhoNovidadeRouter } from "./routes/novidadeRoutes.js";
import { importacaoRouter } from "./routes/importacaoRoutes.js";
import { apiPublicaRouter } from "./routes/apiPublicaRoutes.js";
import { chavesApiRouter } from "./routes/chavesApiRoutes.js";
import { webhookRouter } from "./routes/webhookRoutes.js";
import { canaisRouter } from "./routes/canaisRoutes.js";
import { flowRouter } from "./routes/flowRoutes.js";
import { captacaoPublicaRouter, captacaoCorpoInvalido } from "./routes/captacaoPublicaRoutes.js";
import { agendarSincronizacoes } from "./services/sincronizacao.js";
import { iniciarAvisosDeLeadsParados } from "./services/leadsParados.js";
import { clienteRouter } from "./routes/clienteRoutes.js";
import { leadRouter } from "./routes/leadRoutes.js";
import { perfilBuscaRouter } from "./routes/perfilBuscaRoutes.js";
import { catalogoRouter } from "./routes/catalogoRoutes.js";
import { propertyRouter } from "./routes/propertyRoutes.js";
import { publicRouter } from "./routes/publicRoutes.js";
import { previaRouter } from "./routes/previaRoutes.js";
import { stripeWebhookRouter } from "./routes/stripeWebhookRoutes.js";
import { mercadoPagoWebhookRouter } from "./routes/mercadoPagoWebhookRoutes.js";
import { iniciarFaxinaAutomatica } from "./services/faxinaScheduler.js";
import { iniciarRelatorioMensal } from "./services/relatorioScheduler.js";
import { iniciarAvisosDeVencimento } from "./services/avisoVencimento.js";
import { socialRouter } from "./routes/socialRoutes.js";
import { socialWebhookRouter } from "./routes/socialWebhookRoutes.js";
import { tenantRouter } from "./routes/tenantRoutes.js";
import { editorVitrineRouter } from "./routes/editorVitrineRoutes.js";
import { tutorialRouter } from "./routes/tutorialRoutes.js";
import { usuarioRouter } from "./routes/usuarioRoutes.js";
import { getHealth } from "./services/healthService.js";
import { carregarHistoricoDoGitHub } from "./services/versao.js";
import { contextoDeAuditoria } from "./services/auditoria.js";
import { avisarErro } from "./services/avisoDeErro.js";
import { ipDoCliente } from "./middlewares/ipDoCliente.js";

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 4000);

app.set("trust proxy", 1);
app.use(ipDoCliente);

/* ── Cabeçalhos de segurança ────────────────────────────────────────────────
   Primeiro middleware da pilha, antes até do CORS: o que ele faz é carimbar a
   resposta, e resposta que sai por um caminho curto (um 403 do CORS, por
   exemplo) também precisa do carimbo.

   Duas coisas ficam desligadas, e as duas por motivo concreto:

   `contentSecurityPolicy` — a política padrão do helmet é feita para quem serve
   aplicação web. Esta API serve JSON, XML e as páginas de prévia
   (`previaRoutes`), que são HTML mínimo com Open Graph para o robô do WhatsApp
   ler. A CSP padrão bloquearia os estilos embutidos ali sem proteger nada: não
   existe sessão de navegador nesta origem para um XSS roubar — a autenticação é
   por cabeçalho `Authorization`, não por cookie.

   `crossOriginResourcePolicy` — o padrão é `same-origin`, e o front vive em
   outro domínio (`omnimob.app` chamando `api.omnimob.app`). Deixá-lo no padrão
   derrubaria a aplicação inteira. `cross-origin` aqui não afrouxa nada que o
   CORS já não governe logo abaixo, e ele governa com lista fechada.

   O resto entra como vem: HSTS, nosniff, no-referrer, frameguard, e o
   `X-Powered-By: Express` para de anunciar o que roda aqui. */
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginEmbedderPolicy: false,
    // Um ano, incluindo subdomínios — `api.omnimob.app` e as vitrines em
    // `<slug>.omnimob.app` só respondem em HTTPS.
    hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
  })
);

const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(",").map((o) => o.trim()).filter(Boolean)
  : [];

/* O atalho de localhost existe porque o Vite troca de porta sozinho quando a
   5173 está ocupada, e ninguém quer editar ALLOWED_ORIGINS por causa disso.
   Mas ele vale só fora de produção: com `credentials: true`, uma origem
   permitida pode ler resposta autenticada, e "qualquer localhost" é uma porta
   aberta que não tem por que existir no servidor público. Em produção manda a
   lista, e só ela. */
const ehProducao = process.env.NODE_ENV === "production";

/* ─── Domínios próprios das imobiliárias ─────────────────────────────────────
   Quando uma imobiliária traz o domínio dela, a vitrine passa a ser servida em
   `imobiliaria.com.br` e o navegador chama a API com ESSA origem — que não está
   (nem poderia estar) na lista fixa do ALLOWED_ORIGINS.

   Consultar o banco a cada preflight seria caro: hoje uma consulta trivial leva
   ~900 ms em produção, e preflight acontece antes de praticamente toda
   requisição. Então mantemos a lista em memória e recarregamos por tempo.

   A janela é curta porque o custo de estar desatualizado é assimétrico: um
   domínio recém-ativado que ainda não entrou no cache só falha por menos de um
   minuto, enquanto um cache longo faria a vitrine do cliente parecer quebrada
   logo depois de ele configurar tudo certo. */
const JANELA_DOMINIOS_MS = 60_000;
let dominiosCache = { em: 0, lista: [] };

/* Subdomínios da própria casa: `<slug>.omnimob.app`.

   Cada vitrine servida por subdomínio chama esta API com aquela origem, que não
   está (nem faria sentido estar) na lista fixa. Consultar o banco por tenant
   seria absurdo: o subdomínio JÁ é nosso por construção — ninguém de fora
   consegue um endereço abaixo de omnimob.app, porque o DNS é nosso.

   Por isso vale a forma, não a lista. Um rótulo só, sem ponto no meio: assim
   `a.b.omnimob.app` não passa. */
const RAIZ_VITRINE = (process.env.VITRINE_DOMINIO_RAIZ || "omnimob.app").replace(/\./g, "\\.");
const SUBDOMINIO_NOSSO = new RegExp(`^https://[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.${RAIZ_VITRINE}$`);

async function dominiosDeClientes() {
  if (Date.now() - dominiosCache.em < JANELA_DOMINIOS_MS) return dominiosCache.lista;
  try {
    const linhas = await prisma.tenant.findMany({
      where: { dominioStatus: "ATIVO", dominioProprio: { not: null }, ativo: true },
      select: { dominioProprio: true },
    });
    // Cada domínio vale por si e pelo www — a Vercel serve os dois, e o cliente
    // pode ter divulgado qualquer um dos dois.
    const lista = linhas.flatMap((l) => [
      `https://${l.dominioProprio}`,
      `https://www.${l.dominioProprio}`,
    ]);
    dominiosCache = { em: Date.now(), lista };
    return lista;
  } catch (erro) {
    // Banco fora do ar não pode derrubar o CORS de quem já estava na lista fixa:
    // devolvemos o último cache conhecido e seguimos.
    console.warn(`[cors] não consegui recarregar domínios de clientes: ${erro.message}`);
    return dominiosCache.lista;
  }
}

app.use(
  cors({
    origin: async (origin, callback) => {
      if (!origin) return callback(null, true);

      if (!ehProducao && /^http:\/\/localhost(:\d+)?$/.test(origin)) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      if (SUBDOMINIO_NOSSO.test(origin)) return callback(null, true);
      if ((await dominiosDeClientes()).includes(origin)) return callback(null, true);
      // Diagnóstico: sem isto, "Not allowed by CORS" não diz qual origem chegou
      // nem o que o servidor considera permitido — impossível de depurar no Render.
      console.warn(
        `[cors] Origin recusada: "${origin}" — permitidas: ${allowedOrigins.join(", ") || "(nenhuma)"}`
      );
      callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

// Webhook do Meta — montado ANTES do express.json() e com corpo cru, pois a
// validação de assinatura (X-Hub-Signature-256) exige o body sem parsing.
app.use("/api/social/webhook", express.raw({ type: "*/*" }), socialWebhookRouter);
// Mesmo motivo: a assinatura do Stripe é sobre os bytes crus do corpo.
app.use("/api/webhooks/stripe", express.raw({ type: "*/*" }), stripeWebhookRouter);
// E o mesmo para o Mercado Pago, que assina `id;request-id;ts` com HMAC.
app.use("/api/webhooks/mercadopago", express.raw({ type: "*/*" }), mercadoPagoWebhookRouter);

/* A API da imobiliária aceita XML no corpo, e para isso precisa do texto CRU.

   Montado antes do `express.json()` e restrito por tipo: o parser de JSON não
   sabe o que fazer com `application/xml` e deixaria `req.body` vazio, o que
   apareceria do outro lado como "nenhum registro no corpo" — a mensagem que
   menos ajuda a descobrir que o problema é o cabeçalho. Só o `text` roda para
   estes tipos; JSON continua caindo no parser de sempre, logo abaixo. */
app.use("/api/v1", express.text({ type: ["application/xml", "text/xml"], limit: "12mb" }));

// Limite maior que o padrão (100kb) para acomodar imagens em base64 enviadas
// à IA (rota /api/ai/imovel/sugerir). Demais rotas continuam pequenas.
app.use(express.json({
  limit: "12mb",
  /* ── O CORPO CRU, GUARDADO AO PASSAR ──────────────────────────────────────
     O webhook de captação do Flow confere a assinatura HMAC do corpo, e para
     isso precisa dos BYTES EXATOS que chegaram. Recalcular sobre
     `JSON.stringify(req.body)` não funciona: a ordem das chaves e o espaçamento
     mudam na ida e volta pelo parser, e a assinatura nunca bateria — o sintoma
     seria "todo lead do ZAP chega com assinatura inválida", sem pista nenhuma.

     Os outros dois webhooks (Meta e Stripe) resolvem isso montando o router
     ANTES deste parser, com `express.raw`. Aqui não dá: a rota de captação
     precisa do JSON já interpretado no caso comum, em que a fonte não assina.
     Guardar de passagem custa uma referência ao Buffer que já existe.

     Só quando há corpo: `verify` roda para toda requisição, e criar a
     propriedade em GETs vazios seria trabalho por nada. */
  verify: (req, _res, buf) => {
    if (buf?.length) req.rawBody = buf.toString("utf8");
  },
}));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  message: { error: "Muitas tentativas de login. Tente novamente em 15 minutos." },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
});

const generalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
});

/* Abre o contexto da requisição para a trilha de auditoria. Vem antes das
   rotas e depois do parser: o "quem" é preenchido pela autenticação lá dentro,
   mas o objeto precisa existir antes dela para poder ser preenchido. */
app.use(contextoDeAuditoria);
app.use(medirRotas);

app.use(generalLimiter);

app.get("/health", async (_req, res) => {
  const health = await getHealth();
  res.status(health.status === "ok" ? 200 : 503).json(health);
});

app.use("/api/admin", adminRouter);
app.use("/api/auth", authLimiter, authRouter);
app.use("/api/tenants", tenantRouter);
/* O rascunho, a publicação e as versões do editor de vitrine (ver o cabeçalho
   do router). Fora de `/api/tenants` para não disputar rota com o `PUT /me`. */
app.use("/api/editor-vitrine", editorVitrineRouter);
app.use("/api/catalogos", catalogoRouter);
app.use("/api/properties", propertyRouter);
app.use("/api/leads", leadRouter);
app.use("/api/auditoria", auditoriaRouter);
app.use("/api/perfis-busca", perfilBuscaRouter);
app.use("/api/usuarios", usuarioRouter);
app.use("/api/tutorial", tutorialRouter);
app.use("/api/chamados", chamadoRouter);
app.use("/api/avaliacoes", avaliacaoRouter);
app.use("/api/comunicados", comunicadoRouter);
/* A rotina de terça entrega o rascunho com a chave própria (NOVIDADES_TOKEN):
   montada ANTES, senão o `requireAuth` do router da imobiliária a engoliria. */
app.use("/api/novidades/rascunho", rascunhoNovidadeRouter);
app.use("/api/novidades", novidadeRouter);
app.use("/api/importacao", importacaoRouter);
app.use("/api/chaves-api", chavesApiRouter);
app.use("/api/webhooks-saida", webhookRouter);
app.use("/api/canais", canaisRouter);
/* ─── Omnimob Flow ──────────────────────────────────────────────────────────

   ── POR QUE O WEBHOOK NÃO MORA EM /api/flow ──────────────────────────────

   Ele morava, em `/api/flow/captacao/:chave`, e a montagem parecia certa: o
   público antes do autenticado, o mais específico primeiro. Estava errada de
   um jeito que só apareceu no navegador.

   `GET /api/flow/captacao/:chave` casa com QUALQUER coisa naquela posição —
   inclusive com `fontes` e `eventos`, que são as rotas de GERÊNCIA do painel.
   O resultado: a tela de captação pedia a lista de fontes e recebia "fonte não
   encontrada" 404, porque o webhook tinha interpretado a palavra "fontes" como
   uma chave de portal.

   Trocar a ordem não resolve — inverter só transfere o problema para o lead,
   que passaria a levar 401. O que resolve é o webhook não compartilhar prefixo
   com nada autenticado. Em `/api/captacao` ele fica sozinho, e a colisão deixa
   de ser possível em vez de ficar contornada.

   Também lê melhor no painel do portal, que é onde a URL é colada. */
app.use("/api/captacao", captacaoPublicaRouter);
/* Tratador de erro da captação, logo depois do router e ANTES do geral: corpo
   ilegível vira 200 com o corpo cru registrado, em vez de 500 sem rastro.
   Ver o cabeçalho de `captacaoCorpoInvalido`. */
app.use("/api/captacao/:chave", captacaoCorpoInvalido);
app.use("/api/flow", flowRouter);
/* A API pública da imobiliária.

   Passa pelo `generalLimiter` (300/min por IP) como todo o resto, E tem um teto
   próprio por CHAVE dentro do router. Os dois medem coisas diferentes de
   propósito: o de IP protege o processo de um cliente barulhento, o de chave
   impede que UMA integração descontrolada consuma a cota da imobiliária
   inteira. Quem bater no de IP primeiro depende de quantas integrações a mesma
   máquina hospeda. */
app.use("/api/v1", apiPublicaRouter);
app.use("/api/cargos", cargoRouter);
app.use("/api/clientes", clienteRouter);
app.use("/api/social", socialRouter);
app.use("/api/ai", aiRouter);
app.use("/api/vendas", vendaRouter);
app.use("/api/relatorios", relatorioRouter);
app.use("/api/financeiro", financeiroRouter);
app.use("/api/agenda", agendaRouter);
app.use("/api/busca", buscaRouter);
app.use("/api/notificacoes", notificacaoRouter);
app.use("/api/videoaulas", videoaulaRouter);
app.use("/public", publicRouter);
/* Prévia de link para robôs de rede social. Montado ANTES de qualquer coisa que
   pudesse capturar `/previa/*`, e fora do `publicRouter` porque devolve HTML, e
   não JSON — misturar os dois no mesmo router faria o tratamento de erro comum
   responder JSON para um robô que só entende marcação. */
app.use("/previa", previaRouter);

app.use((error, req, res, _next) => {
  console.error(error);
  /* ── 500 É PARA DEFEITO NOSSO ─────────────────────────────────────────────
     O `express.json()` lança com `status: 400` quando o CLIENTE manda um corpo
     ilegível, e devolver 500 nesse caso mente duas vezes: diz ao cliente que o
     problema é nosso, e some com o caso de dentro de qualquer investigação de
     erro de servidor. Só 4xx é repassado — qualquer outra coisa continua 500,
     porque erro sem status é erro que ninguém previu. */
  const status = error?.status || error?.statusCode;
  if (Number.isInteger(status) && status >= 400 && status < 500) {
    return res.status(status).json({ error: "Requisição inválida." });
  }
  // O 500 que ninguém previu vai para a mesma caixa dos erros do navegador.
  avisarErro({ origem: "servidor", mensagem: error?.message || String(error), pilha: error?.stack, url: `${req.method} ${req.originalUrl}` });
  res.status(500).json({ error: "Erro interno no servidor." });
});

app.listen(port, () => {
  console.log(`API rodando em http://localhost:${port}`);
  /* Dito no boot porque é o tipo de coisa que se esquece: com isto ligado, o
     login e a tela de usuários do super-admin mexem no banco compartilhado —
     normalmente o de produção. Ver `db.js`. */
  if (plataformaExterna) console.log("Super-admin: em banco externo (PLATAFORMA_DATABASE_URL) — as contas são as de produção.");
  carregarHistoricoDoGitHub();
  // Só liga com FAXINA_AUTOMATICA=true — ver o porquê em faxinaScheduler.js.
  iniciarFaxinaAutomatica();
  iniciarRelatorioMensal();
  /* Avisa antes de a conta vencer. Nasceu com o Pix, que não renova sozinho —
     ver o cabeçalho de `avisoVencimento.js`. Mesma trava de instância única. */
  iniciarAvisosDeVencimento();
  /* Lead aberto em que ninguém encosta há X horas. Mesma trava de instância
     única (`LEADS_PARADOS_AUTOMATICO=true`); ver `leadsParados.js`. */
  iniciarAvisosDeLeadsParados();
  /* Releitura das fontes de importação guardadas. Mesma trava dos dois acima:
     só com `SINCRONIZACAO_AUTOMATICA=true`, porque com mais de uma instância no
     ar todas leriam as mesmas fontes ao mesmo tempo. */
  agendarSincronizacoes();
  iniciarRelatoriosAgendados();
  iniciarEmailsAgendados();
  iniciarTelemetria();
});