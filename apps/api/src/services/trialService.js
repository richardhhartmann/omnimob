import jwt from "jsonwebtoken";
import { JWT_SECRET } from "./segredos.js";
import { getGlobalPrisma } from "./tenantRegistry.js";
import { provisionTenant, senhaTemporaria } from "./provisioningService.js";
import { FLOW, HUB } from "./modulos.js";
import { sendEmail } from "./notificationService.js";
import { emailTrialExpirado } from "./emailTemplates.js";
import { enderecoDaVitrine } from "./dominioService.js";
import { slugsProtegidos } from "./tenantProtegido.js";
import { renovaSozinho } from "./pagamentos.js";
import { diasAte } from "./avisoVencimento.js";

/**
 * ─── Trial Service ───────────────────────────────────────────────────────────
 * Auto-atendimento do teste grátis: alguém preenche nome + e-mail na landing e
 * sai com um tenant funcionando, pronto para receber os imóveis dele.
 *
 * SEM IMÓVEIS DE EXEMPLO. O ambiente nasce vazio, para teste e para quem paga.
 * A vitrine de demonstração parecia hospitalidade e cobrava caro: o cliente
 * abria a própria página pública e via anúncio que não é dele, precisava fazer
 * faxina antes de usar, e corria o risco de um "Apartamento 2 quartos com
 * varanda" fictício ficar no ar para o cliente final dele. Quem entra agora
 * cadastra o primeiro imóvel — que é justamente o que o tour guiado ensina.
 *
 * DECISÃO CENTRAL: o trial NÃO é um ambiente à parte. Ele nasce como um tenant
 * de verdade, no mesmo lugar onde tenants pagantes vivem, e só se distingue
 * pelo `statusPagamento = TRIAL` e pela data em `proximoVencimento`. Converter
 * em cliente é virar essa chave — sem migrar dado nenhum, e sem o cliente
 * perder o que montou durante o teste. Se o teste morasse em outro banco, a
 * conversão exigiria migração justamente no momento mais sensível da relação.
 */

const DIAS_DE_TRIAL = 14;
/* ── Quanto tempo os dados sobrevivem ao vencimento ──────────────────────────
   Dois prazos, e a diferença entre eles é deliberada.

   TRIAL: 30 dias. Quem testou e não assinou tem, na maioria dos casos, um
   punhado de imóveis de experiência. A janela existe para o caso de a pessoa
   voltar e fechar negócio.

   PAGANTE: 90 dias. Aqui é o acervo real de uma empresa — anos de cadastro,
   fotos, histórico de leads e vendas. E o motivo mais comum de uma conta virar
   ATRASADO não é desistência: é cartão vencido, troca de titular do cartão,
   boleto que não chegou. Apagar isso em trinta dias significaria destruir o
   trabalho de um cliente por um problema administrativo que quase sempre se
   resolve — e "quase sempre" não é bom o suficiente quando a alternativa é
   irreversível.

   Noventa dias também dá tempo de a cobrança falhar, o time perceber, tentar
   contato e a pessoa responder — um ciclo que trinta dias não cobrem. */
const DIAS_ATE_REMOVER = 30;
const DIAS_ATE_REMOVER_PAGANTE = 90;

/** Prazo de graça desta conta, conforme o que ela era quando venceu. */
export function diasDeGraca(statusPagamento) {
  return statusPagamento === "TRIAL" ? DIAS_ATE_REMOVER : DIAS_ATE_REMOVER_PAGANTE;
}

/* Quem paga por Pix (ou foi ativado à mão) não renova sozinho: vencido o período,
   ainda entra por estes dias, e só então o acesso é suspenso. Quem está no cartão
   não passa por aqui: a recusa é o Stripe que avisa. */
export const DIAS_DE_TOLERANCIA = 5;

/** O último dia de acesso de uma conta que não renova sozinha, ou `null`. */
export function acessoAte(tenant) {
  if (tenant?.statusPagamento !== "EM_DIA" || !tenant.proximoVencimento || renovaSozinho(tenant)) return null;
  return new Date(new Date(tenant.proximoVencimento).getTime() + DIAS_DE_TOLERANCIA * 86400000);
}

/* Quanto tempo ainda resta DEPOIS do vencimento.

   Existe porque `diasRestantes` da rota de situação é cortado em zero: ele
   responde "quanto falta para vencer", e depois do vencimento a resposta certa
   passa a ser outra pergunta — "quanto falta para os dados sumirem".

   A conta sai da MESMA constante que a faxina usa para apagar. Repetir o número
   na tela seria a forma mais fácil de prometer trinta dias e remover em vinte:
   quem mexesse no prazo mexeria num lugar só, e o outro seguiria mentindo. */
export function situacaoDeGraca(tenant = {}) {
  const { statusPagamento, proximoVencimento, suspensoEm = null, ativo = true } = tenant;
  if (!proximoVencimento) return null;
  const ate = acessoAte(tenant);
  const vence = new Date(proximoVencimento);
  const prazo = diasDeGraca(statusPagamento);
  /* De onde o prazo conta: da SUSPENSÃO quando ela já aconteceu, do vencimento
     enquanto não aconteceu. É a mesma regra da faxina — e tem que ser, senão a
     tela promete uma data e a remoção obedece outra. */
  const inicio = suspensoEm ? new Date(suspensoEm) : ate || vence;
  const removidoEm = new Date(inicio.getTime() + prazo * 86400000);
  const agora = Date.now();
  return {
    // No cartão, a data passa horas antes de a cobrança do mês cair: isso não é vencer.
    venceu: vence.getTime() <= agora && (statusPagamento !== "EM_DIA" || Boolean(ate)),
    acessoAte: ate,
    // A conta só é desativada quando a faxina roda; entre o vencimento e a
    // varredura a pessoa ainda entra. Os dois estados são diferentes na tela.
    suspenso: !ativo,
    diasDeGraca: prazo,
    removidoEm,
    diasAteRemocao: Math.max(0, Math.ceil((removidoEm.getTime() - agora) / 86400000)),
  };
}

/* Prazo extra que a pesquisa do painel pode dar, UMA vez por imobiliária.
   Sete dias é escolha de negócio: é folga suficiente para quem estava sem
   tempo de testar, e curto o bastante para não virar um segundo teste — quem
   precisa de mais que isso é conversa com o time, não botão na tela. */
export const DIAS_DE_EXTENSAO = 7;

const CARGO_ADMIN = "Administrador";

export function fimDoTrial(inicio = new Date()) {
  const fim = new Date(inicio);
  fim.setDate(fim.getDate() + DIAS_DE_TRIAL);
  return fim;
}

// ─── Convite por link mágico ─────────────────────────────────────────────────

/* O tenant só nasce depois que a pessoa clica no link que recebeu por e-mail.
   Isso prova que o endereço é dela — sem isso, qualquer um cria ambientes em
   nome de terceiros e a base enche de cadastro falso.

   O convite é um JWT assinado, não uma linha no banco: assim não há tabela
   nova (nem migração), nem lixo de convites nunca confirmados para limpar
   depois. O preço é não conseguir revogar um convite já emitido — aceitável
   para uma janela de 30 minutos. Cliques repetidos são barrados por
   `trialExistenteParaEmail`, que também serve de trava de abuso: um teste por
   e-mail. */
const VALIDADE_CONVITE = "30m";
export function assinarConvite(dados, proposito = "trial") {
  return jwt.sign({ ...dados, proposito }, JWT_SECRET, { expiresIn: VALIDADE_CONVITE });
}

/** @throws {Error} com `.code` "CONVITE_INVALIDO" | "CONVITE_EXPIRADO" */
export function lerConvite(token, proposito = "trial") {
  try {
    const dados = jwt.verify(token, JWT_SECRET);
    if (dados.proposito !== proposito) throw new Error("propósito inesperado");
    return dados;
  } catch (erro) {
    const err = new Error(
      erro.name === "TokenExpiredError"
        ? "Este link expirou. Peça um novo teste."
        : "Link inválido.",
    );
    err.code = erro.name === "TokenExpiredError" ? "CONVITE_EXPIRADO" : "CONVITE_INVALIDO";
    throw err;
  }
}

/** Um teste por e-mail: barra tanto o clique duplo quanto a criação em série. */
export async function trialExistenteParaEmail(email) {
  const prisma = getGlobalPrisma();
  return prisma.tenant.findFirst({
    where: { email, statusPagamento: "TRIAL" },
    select: { id: true, slug: true, name: true, proximoVencimento: true },
  });
}

// ─── Slug ────────────────────────────────────────────────────────────────────

export const RESERVADOS = new Set([
  "admin", "api", "app", "www", "omnimob", "domus", "painel", "public", "static",
  "login", "vitrine", "suporte", "contato", "blog", "teste", "demo",
]);

// Mesmo mínimo do nome da imobiliária (trialSchema): um nome aceito no
// formulário não pode gerar um slug recusado aqui.
export const SLUG_MIN = 2;

export function slugify(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // tira acentos separados pelo NFD
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

/**
 * Slug livre a partir do nome. Colisão ganha sufixo numérico — o nome da
 * imobiliária não é único no mundo real, então duas "Imobiliária Central"
 * precisam conviver.
 */
export async function gerarSlugUnico(nome) {
  const prisma = getGlobalPrisma();
  const base = slugify(nome) || "imobiliaria";
  const inicial = RESERVADOS.has(base) ? `${base}-imoveis` : base;

  for (let i = 0; i < 50; i += 1) {
    const tentativa = i === 0 ? inicial : `${inicial}-${i + 1}`;
    // eslint-disable-next-line no-await-in-loop
    const existe = await prisma.tenant.findUnique({ where: { slug: tentativa }, select: { id: true } });
    if (!existe) return tentativa;
  }
  return `${inicial}-${Date.now().toString(36)}`;
}

/**
 * O slug deste nome está livre?
 *
 * Complementa `gerarSlugUnico` em vez de substituí-lo, e a diferença é de
 * INTENÇÃO: lá o objetivo é sempre sair com um endereço válido (colisão vira
 * "-2"), aqui é dizer um sim ou um não para quem ainda está digitando. Sufixo
 * numérico resolve o banco e estraga a marca — ninguém quer descobrir depois
 * que a vitrine dele mora em /vitrine/imobiliaria-central-3. Melhor avisar
 * enquanto o nome ainda pode mudar.
 *
 * @returns {Promise<{ slug: string, disponivel: boolean, motivo: string|null }>}
 *   motivo: "curto" | "invalido" | "reservado" | "ocupado" | null
 */
export async function verificarSlug(nome) {
  const slug = slugify(nome);
  const bruto = String(nome || "").trim();

  if (!slug) return { slug: "", disponivel: false, motivo: bruto ? "invalido" : "curto" };
  if (slug.length < SLUG_MIN) return { slug, disponivel: false, motivo: "curto" };
  if (RESERVADOS.has(slug)) return { slug, disponivel: false, motivo: "reservado" };

  const prisma = getGlobalPrisma();
  const existe = await prisma.tenant.findUnique({ where: { slug }, select: { id: true } });
  if (existe) return { slug, disponivel: false, motivo: "ocupado" };

  return { slug, disponivel: true, motivo: null };
}

/* Mensagens em um lugar só: a rota de verificação, a de criação e a landing
   precisam dizer a mesma coisa sobre o mesmo nome. */
export const MOTIVO_SLUG = {
  curto: "Nome curto demais. Use pelo menos duas letras.",
  invalido: "Use letras ou números no nome da imobiliária.",
  reservado: "Este nome é reservado pela Omnimob. Escolha outro.",
  ocupado: "Este nome já está em uso por outra imobiliária. Escolha outro.",
};

// ─── Criação do trial ────────────────────────────────────────────────────────

/**
 * Cria o tenant de teste completo e devolve as credenciais de acesso.
 *
 * Todo tenant nasce em teste — não existe mais entrada pagando de cara. O
 * parâmetro `emTeste` sumiu junto com aquele fluxo: um booleano que só recebia
 * `true` é uma bifurcação que ninguém percorre e que engana quem lê depois.
 *
 * `slugEscolhido` é o endereço que a landing conferiu e mostrou para a pessoa
 * antes de ela pedir o teste — ele vem junto no convite para o ambiente nascer
 * exatamente no endereço prometido. Entre o pedido e o clique no e-mail cabem
 * até 30 minutos, e nesse intervalo alguém pode ter levado o mesmo nome: aí, e
 * só aí, cai no sufixo numérico de `gerarSlugUnico` — um endereço com "-2" é
 * melhor que recusar um teste que já foi confirmado.
 *
 * @returns {{ tenant, login, senha, expiraEm, imoveis, aviso }}
 */
export async function criarTrial({ imobiliaria, email, telefone = "", plano = "PREMIUM", comFlow = false, slugEscolhido = "" }) {
  const prisma = getGlobalPrisma();
  const preferido = slugEscolhido ? await verificarSlug(slugEscolhido) : null;
  const slug = preferido?.disponivel ? preferido.slug : await gerarSlugUnico(imobiliaria);
  if (slugEscolhido && slug !== slugEscolhido) {
    console.warn(`[trial] slug "${slugEscolhido}" ficou indisponível entre o convite e a confirmação; usando "${slug}".`);
  }
  const expiraEm = fimDoTrial();
  const senha = senhaTemporaria();
  const login = `admin-${slug}`.slice(0, 60);

  const { tenant, adminCreated, warning } = await provisionTenant({
    name: imobiliaria,
    slug,
    email,
    whatsapp: telefone,
    // O plano vem da escolha feita na landing e vale durante todo o teste: a
    // pessoa experimenta o que pretende contratar, não uma versão maior que ela
    // vai perder ao assinar.
    plano,
    modulos: comFlow ? [HUB, FLOW] : [HUB],
    statusPagamento: "TRIAL", // vira EM_DIA só depois da cobrança passar
    proximoVencimento: expiraEm,
    adminLogin: login,
    adminSenha: senha,
  });

  // provisionTenant não lança quando o cargo base não existe — ele avisa. Sem
  // usuário não há como entrar, então isso é falha de verdade para este fluxo.
  if (!adminCreated) {
    await prisma.tenant.delete({ where: { id: tenant.id } }).catch(() => {});
    const err = new Error(warning || `Não foi possível criar o acesso (cargo '${CARGO_ADMIN}' existe?).`);
    err.code = "SEM_ADMIN";
    throw err;
  }

  /* `imoveis` e `aviso` continuam no retorno, sempre zerados, porque as rotas
     que chamam isto ainda os repassam adiante. Tirá-los daqui seria mudar o
     contrato em quatro lugares de uma vez; deixá-los explícitos deixa claro
     que ninguém mais semeia nada. */
  return { tenant, login, senha, expiraEm, imoveis: 0, aviso: null };
}

// ─── Faxina ──────────────────────────────────────────────────────────────────

/**
 * Trials vencidos: desativa os que passaram da data e remove os que estão
 * vencidos há muito tempo. Sem isso, em alguns meses sobram milhares de tenants
 * abandonados — e, pior, com os slugs bons ocupados.
 *
 * `aplicar: false` (padrão) só relata o que seria feito. Remoção é irreversível
 * e cascateia para imóveis, fotos, leads e usuários — não é coisa para disparar
 * sem olhar antes.
 */
export async function limparTrials({ aplicar = false, somenteIds = null } = {}) {
  const prisma = getGlobalPrisma();
  const agora = new Date();

  /* ── As sessões encerradas que já venceram ─────────────────────────────────

     Cada logout grava uma linha em `SessaoRevogada` para invalidar o token
     antes da hora dele. Passado o vencimento do token, a linha não serve mais
     para nada — ele já não vale por conta própria.

     Sem esta limpeza a tabela cresceria para sempre, e ela é consultada em TODA
     requisição autenticada (ver `authMiddleware`).

     Fora do `aplicar`: apagar linha vencida não é decisão de negócio como
     desativar uma imobiliária é, e o ensaio da faxina não precisa "propor"
     recolher lixo. Falha aqui não pode derrubar o resto da faxina. */
  await prisma.sessaoRevogada
    .deleteMany({ where: { expiraEm: { lt: agora } } })
    .then((r) => { if (r.count) console.log(`[faxina] ${r.count} sessão(ões) encerrada(s) já vencida(s) removida(s).`); })
    .catch((e) => console.warn("[faxina] não limpei as sessões revogadas:", e.message));

  /* Recorte opcional. A faxina de verdade nunca passa `somenteIds` — ela varre
     tudo, que é o trabalho dela.

     Ele existe porque esta função DESATIVA E APAGA, e o teste dela roda contra
     o banco de desenvolvimento (ver `test/helpers.js`). Sem o recorte, um único
     `limparTrials({ aplicar: true })` na suíte levaria junto qualquer conta
     vencida de verdade que estivesse ali — inclusive as que a pessoa usa para
     trabalhar. */
  /* A imobiliária de demonstração fica fora da faxina, sempre — mesmo que
     alguém a tenha posto em TRIAL à mão. Ver `tenantProtegido.js`. */
  const recorte = {
    ...(somenteIds?.length ? { id: { in: somenteIds } } : {}),
    slug: { notIn: slugsProtegidos() },
  };
  const limiteTrial = new Date(agora.getTime() - DIAS_ATE_REMOVER * 86400000);
  const limitePagante = new Date(agora.getTime() - DIAS_ATE_REMOVER_PAGANTE * 86400000);

  /* ── TRIAL E PLANO PAGO VENCIDO ────────────────────────────────────────────
     Cobria só `TRIAL`. Um cliente pagante cujo pagamento parou virava
     `ATRASADO` e ficava ali para sempre: continuava com acesso, continuava
     ocupando o slug, e ninguém era avisado de nada.

     Os dois casos são a mesma pergunta — "o acesso a esta conta ainda vale?" —
     e merecem o mesmo desfecho: desativa, avisa, e remove depois do prazo.

     `CANCELADO` fica de FORA de propósito: quem cancelou já foi tratado pelo
     fluxo de cancelamento, que respeita o período já pago. Varrer por aqui
     encurtaria o que a pessoa comprou. */
  const VENCIVEIS = ["TRIAL", "ATRASADO"];

  const vencidas = await prisma.tenant.findMany({
    where: { ...recorte, statusPagamento: { in: [...VENCIVEIS, "EM_DIA"] }, ativo: true, proximoVencimento: { lt: agora } },
    // Os campos de domínio entram aqui porque o e-mail de expiração linka a
    // vitrine, e o endereço dela depende deles.
    select: { id: true, slug: true, name: true, email: true, statusPagamento: true, proximoVencimento: true, suspensoEm: true, assinaturaId: true, cobrancaProvedor: true, dominioProprio: true, dominioStatus: true },
  });

  /* `EM_DIA` e vencida é o Pix que ninguém renovou: nada marcava `ATRASADO`, e a
     conta ficava aberta para sempre. Por data, como o e-mail promete: o último dia
     de acesso vale inteiro. */
  const aDesativar = vencidas.filter((t) => {
    if (t.statusPagamento !== "EM_DIA") return true;
    const ate = acessoAte(t);
    return ate !== null && diasAte(ate, agora) < 0;
  });

  /* Cada status com o seu prazo. Um `lt` só, com o limite mais longo, apagaria
     trials com trinta dias de atraso apenas depois de noventa; com o mais
     curto, apagaria pagantes cedo demais. */
  /* ── SÓ QUEM JÁ ESTÁ DESATIVADO, e contando da suspensão ──────────────────

     Aqui havia perda de dado com aviso enganoso. O prazo contava de
     `proximoVencimento`, mas o e-mail que anuncia esse prazo só sai quando a
     faxina roda — e ela é opt-in (`FAXINA_AUTOMATICA`). Numa instalação onde
     ela nunca rodou, o relógio corria sem ninguém ter sido avisado: uma conta
     parada há 31 dias entrava nas DUAS listas da mesma rodada, recebia
     "seus dados ficam guardados por mais 30 dias" e era apagada no instante
     seguinte.

     Duas travas, e a primeira sozinha já resolveria o caso acima:

       1. `ativo: false` — a rodada que desativa nunca é a que remove, porque
          quem acabou de ser desativado ainda estava ativo quando esta consulta
          leu o banco.
       2. o prazo conta de `suspensoEm`, a marca posta no momento do corte.

     Contas desativadas ANTES desta coluna existir têm `suspensoEm` nulo; para
     elas o `proximoVencimento` segue valendo, que é o prazo sobre o qual elas
     de fato foram avisadas. */
  const aRemover = await prisma.tenant.findMany({
    where: {
      ...recorte,
      ativo: false,
      OR: [
        { statusPagamento: "TRIAL", suspensoEm: { lt: limiteTrial } },
        { statusPagamento: "ATRASADO", suspensoEm: { lt: limitePagante } },
        { statusPagamento: "TRIAL", suspensoEm: null, proximoVencimento: { lt: limiteTrial } },
        { statusPagamento: "ATRASADO", suspensoEm: null, proximoVencimento: { lt: limitePagante } },
      ],
    },
    // Os campos de domínio entram aqui porque o e-mail de expiração linka a
    // vitrine, e o endereço dela depende deles.
    select: { id: true, slug: true, name: true, email: true, statusPagamento: true, proximoVencimento: true, suspensoEm: true, dominioProprio: true, dominioStatus: true },
  });

  if (!aplicar) {
    return { aplicado: false, desativados: aDesativar, removidos: aRemover };
  }

  if (aDesativar.length) {
    await prisma.tenant.updateMany({
      // A data de novo: quem pagou enquanto a lista era montada não perde o acesso.
      where: { id: { in: aDesativar.map((t) => t.id) }, statusPagamento: "EM_DIA", proximoVencimento: { lt: agora } },
      data: { statusPagamento: "ATRASADO" },
    });
    await prisma.tenant.updateMany({
      where: { id: { in: aDesativar.map((t) => t.id) }, statusPagamento: { in: VENCIVEIS }, proximoVencimento: { lt: agora } },
      // A marca é o começo do prazo de remoção. Sem ela o e-mail promete um
      // prazo que o banco não sabe contar. Ver o comentário de `aRemover`.
      data: { ativo: false, suspensoEm: agora },
    });

    /* Avisa quem acabou de perder o acesso. Vai um a um e sem derrubar a
       faxina se um envio falhar: e-mail que não sai não pode impedir a
       limpeza de rodar. */
    const base = (process.env.APP_URL || "").replace(/\/+$/, "");
    for (const t of aDesativar) {
      if (!t.email) continue;
      try {
      const modelo = emailTrialExpirado({
        imobiliaria: t.name,
        slug: t.slug,
        // O prazo dito no e-mail é o mesmo que a faxina vai cobrar. Cravar 30
        // aqui prometeria ao pagante menos tempo do que ele tem.
        diasAteRemover: diasDeGraca(t.statusPagamento),
        base,
        urlVitrine: enderecoDaVitrine(t, base),
        /* Quem estava pagando não recebe um e-mail falando de "período de
           teste": para essa pessoa a frase é falsa, e uma mensagem que erra o
           fato básico perde a credibilidade justamente na hora em que precisa
           dela para trazer o cliente de volta. */
        eraTeste: t.statusPagamento === "TRIAL",
      });
      // eslint-disable-next-line no-await-in-loop
      await sendEmail({
        to: t.email,
        subject: modelo.subject,
        body: modelo.body,
        html: modelo.html,
      }).catch((e) => console.error("[faxina] aviso de vencimento falhou:", e.message));
      } catch (e) {
        /* O `.catch` acima cobria só o ENVIO. MONTAR o modelo ficava de fora —
           e foi exatamente ali que um import faltando derrubou a faxina inteira,
           DEPOIS de as contas já terem sido desativadas: acesso cortado, nenhum
           aviso enviado, e a remoção nunca alcançada. O aviso é acessório; a
           limpeza não pode depender dele. */
        console.error("[faxina] não consegui montar o aviso de", t.slug, "—", e.message);
      }
    }
  }
  if (aRemover.length) {
    await prisma.tenant.deleteMany({ where: { id: { in: aRemover.map((t) => t.id) } } });
  }

  return { aplicado: true, desativados: aDesativar, removidos: aRemover };
}

// ─── Pesquisa espontânea e prazo extra ───────────────────────────────────────

/**
 * Estica o teste em `DIAS_DE_EXTENSAO`, uma vez só na vida da imobiliária.
 *
 * A contagem parte de HOJE ou do vencimento — o que for maior. Somar sempre
 * sobre a data marcada daria menos do que o prometido para quem só voltou
 * depois de vencido (teste vencido há 3 dias renderia 4, não 7), e somar
 * sempre sobre hoje ENCURTARIA o prazo de quem pediu no primeiro dia.
 *
 * A trava do "uma vez só" mora no próprio UPDATE (`trialEstendidoEm: null`),
 * não num `findUnique` antes: dois cliques no mesmo instante passariam os dois
 * pela leitura e o teste ganharia 14 dias. Aqui o segundo simplesmente não
 * encontra linha para atualizar.
 *
 * @returns {{ estendido: boolean, motivo?: string, expiraEm?: Date, dias?: number }}
 */
export async function estenderTrial(tenantId) {
  const prisma = getGlobalPrisma();
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { statusPagamento: true, proximoVencimento: true, trialEstendidoEm: true },
  });

  if (!tenant) return { estendido: false, motivo: "NAO_ENCONTRADO" };
  if (tenant.statusPagamento !== "TRIAL") return { estendido: false, motivo: "NAO_ESTA_EM_TESTE" };
  if (tenant.trialEstendidoEm) return { estendido: false, motivo: "JA_ESTENDIDO" };

  const agora = new Date();
  const partida = tenant.proximoVencimento && tenant.proximoVencimento > agora
    ? tenant.proximoVencimento
    : agora;
  const novaData = new Date(partida);
  novaData.setDate(novaData.getDate() + DIAS_DE_EXTENSAO);

  const { count } = await prisma.tenant.updateMany({
    where: { id: tenantId, statusPagamento: "TRIAL", trialEstendidoEm: null },
    data: {
      proximoVencimento: novaData,
      trialEstendidoEm: agora,
      /* Reativa quem já tinha caído na faxina. Sem isto o prazo novo apareceria
         na tela e o painel continuaria fechado — o pior dos dois mundos. */
      ativo: true,
    },
  });

  if (!count) return { estendido: false, motivo: "JA_ESTENDIDO" };
  return { estendido: true, expiraEm: novaData, dias: DIAS_DE_EXTENSAO };
}

/** Uma resposta da pesquisa do painel. Só grava; quem decide é a rota. */
export async function registrarPesquisa({ tenantId, autor = "", sentimento = null, escolha, comentario = "", origem = "" }) {
  const prisma = getGlobalPrisma();
  return prisma.pesquisaTrial.create({
    data: {
      tenantId,
      autor: String(autor || "").slice(0, 120),
      sentimento: sentimento || null,
      escolha,
      // Teto generoso, mas teto: o campo é aberto e vai parar num e-mail.
      comentario: String(comentario || "").slice(0, 2000),
      origem: String(origem || "").slice(0, 40),
    },
  });
}

/** Converte um trial em cliente pagante. É só virar a chave. */
export async function fidelizarTrial(tenantId, { plano, valorMensal, proximoVencimento, modulos, assinaturaId, cobrancaId, cobrancaProvedor } = {}) {
  const prisma = getGlobalPrisma();
  return prisma.tenant.update({
    where: { id: tenantId },
    data: {
      statusPagamento: "EM_DIA",
      ativo: true,
      // Volta a ser conta viva: o relógio da remoção some junto com a suspensão.
      // Sem isto, uma conta reativada e vencida DE NOVO herdaria o prazo antigo
      // e poderia ser removida sem uma janela nova.
      suspensoEm: null,
      ...(plano ? { plano } : {}),
      ...(valorMensal != null && valorMensal !== "" ? { valorMensal: Number(valorMensal) } : {}),
      ...(proximoVencimento ? { proximoVencimento: new Date(proximoVencimento) } : {}),
      /* ── OS MÓDULOS CONTRATADOS ─────────────────────────────────────────
         Vêm do PACOTE escolhido na assinatura (`modulosDoPacote`), e só quando
         a assinatura os informa. Ausente NÃO significa "só o Hub": significa
         "esta chamada não é sobre módulos" — uma reativação de conta suspensa
         passa por aqui, e reduzi-la ao Hub tiraria o Flow de quem já pagava
         por ele, em silêncio, no exato momento em que a pessoa voltou. */
      ...(Array.isArray(modulos) && modulos.length ? { modulos } : {}),
      /* O id da assinatura no provedor. É ele que permite MEXER na cobrança
         depois — trocar de plano ou contratar o Flow no meio do ciclo. Nunca foi
         guardado, e por isso as duas operações respondiam
         `cobrancaAjustada: false`.

         Só grava quando vem: uma reativação de conta suspensa passa por aqui
         sem criar assinatura nova, e apagar o id existente cortaria o caminho de
         volta justamente de quem acabou de voltar. */
      // Assinou no cartão: a marca do Pix sai junto, senão a conta segue dizendo que não renova sozinha.
      ...(assinaturaId ? { assinaturaId, cobrancaProvedor: null } : {}),
      ...(cobrancaId ? { cobrancaId, cobrancaProvedor } : {}),
    },
  });
}
