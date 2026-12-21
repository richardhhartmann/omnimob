import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../services/segredos.js";
import { prisma } from "../db.js";
import { preencherContexto } from "../services/auditoria.js";
import { registrarUsoDaSessao, sessaoParada } from "../services/sessoes.js";
import { motivoDaRestricao } from "../services/restricaoDeAcesso.js";

/* ────────────────────────────────────────────────────────────────────────────
   Autenticação: o token diz QUEM, o banco diz SE AINDA VALE.

   Antes este middleware lia tudo do próprio token — inclusive o cargo — e nunca
   consultava o banco. O token dura sete dias, e o efeito prático era este:

     • desativar um usuário não tirava o acesso dele;
     • rebaixar o cargo de Administrador para Corretor não tirava nada;
     • desligar a imobiliária inteira também não.

   Tudo isso continuava valendo até o token vencer sozinho — até uma semana
   depois de a decisão ter sido tomada. A permissão do CARGO já era relida do
   banco a cada requisição (`permissaoMiddleware`), o que tornava o buraco
   difícil de enxergar: mexer nas caixinhas de um cargo funcionava na hora, mas
   mover a PESSOA de um cargo para outro não.

   Agora o token serve só para provar identidade — dizer "sou o usuário X" com
   assinatura. Tudo que pode mudar depois da emissão (estar ativo, qual cargo,
   de qual imobiliária) vem do banco, sempre.

   ── SOBRE O CUSTO ──

   É uma consulta por requisição, pela chave primária. E ela não é somada às que
   já existiam: o cargo vem junto no mesmo `include`, e `requirePermissao` passa
   a reaproveitá-lo em vez de buscar de novo. Nas rotas com permissão — a
   maioria — o número de consultas continua o mesmo de antes.
   ──────────────────────────────────────────────────────────────────────────── */

/* ── O token de REATIVAÇÃO ───────────────────────────────────────────────────
   Conta vencida perde o painel, e é para perder mesmo. Só que o pagamento mora
   DENTRO do painel — então bloquear o login por completo trancava a pessoa do
   lado de fora justamente da tela que resolveria o problema. O e-mail de
   vencimento mandava para `/login`, e o login recusava.

   A saída é uma sessão de escopo reduzido: entra, mas só alcança duas rotas —
   ver a situação da conta e assinar. Qualquer outra recusa aqui, antes de
   chegar na regra de permissão, então nenhuma rota nova nasce alcançável por
   engano: para abrir uma para este escopo é preciso dizer isso explicitamente.
   ────────────────────────────────────────────────────────────────────────── */
export const ESCOPO_REATIVACAO = "reativar";

/* ── A SESSÃO DE DEMONSTRAÇÃO: entra em tudo, não escreve em nada ───────────

   A landing tem um "ver por dentro": quem clica cai no painel de uma
   imobiliária de demonstração, com o tour guiado, sem cadastro. A conta é
   COMPARTILHADA por todo visitante, então ela não pode ser alterada por nenhum
   deles — e é este middleware, e não a tela, que garante isso. Esconder botões
   no front seria proteção de vitrine: qualquer requisição montada à mão
   passaria.

   A regra é pelo MÉTODO, não por lista de rotas: com escopo `demo`, qualquer
   coisa que não seja leitura (GET/HEAD/OPTIONS) recebe 403 antes de chegar na
   rota. Assim uma rota nova de escrita já nasce bloqueada para a demonstração
   sem ninguém precisar lembrar dela. O que sobra fora daqui é o que não passa
   por `requireAuth` — o `logout`, que só revoga o próprio token do visitante.

   A tela lê o `code` para explicar ("na demonstração nada é salvo") em vez de
   mostrar um erro genérico. Ver `POST /api/auth/demo`. */
export const ESCOPO_DEMO = "demo";
const METODOS_DE_LEITURA = new Set(["GET", "HEAD", "OPTIONS"]);

/* Apagar passa por UMA porta, e não por uma conferência em cada rota: exclusão
   nova já nasce protegida. Ficam de fora as que só desfazem uma escolha da
   própria pessoa (o rascunho dela, o envio que ela agendou, o aviso no
   navegador dela, o Google dela). */
const EXCLUSAO_DO_QUE_E_SEU = /^\/api\/(properties\/rascunhos|editor-vitrine\/rascunho|relatorios\/agendados|notificacoes|auth)(\/|$)/;

function autenticar({ aceitaReativacao = false } = {}) {
  return async function middlewareDeAutenticacao(req, res, next) {
    if (!aceitaReativacao) {
      const cru = req.headers.authorization?.replace("Bearer ", "");
      let escopo = null;
      try { escopo = cru ? jwt.verify(cru, JWT_SECRET).escopo : null; } catch { escopo = null; }
      if (escopo === ESCOPO_REATIVACAO) {
        return res.status(403).json({
          error: "Esta conta está suspensa. Assine um plano para voltar a usar o painel.",
          code: "SOMENTE_REATIVACAO",
        });
      }
    }
    return autenticarBase(req, res, next);
  };
}

export const requireAuth = autenticar();
/** Aceita também a sessão de escopo reduzido de uma conta vencida. */
export const requireAuthOuReativacao = autenticar({ aceitaReativacao: true });

async function autenticarBase(req, res, next) {
  const token = req.headers.authorization?.replace("Bearer ", "");
  if (!token) {
    return res.status(401).json({ error: "Autenticacao necessaria." });
  }

  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch {
    return res.status(401).json({ error: "Token invalido ou expirado." });
  }

  try {
    const usuario = await prisma.usuario.findUnique({
      where: { id: payload.userId },
      select: {
        id: true, nome: true, ativo: true, tenantId: true, cargoCodigo: true, cargo: true,
        /* ── A SESSÃO FOI ENCERRADA À MÃO? ──────────────────────────────────

           JWT é sem estado: uma vez emitido, vale até expirar. O "sair" do
           painel apagava o token do `localStorage` e mais nada — quem tivesse
           copiado aquele texto (navegador compartilhado, log, dump) continuava
           dentro por até sete dias, e não havia como impedir.

           A conferência entra no MESMO `select`, como relação filtrada pelo
           `jti` do token: continua UMA ida ao banco por requisição, como antes.
           Uma segunda consulta seria caro demais para uma trava que quase nunca
           tem o que dizer — a lista está vazia para a imensa maioria das
           sessões.

           `payload.jti ?? ""` porque token EMITIDO ANTES desta mudança não tem
           jti. Ele não pode ser recusado (derrubaria todo mundo no deploy) nem
           casar com linha nenhuma; a string vazia garante as duas coisas. */
        sessoesRevogadas: {
          where: { jti: payload.jti ?? "" },
          select: { id: true },
          take: 1,
        },
      },
    });

    /* `sessaoEncerrada` no corpo, e não só o 401: o front distingue "sua sessão
       acabou" (deslogar em silêncio, é rotina) de "seu acesso foi retirado"
       (deslogar avisando). Sem a marca, quem fosse desativado no meio do dia
       veria a tela de login sem entender por quê. */
    if (!usuario || !usuario.ativo) {
      return res.status(401).json({
        error: "Seu acesso foi encerrado. Fale com o administrador da sua imobiliária.",
        sessaoEncerrada: true,
      });
    }

    /* Sessão encerrada por um logout. Mesma marca de "acesso encerrado" que o
       usuário desativado usa: para quem está do outro lado, as duas situações
       são a mesma — este token não vale mais, entre de novo. */
    if (usuario.sessoesRevogadas?.length) {
      return res.status(401).json({
        error: "Esta sessão foi encerrada. Entre novamente.",
        sessaoEncerrada: true,
      });
    }

    /* O usuário mudou de imobiliária depois de o token sair. Raro, mas o token
       carrega o tenant antigo e todo o filtro multi-tenant sai dele. */
    if (usuario.tenantId !== payload.tenantId) {
      return res.status(401).json({ error: "Token invalido ou expirado.", sessaoEncerrada: true });
    }

    /* A equipe da Omnimob (`suporte`) e a demonstração não seguem o horário nem
       a rede do cargo que usam: a regra é sobre a equipe da imobiliária. */
    const daEquipe = !payload.suporte && payload.escopo !== ESCOPO_DEMO;
    if (daEquipe) {
      const motivo = motivoDaRestricao(usuario.cargo, req.ip);
      if (motivo) return res.status(401).json({ error: motivo, sessaoEncerrada: true, code: "ACESSO_RESTRITO" });
      if (await sessaoParada(payload.jti)) {
        return res.status(401).json({ error: "Sua sessão foi encerrada por falta de uso. Entre novamente.", sessaoEncerrada: true, code: "INATIVIDADE" });
      }
      if (req.method === "DELETE" && usuario.cargo?.excluirRegistros === false && !EXCLUSAO_DO_QUE_E_SEU.test(req.originalUrl.split("?")[0])) {
        return res.status(403).json({ error: "Seu cargo não pode excluir registros." });
      }
    }

    if (payload.escopo === ESCOPO_DEMO) {
      if (!METODOS_DE_LEITURA.has(req.method)) {
        return res.status(403).json({
          error: "Isto é uma demonstração: nada aqui pode ser alterado. Crie sua conta para usar de verdade.",
          code: "SOMENTE_DEMO",
        });
      }
      req.authDemo = true;
    }

    /* A sessão entra na lista de "Contas e acesso" no primeiro uso, pelo jti
       do token, e o uso é regravado de 5 em 5 min. Ver `services/sessoes.js`. */
    registrarUsoDaSessao({
      payload,
      usuario,
      req,
      tipo: payload.escopo === ESCOPO_DEMO ? "demo" : payload.escopo === ESCOPO_REATIVACAO ? "reativacao" : payload.suporte ? "suporte" : "painel",
    });

    req.authUserId = usuario.id;
    req.authUserNome = usuario.nome;
    /* A equipe da Omnimob dentro desta conta ({ nome, email }), ou nulo. Vem
       do token e não do banco porque é um fato da SESSÃO, não da pessoa: o
       mesmo Administrador logado pelo próprio cliente não é suporte. */
    req.authSuporte = payload.suporte && typeof payload.suporte === "object" ? payload.suporte : null;
    req.authTenantId = usuario.tenantId;
    // Do BANCO, não do token — é este o conserto.
    req.authCargoCodigo = usuario.cargoCodigo;
    req.authCargo = usuario.cargo;

    /* O "quem" da trilha de auditoria. Só agora se sabe — o contexto nasce
       antes de existir autenticação. Ver `services/auditoria.js`. */
    return preencherContexto(
      req,
      { usuarioId: usuario.id, usuarioNome: usuario.nome, tenantId: usuario.tenantId },
      next,
    );
  } catch (erro) {
    console.error("[requireAuth]", erro);
    return res.status(500).json({ error: "Erro ao validar a sessao." });
  }
}
