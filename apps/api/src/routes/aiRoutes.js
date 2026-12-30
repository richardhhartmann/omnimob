import { Router } from "express";
import rateLimit from "express-rate-limit";
import { prisma } from "../db.js";
import { requireAuth } from "../middlewares/authMiddleware.js";
import { requireTenant } from "../middlewares/tenantMiddleware.js";
import { requirePermissao } from "../middlewares/permissaoMiddleware.js";
import { requirePlanoIA } from "../middlewares/planoMiddleware.js";
import {
  gerarConteudoImovel,
  melhorarDescricao,
  sugerirTituloDescricao,
  tiposDisponiveis,
  isAiEnabled,
  gerarTexto,
  mobiliarFoto,
  AMBIENTES,
  ESTILOS,
} from "../services/aiService.js";
import { planejarVitrine } from "../services/vitrineIA.js";
import { responderPergunta } from "../services/chatIA.js";

export const aiRouter = Router();

aiRouter.use(requireAuth, requireTenant);

// Lista os tipos de conteúdo que a IA sabe gerar (para o frontend montar a UI).
aiRouter.get("/tipos", (_req, res) => {
  res.json({ enabled: isAiEnabled(), tipos: tiposDisponiveis() });
});

// Daqui para baixo, todo recurso de IA exige plano Premium.
aiRouter.use(requirePlanoIA);

/* ── Perguntas sobre os dados ("quantos leads chegaram esta semana?") ─────────
   Sem permissão própria: quem decide o que dá para perguntar são os relatórios
   que o cargo já abre (`services/chatIA.js`). A conversa não é guardada; o
   navegador manda as últimas mensagens a cada pergunta. */
const limiteDoChat = rateLimit({
  windowMs: 10 * 60_000, max: 30, keyGenerator: (req) => req.authUserId, standardHeaders: true, legacyHeaders: false,
  message: { error: "Muitas perguntas em pouco tempo. Espere alguns minutos." },
});
aiRouter.post("/perguntar", limiteDoChat, async (req, res) => {
  const pergunta = String(req.body?.pergunta || "").trim();
  if (pergunta.length < 3 || pergunta.length > 1000) return res.status(400).json({ error: "Escreva a pergunta em até 1000 caracteres." });
  const historico = (Array.isArray(req.body?.historico) ? req.body.historico : []).slice(-10)
    .filter((m) => typeof m?.texto === "string" && m.texto.trim())
    .map((m) => ({ autor: m.autor === "ia" ? "ia" : "pessoa", texto: m.texto.slice(0, 2000) }));
  try {
    return res.json(await responderPergunta({ pergunta, historico, tenant: req.tenant, cargo: req.authCargo }));
  } catch (err) {
    console.error("[POST /ai/perguntar]", err);
    return err.code === "AI_DISABLED"
      ? res.status(503).json({ error: "O assistente ainda não está disponível." })
      : res.status(500).json({ error: "Não consegui responder agora. Tente de novo em instantes." });
  }
});

/* ── Assistente de vitrine ───────────────────────────────────────────────────
   "arrume a minha página e deixe com cara de imobiliária de alto padrão" vira
   uma lista de operações que o editor executa uma a uma, à vista da pessoa.

   Devolve OPERAÇÕES, e não um `showcaseConfig` pronto — ver o cabeçalho de
   `services/vitrineIA.js` para os três motivos. O curto: assim a física de
   layout continua sendo a mesma do arrasto do mouse, e dá para mostrar o robô
   trabalhando.

   `editarPagina` e não `gerenciarImoveis`: quem manda na vitrine é quem edita a
   vitrine. E `requirePlanoIA` (Premium) já vale para tudo daqui para baixo.

   O catálogo de widgets vem no corpo, do cliente. Não é descuido: a lista mora
   em `builder/data/biblioteca.jsx`, que é o que desenha a gaveta de peças, e uma
   segunda cópia aqui divergiria no primeiro widget novo. Nada aqui confia nela
   além do que o próprio cliente já sabe aplicar.
   ────────────────────────────────────────────────────────────────────────── */
aiRouter.post("/vitrine", requirePermissao("editarPagina"), async (req, res) => {
  try {
    const instrucao = String(req.body?.instrucao || "").trim();
    if (instrucao.length < 4) {
      return res.status(400).json({ error: "Escreva o que você quer que eu faça na sua vitrine." });
    }
    if (instrucao.length > 600) {
      return res.status(400).json({ error: "Pedido muito longo. Resuma em uma ou duas frases." });
    }

    const vitrine = req.body?.vitrine;
    if (!vitrine || !Array.isArray(vitrine.pecas) || vitrine.pecas.length === 0) {
      return res.status(400).json({ error: "Não recebi o estado atual da vitrine." });
    }

    const catalogo = Array.isArray(req.body?.catalogo) ? req.body.catalogo : [];
    // A lista de fontes também vem do cliente, pela mesma razão do catálogo:
    // ela mora em `builder/data/temas.js`, que é quem desenha o seletor.
    const fontes = Array.isArray(req.body?.fontes) ? req.body.fontes.map(String) : [];

    const plano = await planejarVitrine(instrucao, vitrine, catalogo, gerarTexto, fontes);

    if (plano.descartadas > 0) {
      console.warn(`[ai/vitrine] ${plano.descartadas} operação(ões) descartada(s) por não serem aplicáveis`);
    }

    return res.json(plano);
  } catch (err) {
    console.error("[POST /ai/vitrine]", err);
    const status = err.code === "AI_DISABLED" ? 503 : 500;
    return res.status(status).json({ error: err.message || "Erro ao planejar a vitrine." });
  }
});

// Gera conteúdo a partir dos dados de um imóvel (salvo OU rascunho no formulário).
// body: { imovel: {...campos}, tipos?: string[] }
aiRouter.post("/imovel/conteudo", requirePermissao("gerenciarImoveis"), async (req, res) => {
  try {
    if (!isAiEnabled()) {
      return res.status(503).json({ error: "IA indisponível: GEMINI_API_KEY não configurada." });
    }
    const { imovel, tipos } = req.body || {};
    if (!imovel || typeof imovel !== "object") {
      return res.status(400).json({ error: "Campo 'imovel' é obrigatório." });
    }
    const { resultados, erros } = await gerarConteudoImovel(imovel, tipos);
    return res.json({ resultados, erros });
  } catch (err) {
    console.error("[POST /ai/imovel/conteudo]", err);
    return res.status(500).json({ error: "Erro ao gerar conteúdo." });
  }
});

// Sugere título + descrição a partir das FOTOS + dados (multimodal).
// body: { imovel: {...campos}, imagens?: [{base64,mimeType} | {url}] }
aiRouter.post("/imovel/sugerir", requirePermissao("gerenciarImoveis"), async (req, res) => {
  try {
    if (!isAiEnabled()) {
      return res.status(503).json({ error: "IA indisponível: GEMINI_API_KEY não configurada." });
    }
    const { imovel, imagens, tiposDisponiveis } = req.body || {};
    if (!imovel || typeof imovel !== "object") {
      return res.status(400).json({ error: "Campo 'imovel' é obrigatório." });
    }
    const sugestao = await sugerirTituloDescricao(imovel, Array.isArray(imagens) ? imagens : [], Array.isArray(tiposDisponiveis) ? tiposDisponiveis : []);
    return res.json(sugestao);
  } catch (err) {
    console.error("[POST /ai/imovel/sugerir]", err);
    return res.status(500).json({ error: "Erro ao gerar sugestão." });
  }
});

// Melhora/reescreve uma descrição existente.
// body: { texto: string, imovel?: {...campos} }
aiRouter.post("/imovel/melhorar-descricao", requirePermissao("gerenciarImoveis"), async (req, res) => {
  try {
    if (!isAiEnabled()) {
      return res.status(503).json({ error: "IA indisponível: GEMINI_API_KEY não configurada." });
    }
    const { texto, imovel } = req.body || {};
    if (!texto || typeof texto !== "string") {
      return res.status(400).json({ error: "Campo 'texto' é obrigatório." });
    }
    const resultado = await melhorarDescricao(texto, imovel || {});
    return res.json({ resultado });
  } catch (err) {
    console.error("[POST /ai/imovel/melhorar-descricao]", err);
    return res.status(500).json({ error: "Erro ao melhorar descrição." });
  }
});

/* ── Mobiliar a foto de um cômodo vazio ──────────────────────────────────────
   Nada é gravado aqui: a imagem volta ao navegador, que mostra o antes e o depois.
   A aceita entra no cadastro como qualquer foto nova, e a original fica.

   Cada imagem custa cerca de US$ 0,05, e por isso há um teto por mês. A conta sai
   de `ConsumoIA`, que só anota o que o Google cobrou: falha de rede não gasta. */
export const MOBILIAS_POR_MES = { teste: 10, plano: 60 };
const ROTA_MOBILIAR = "/imovel/mobiliar";
const limiteDeMobilia = rateLimit({
  windowMs: 60_000, max: 6, keyGenerator: (req) => req.authUserId, standardHeaders: true, legacyHeaders: false,
  message: { error: "Muitas fotos de uma vez. Espere um minuto." },
});
aiRouter.post(ROTA_MOBILIAR, requirePermissao("gerenciarImoveis"), limiteDeMobilia, async (req, res) => {
  const { imagem, ambiente = "auto", estilo = "contemporaneo" } = req.body || {};
  const base64 = String(imagem?.base64 || "").replace(/^data:[^,]*,/, "");
  if (!/^image\/(jpeg|png|webp)$/.test(imagem?.mimeType) || !/^[A-Za-z0-9+/]+=*$/.test(base64)) return res.status(400).json({ error: "Envie uma foto em JPG, PNG ou WebP." });
  if (!Object.hasOwn(AMBIENTES, ambiente) || !Object.hasOwn(ESTILOS, estilo)) return res.status(400).json({ error: "Escolha um ambiente e um estilo da lista." });
  try {
    const agora = new Date();
    const teto = req.tenant.statusPagamento === "TRIAL" ? MOBILIAS_POR_MES.teste : MOBILIAS_POR_MES.plano;
    const usadas = await prisma.consumoIA.count({
      where: { tenantId: req.tenant.id, rota: { endsWith: ROTA_MOBILIAR }, createdAt: { gte: new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), 1)) } },
    });
    if (usadas >= teto) return res.status(429).json({ error: `As ${teto} fotos mobiliadas deste mês já foram usadas. A conta recomeça no dia 1º.`, code: "TETO_DO_MES" });
    return res.json({ imagem: await mobiliarFoto({ base64, mimeType: imagem.mimeType }, { ambiente, estilo }), restantes: teto - usadas - 1 });
  } catch (err) {
    console.error("[POST /ai/imovel/mobiliar]", err);
    if (err.code === "AI_DISABLED") return res.status(503).json({ error: "A IA ainda não está disponível." });
    if (err.code === "AI_EMPTY") return res.status(422).json({ error: "A IA não conseguiu mobiliar esta foto. Tente outro ambiente ou uma foto mais aberta do cômodo." });
    return res.status(502).json({ error: "Não consegui mobiliar agora. Tente de novo em instantes." });
  }
});

/* ── Reescrita em massa do acervo ─────────────────────────────────────────────
   Rodar a IA sobre dezenas de imóveis de uma vez. Inútil para quem tem quinze
   imóveis; decisivo para quem tem trezentos — que é o acervo do público que a
   gente quer no Premium.

   DOIS PASSOS, e não um. Gerar e salvar na mesma requisição significaria
   sobrescrever trinta descrições escritas à mão sem ninguém ter lido uma linha
   do que entrou no lugar — e o texto antigo não volta. Aqui o POST só GERA e
   devolve antes/depois; o PUT salva o que a pessoa aprovou.

   Isso custa uma chamada de IA só (a do POST): o PUT recebe os textos prontos,
   não gera nada. */

const TETO_MASSA = 25;

aiRouter.post("/imovel/massa", requirePermissao("gerenciarImoveis"), async (req, res) => {
  try {
    if (!isAiEnabled()) {
      return res.status(503).json({ error: "IA indisponível: GEMINI_API_KEY não configurada." });
    }
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((x) => typeof x === "string") : [];
    if (!ids.length) return res.status(400).json({ error: "Envie ao menos um imóvel." });
    if (ids.length > TETO_MASSA) {
      return res.status(400).json({ error: `Máximo de ${TETO_MASSA} imóveis por vez.` });
    }

    /* O `where` filtra por tenant ANTES de qualquer coisa: os ids vêm do corpo
       da requisição, e id vindo do cliente é a porta de entrada clássica para
       mexer no imóvel de outra imobiliária. Quem não for do tenant simplesmente
       não volta da consulta. */
    const imoveis = await prisma.property.findMany({
      where: { id: { in: ids }, tenantId: req.tenant.id },
      include: { atributos: { include: { atributo: true } } },
    });

    /* Um de cada vez, de propósito. Vinte e cinco chamadas simultâneas ao
       Gemini batem no limite de taxa da conta e voltam 429 em bloco — o que
       transformaria uma reescrita parcial numa falha inteira. Em série é mais
       lento e termina. */
    const resultados = [];
    for (const im of imoveis) {
      const ficha = {
        ...im,
        price: Number(im.price),
        atributos: im.atributos.map((a) => a.atributo?.descricao).filter(Boolean),
      };
      try {
        const texto = (im.description || "").trim();
        // Sem descrição não há o que "melhorar": aí a IA escreve do zero, a
        // partir da ficha. Mandar string vazia para melhorarDescricao devolveria
        // um texto genérico sobre nada.
        const nova = texto
          ? await melhorarDescricao(texto, ficha)
          : (await gerarConteudoImovel(ficha, ["descricao"])).resultados?.descricao || "";
        resultados.push({ id: im.id, title: im.title, antes: texto, depois: String(nova || "").trim() });
      } catch (err) {
        resultados.push({ id: im.id, title: im.title, erro: err.message });
      }
    }

    return res.json({ resultados });
  } catch (err) {
    console.error("[POST /ai/imovel/massa]", err);
    return res.status(500).json({ error: "Erro na reescrita em massa." });
  }
});

/** Salva as descrições aprovadas. Não chama IA — recebe texto pronto. */
aiRouter.put("/imovel/massa", requirePermissao("gerenciarImoveis"), async (req, res) => {
  try {
    const itens = Array.isArray(req.body?.itens) ? req.body.itens : [];
    const validos = itens.filter(
      (i) => i && typeof i.id === "string" && typeof i.descricao === "string" && i.descricao.trim(),
    );
    if (!validos.length) return res.status(400).json({ error: "Nada para salvar." });
    if (validos.length > TETO_MASSA) {
      return res.status(400).json({ error: `Máximo de ${TETO_MASSA} imóveis por vez.` });
    }

    /* updateMany com tenantId no where, um por item: `update` pelo id sozinho
       gravaria no imóvel de qualquer imobiliária que mandasse o id certo. O
       count de retorno é 0 quando o id não é deste tenant, e é assim que a
       resposta diz quantos realmente mudaram. */
    let salvos = 0;
    for (const item of validos) {
      const r = await prisma.property.updateMany({
        where: { id: item.id, tenantId: req.tenant.id },
        data: { description: item.descricao.trim() },
      });
      salvos += r.count;
    }

    return res.json({ salvos });
  } catch (err) {
    console.error("[PUT /ai/imovel/massa]", err);
    return res.status(500).json({ error: "Erro ao salvar as descrições." });
  }
});
