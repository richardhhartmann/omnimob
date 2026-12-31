import { Suspense, useEffect, useRef, useState } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { api, setApiToken, setAdminToken } from "./api";
import { initPointerGradient } from "./utils/pointerGradient";
import { ShowcasePropertyPage } from "./pages/ShowcasePropertyPage";
import { RegiaoPage } from "./pages/RegiaoPage";
import { ShowcasePage } from "./pages/ShowcasePage";
import { clearSession, loadSession, saveSession } from "./session";
import { ehDominioDaOmnimob, slugDoDominioAtual } from "./utils/dominioVitrine";
import { clearAdminSession, loadAdminSession, saveAdminSession } from "./adminSession";
import { desligarAvisos } from "./utils/avisosNoNavegador.js";
import { LimiteDeErro } from "./components/LimiteDeErro.jsx";
/* `telaTardia` e o `lazy()` com a barra do topo em volta: a espera abre quando
   o `import()` comeca e fecha quando ele termina. Ver o cabecalho de
   `BarraDeProgresso.jsx` — medir o download e a UNICA forma que funciona, porque
   o React Router navega dentro de um `startTransition` e o fallback do Suspense
   nao chega a aparecer numa navegacao interna. */
import { BarraDeProgresso, useEsperaDeTela, telaTardia } from "./components/BarraDeProgresso.jsx";
import { FLOW, HUB, modulosDoUsuario } from "./utils/modulos";
import { AvisoDeInatividade } from "./components/AvisoDeInatividade.jsx";
import { useInatividade } from "./utils/inatividade.js";
import { podeVerAgenda } from "./utils/agenda.js";
import { usePaginaMostrada } from "./utils/transicaoDePagina.js";

/* ── Divisão por rota ────────────────────────────────────────────────────────
   Tudo vivia num pacote só: quem abria a landing baixava o formulário de
   imóvel, o editor de vitrine e o painel inteiro antes de ver a primeira
   palavra. Em máquina fraca isso não é só download — é a linha principal
   travada interpretando megabytes de JavaScript que aquela pessoa não vai usar.

   As três famílias abaixo NUNCA aparecem juntas na mesma sessão:
     · a landing é para quem ainda não é cliente;
     · o editor de vitrine é uma tela inteira, aberta de propósito;
     · o super-admin é a Omnimob olhando os clientes dela.

   O resto do painel fica junto de propósito: são telas que a mesma pessoa
   percorre na mesma sessão, e fatiá-las trocaria um download grande por doze
   esperas pequenas no meio da navegação. */

/* ── O painel também é uma família tardia ────────────────────────────────────
   Junto, num pedaço só (`pages/painel.js`), mas FORA do pacote comum. Quem fica
   no pacote comum são as três páginas da vitrine — a página que o visitante
   abre no celular pelo link do WhatsApp, e a que o Google mede. Com o painel lá
   dentro, ela carregava 490 kB comprimidos, dos quais 270 kB nunca rodavam.

   Todas apontam para o MESMO `import()`: o navegador baixa o pedaço uma vez, e
   a segunda tela do painel já o encontra pronto. */
const painel = () => import("./pages/painel.js");
const doPainel = (nome) => telaTardia(() => painel().then((m) => ({ default: m[nome] })));
const DashboardPage = doPainel("DashboardPage");
const ImovelListPage = doPainel("ImovelListPage");
const ImovelFormPage = doPainel("ImovelFormPage");
const InicioPage = doPainel("InicioPage");
const LeadsPage = doPainel("LeadsPage");
const RelatoriosPage = doPainel("RelatoriosPage");
const LoginPage = doPainel("LoginPage");
const PropertyInsightsPage = doPainel("PropertyInsightsPage");
const TrialConfirmarPage = doPainel("TrialConfirmarPage");
const RecuperarSenhaPage = doPainel("RecuperarSenhaPage");
const AdminLayout = doPainel("AdminLayout");
const CargosPage = doPainel("CargosPage");
const AuditoriaPage = doPainel("AuditoriaPage");
const SuportePage = doPainel("SuportePage");
const ClientesPage = doPainel("ClientesPage");
const AgendaPage = doPainel("AgendaPage");
const FinanceiroPage = doPainel("FinanceiroPage");
const ConfiguracaoPage = doPainel("ConfiguracaoPage");
const TiposImovelPage = doPainel("TiposImovelPage");
const UsuariosPage = doPainel("UsuariosPage");
const ContaSuspensaPage = doPainel("ContaSuspensaPage");
const AdminLoginPage = doPainel("AdminLoginPage");
const AdminConvitePage = doPainel("AdminConvitePage");

const OmnimobLandingPage = telaTardia(() =>
  import("./pages/OmnimobLandingPage").then((m) => ({ default: m.OmnimobLandingPage })));
/* O editor de vitrine. Sob demanda: é uma tela inteira, aberta de propósito, e
   o Puck é uma dependência grande.

   O editor CLÁSSICO (`ShowcaseEditorPage`) foi removido em 31/10/2026. A volta
   do suporte ao formato antigo deixou de depender dele: a vitrine pública
   ainda desenha o formato de coordenadas, e devolver uma imobiliária a ele é
   `npm run vitrines-classicas -- --slug=X --voltar --aplicar` (na API). */
const VitrinePuckPage = telaTardia(() =>
  import("./pages/VitrinePuckPage").then((m) => ({ default: m.VitrinePuckPage })));
const SuperAdminPage = telaTardia(() =>
  import("./pages/SuperAdminPage").then((m) => ({ default: m.SuperAdminPage })));

/* ── O Omnimob Flow é uma QUARTA família ─────────────────────────────────────

   Ele entra por `import()` pelo mesmo motivo das três de cima: quem só tem o
   Hub — que é a maioria das contas — nunca baixa o funil, o motor de contratos
   nem a tela de comissões. São telas que aquela pessoa não vai abrir nunca, e
   elas custariam ~120 kB no pacote comum de todo mundo.

   As seis do Flow ficam JUNTAS num pedaço só, e não uma por rota. É a mesma
   regra que mantém o painel do Hub inteiro: são telas que a mesma pessoa
   percorre na mesma sessão — funil, negócio, validação, contrato —, e fatiá-las
   trocaria um download por seis esperas no meio do trabalho. */
const FlowInicioPage = telaTardia(() =>
  import("./pages/flow/FlowInicioPage").then((m) => ({ default: m.FlowInicioPage })));
const FunilPage = telaTardia(() =>
  import("./pages/flow/FunilPage").then((m) => ({ default: m.FunilPage })));
const NegociosPage = telaTardia(() =>
  import("./pages/flow/NegociosPage").then((m) => ({ default: m.NegociosPage })));
const NegocioPage = telaTardia(() =>
  import("./pages/flow/NegocioPage").then((m) => ({ default: m.NegocioPage })));
const NegocioNovoPage = telaTardia(() =>
  import("./pages/flow/NegocioNovoPage").then((m) => ({ default: m.NegocioNovoPage })));
const ValidacaoPage = telaTardia(() =>
  import("./pages/flow/ValidacaoPage").then((m) => ({ default: m.ValidacaoPage })));
const ComissoesPage = telaTardia(() =>
  import("./pages/flow/ComissoesPage").then((m) => ({ default: m.ComissoesPage })));
const CaptacaoPage = telaTardia(() =>
  import("./pages/flow/CaptacaoPage").then((m) => ({ default: m.CaptacaoPage })));
const ContratosPage = telaTardia(() =>
  import("./pages/flow/ContratosPage").then((m) => ({ default: m.ContratosPage })));
const ModelosPage = telaTardia(() =>
  import("./pages/flow/ModelosPage").then((m) => ({ default: m.ModelosPage })));

/* As páginas públicas fora da landing: termos, privacidade, sobre, contato e a
   galeria de vitrines. Carregadas sob demanda e SEPARADAS da landing — quem
   abre a Política de Privacidade não deve baixar a página de vendas inteira
   para ler um texto. Ver `components/PaginaPublica.jsx`. */
const TermosPage = telaTardia(() =>
  import("./pages/publicas/TermosPage.jsx").then((m) => ({ default: m.TermosPage })));
const PrivacidadePage = telaTardia(() =>
  import("./pages/publicas/PrivacidadePage.jsx").then((m) => ({ default: m.PrivacidadePage })));
const SobrePage = telaTardia(() =>
  import("./pages/publicas/SobrePage.jsx").then((m) => ({ default: m.SobrePage })));
const ContatoPage = telaTardia(() =>
  import("./pages/publicas/ContatoPage.jsx").then((m) => ({ default: m.ContatoPage })));
const VitrinesPage = telaTardia(() =>
  import("./pages/publicas/VitrinesPage.jsx").then((m) => ({ default: m.VitrinesPage })));
const NaoEncontradaPage = telaTardia(() =>
  import("./pages/publicas/NaoEncontradaPage.jsx").then((m) => ({ default: m.NaoEncontradaPage })));
/* A porta da demonstração da landing. Sob demanda como as institucionais:
   quem faz login normal nunca passa por ela. */
const DemoPage = telaTardia(() =>
  import("./pages/DemoPage.jsx").then((m) => ({ default: m.DemoPage })));

/* Os andares do site, na ordem do menu (ver `utils/transicaoDePagina.js`). Com
   sessão, a raiz é o painel e o login redireciona: os dois ficam de fora. */
const PAGINAS_DO_SITE = { "/vitrines": VitrinesPage, "/sobre": SobrePage, "/contato": ContatoPage, "/termos": TermosPage, "/privacidade": PrivacidadePage };
const SITE_DO_VISITANTE = { "/": OmnimobLandingPage, ...PAGINAS_DO_SITE, "/login": LoginPage };

/* Enquanto o pedaço desce. Fundo sólido e nada mais: a landing tem tela de
   entrada própria (o logo se montando), e um segundo indicador antes dela seria
   duas esperas encavaladas para o mesmo carregamento.

   O que ele acrescenta é invisível daqui: `useEsperaDeTela` avisa a barra do
   topo enquanto este fallback estiver montado. O intervalo entre montar e
   desmontar É a espera, medida e não estimada — e este é o único ponto da
   árvore que a atravessa. Um `useEffect` observando a rota rodaria só depois
   de a tela nova entrar, ou seja, depois de a espera ter acabado. */
function Carregando() {
  useEsperaDeTela();
  return <div style={{ minHeight: "100vh", background: "#0a0a0b" }} aria-busy="true" />;
}

export default function App() {
  const [session, setSession] = useState(() => {
    const s = loadSession();
    if (s?.token) setApiToken(s.token);
    return s;
  });
  const endereco = useLocation();
  const location = usePaginaMostrada(endereco, session ? PAGINAS_DO_SITE : SITE_DO_VISITANTE);
  const navegar = useNavigate();
  const DEFAULT_PUBLIC_SHOWCASE = "/vitrine/imobiliaria-centro";

  /* ─── Vitrine em domínio próprio ────────────────────────────────────────────
     Quando a imobiliária traz o domínio dela, a página abre em
     `imobiliaria.com.br/` — sem slug em lugar nenhum da URL. O host é a única
     pista de quem é aquela vitrine, e a tradução host → slug é a primeira coisa
     que este componente faz.

     `undefined` = ainda perguntando · `null` = é endereço da Omnimob ou não há
     vitrine aqui · string = slug do dono. A distinção importa: renderizar a
     landing enquanto a resposta não chegou faria a vitrine do cliente piscar a
     página da Omnimob antes de aparecer. Em domínio da Omnimob a função nem vai
     à rede, então essa espera não existe no caminho comum. */
  const [slugDoDominio, setSlugDoDominio] = useState(() =>
    ehDominioDaOmnimob() ? null : undefined,
  );

  useEffect(() => {
    if (slugDoDominio !== undefined) return;
    let vivo = true;
    slugDoDominioAtual().then((s) => { if (vivo) setSlugDoDominio(s); });
    return () => { vivo = false; };
  }, [slugDoDominio]);

  const [adminSession, setAdminSession] = useState(() => {
    const a = loadAdminSession();
    if (a?.token) setAdminToken(a.token);
    return a;
  });

  useEffect(() => {
    setApiToken(session?.token || null);
  }, [session]);


  // Realce/gradiente dos botões seguindo o ponteiro (estilo Windows).
  useEffect(() => initPointerGradient(), []);

  useEffect(() => {
    setAdminToken(adminSession?.token || null);
  }, [adminSession]);

  // Navegação SPA: ao trocar de rota, volta ao topo (salvo quando a URL traz
  // uma âncora #seção — aí a página de destino cuida de rolar até ela).
  useEffect(() => {
    if (!location.hash) window.scrollTo({ top: 0, behavior: "instant" });
  }, [location.pathname, location.hash]);

  /* Entrada do painel logo depois do login.

     A classe fica só durante a animação e depois sai: enquanto ela vale, o
     invólucro tem `transform`, e um transform diferente de `none` vira bloco
     de contenção — elementos `position: fixed` (toasts, modais) passariam a se
     posicionar por ele em vez de pela viewport. */
  const [entrando, setEntrando] = useState(false);
  useEffect(() => {
    if (!entrando) return undefined;
    const t = setTimeout(() => setEntrando(false), 800);
    return () => clearTimeout(t);
  }, [entrando]);

  /* O invólucro é sempre renderizado, mesmo sem a classe. Se ele aparecesse e
     sumisse, o tipo do elemento naquela posição mudaria de <div> para o próprio
     painel, e o React desmontaria e remontaria a árvore inteira ao fim da
     animação — perdendo estado e refazendo as requisições. */
  function comEntrada(node) {
    return <div className={entrando ? "authx-in" : undefined}>{node}</div>;
  }

  function handleAdminLogin(next) {
    saveAdminSession(next);
    setAdminSession(next);
    setEntrando(true);
  }
  function handleAdminLogout() {
    clearAdminSession();
    setAdminToken(null);
    setAdminSession(null);
  }

  // Mantém referência estável à sessão para usar dentro de event listeners
  const sessionRef = useRef(session);
  useEffect(() => { sessionRef.current = session; }, [session]);

  // Busca permissões frescas do servidor (no mount e ao focar a janela)
  useEffect(() => {
    function refreshPermissoes() {
      const s = sessionRef.current;
      if (!s?.token || !s?.tenant?.slug) return;
      /* A sessão de uma conta SUSPENSA não passa por aqui.

         Ela tem escopo reduzido: alcança ver a situação e assinar, e o
         `authMiddleware` recusa o resto com 403 — de propósito. Só que o 403 é
         justamente o que este efeito trata como "sessão morta, derruba".

         O resultado era absurdo de ver: a pessoa abria a parede de reativação,
         dava um alt+tab, a janela recuperava o foco, este efeito perguntava por
         `/auth/me`, levava o 403 previsto e a mandava para o login. O caminho
         de recuperar a conta se auto-destruía a cada troca de janela.

         E não há o que reler aqui: o cargo dela veio no login e não vai mudar
         enquanto a conta estiver suspensa. */
      if (s.suspenso) return;
      api.getMe(s.tenant.slug)
        .then((usuario) => {
          /* A sessão pode ter acabado enquanto esta resposta vinha.

             Sem esta guarda, sair da conta com um `getMe` em voo ressuscitava
             a sessão: a resposta chegava depois do logout e o `.then` gravava
             tudo de volta no localStorage e no estado — a pessoa era devolvida
             ao painel e tinha que sair de novo. Como este efeito também roda a
             cada foco da janela, e a API leva segundos, a corrida acontecia
             sempre.

             Comparar o token resolve: se ele mudou (ou sumiu), esta resposta é
             de uma sessão que não existe mais e deve ser descartada. */
          if (sessionRef.current?.token !== s.token) return;
          /* `usuario` vem inteiro; do TENANT vêm só os campos voláteis da conta
             (módulos contratados e plano). Espalhar o tenant inteiro aqui
             desfaria a edição que a pessoa acabou de fazer em Configurações —
             aquela tela atualiza a sessão na hora, e este efeito roda de novo a
             cada foco da janela. Ver `GET /auth/me`. */
          const { tenant: daConta, ...dadosDoUsuario } = usuario;
          const next = {
            ...s,
            usuario: dadosDoUsuario,
            tenant: daConta ? { ...s.tenant, ...daConta } : s.tenant,
          };
          saveSession(next);
          setSession(next);
        })
        .catch((err) => {
          /* 403 aqui significa uma coisa só: o token guardado é de OUTRO tenant
             (o `requireTenant` compara o slug enviado com o tenantId do token).
             Acontece ao trocar de imobiliária na mesma máquina — provisionar um
             tenant novo e entrar nele, por exemplo.

             Engolir esse erro deixava o painel de pé com uma sessão morta: cada
             tela pedia seus dados e recebia 403, então nada carregava, nenhum
             modal aparecia e a única pista era o console. Melhor derrubar a
             sessão e mandar para o login, que é o que a pessoa faria de qualquer
             jeito depois de dez minutos achando que o sistema quebrou.

             Só no 403 genérico: 401 sem marca pode ser token expirado com
             renovação em curso, e falha de rede não diz nada sobre a validade
             da sessão. */
          // Mesma guarda: 403 de uma sessão que já foi embora não derruba a
          // sessão nova de quem acabou de entrar com outra conta.
          const daSessaoAtual = sessionRef.current?.token === s.token;
          if (!daSessaoAtual) return;

          /* Acesso RETIRADO enquanto a pessoa usava o painel: o usuário foi
             desativado, mudou de imobiliária, ou a conta foi desligada. A API
             marca esses casos (`sessaoEncerrada`, `contaInativa`) exatamente
             para o painel poder distinguir de um 401 comum e dizer o motivo —
             antes, o acesso continuava valendo por até sete dias e essa
             situação simplesmente não existia. Ver `authMiddleware.js`. */
          if (err?.body?.sessaoEncerrada) return; // o ouvinte logo abaixo cuida
          const motivo = err?.body?.contaInativa ? "conta-inativa" : null;

          if (motivo) {
            clearSession();
            setSession(null);
            navegarParaLogin(motivo);
            return;
          }

          if (err?.status === 403) {
            clearSession();
            setSession(null);
          }
        });
    }

    refreshPermissoes();
    window.addEventListener("focus", refreshPermissoes);
    return () => window.removeEventListener("focus", refreshPermissoes);
  }, []); // roda uma vez — usa ref para acessar sessão atual

  /* A sessão que o SERVIDOR encerrou, dita por qualquer requisição (ver
     `request` em api.js). */
  useEffect(() => {
    const aoEncerrar = ({ detail }) => {
      if (sessionRef.current?.token !== detail.token) return;
      clearSession();
      setSession(null);
      navegarParaLogin({ ACESSO_RESTRITO: "acesso-restrito", INATIVIDADE: "inatividade" }[detail.code] || "acesso-revogado");
    };
    window.addEventListener("omnimob:sessao-encerrada", aoEncerrar);
    return () => window.removeEventListener("omnimob:sessao-encerrada", aoEncerrar);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /* A landing é o que aparece na raiz para quem não tem sessão — ver a rota de
     fallback lá embaixo. Não é "a rota /": logado, a raiz é o Dashboard. */
  const naLanding = !session && endereco.pathname === "/";

  function handleLogin(nextSession) {
    saveSession(nextSession);
    setSession(nextSession);
    setEntrando(true);
  }

  function handleSessionUpdate(nextSession) {
    saveSession(nextSession);
    setSession(nextSession);
  }

  function handleLogout(motivo) {
    /* Sair do painel leva ao LOGIN, e não à vitrine pública.

       Antes era só limpar a sessão: sem ela, a rota protegida caía no
       `defaultPublicPath` e a pessoa aterrissava na vitrine da própria
       imobiliária — a página dos CLIENTES dela. Quem clica em "Encerrar sessão"
       ou está indo embora, ou vai entrar com outra conta; nos dois casos o
       destino é a porta, não a vitrine.

       `replace` para o botão Voltar não devolver ao painel já deslogado, que
       só quicaria de volta. O `motivo` é lido uma vez pela tela de login e
       descartado — ver `LoginPage`. */
    /* ── ENCERRA A SESSÃO NO SERVIDOR TAMBÉM ────────────────────────────────

       Limpar o `localStorage` esconde a chave; não a invalida. O token continua
       valendo por até sete dias, e quem tiver copiado aquele texto entra sem
       obstáculo — num computador compartilhado, é o cenário inteiro.

       SEM `await`, e de propósito: a saída não pode esperar a rede. Se a
       requisição falhar, o pior desfecho é o token seguir válido até vencer —
       exatamente o que acontecia antes desta linha existir. O que não pode é a
       pessoa ficar presa numa tela porque a API não respondeu.

       Disparado ANTES de `clearSession`, senão o cliente HTTP já não teria o
       token para mandar. */
    api.logout().catch(() => {});
    desligarAvisos().catch(() => {}); // o aviso é da pessoa, e não do computador

    clearSession();
    setSession(null);
    navegarParaLogin(motivo === "inatividade" ? motivo : "sessao-encerrada");
  }
  const inatividade = useInatividade(session?.demo || session?.suporte ? null : session?.tenant?.inatividadeMin, {
    aoSair: () => handleLogout("inatividade"),
    /* O servidor conta o tempo dele: sem uma chamada, ele encerraria a sessão que
       a pessoa acabou de dizer que quer manter. */
    aoContinuar: () => api.getMe(session.tenant.slug).catch(() => {}),
  });

  /* Um caminho só para a porta de saída. Três situações levam a ela — sair por
     vontade própria, ter o acesso retirado e a conta ser desligada — e as três
     precisam do mesmo `replace` e do mesmo recado no state. */
  function navegarParaLogin(motivo) {
    navegar("/login", { replace: true, state: { motivo } });
  }

  const cargo = session?.usuario?.cargo;
  /* ── A porta do Flow ──────────────────────────────────────────────────────
     Contratado pela conta E aberto pelo cargo. As duas perguntas, e as duas
     precisam ser sim — ver `utils/modulos.js`. */
  const modulosDaPessoa = modulosDoUsuario(session?.tenant, cargo);
  const podeFlow = modulosDaPessoa.includes(FLOW);
  /* ── A porta do HUB, simétrica à do Flow ──────────────────────────────────
     `acessarPainel` deixou de ser sempre verdadeira (ver `cargoRoutes`), e com
     isso o Hub passou a ter porta como o Flow tem. Sem esta linha, um cargo
     só-Flow não via o módulo no seletor e mesmo assim entrava no Dashboard do
     Hub digitando `/` — a mesma assimetria que o Flow tinha antes, agora do
     outro lado. */
  const podeHub = modulosDaPessoa.includes(HUB);
  /* `acessarFlow` entra aqui junto de `acessarPainel`: existe usuário SÓ-FLOW
     (o Jurídico e o Financeiro do catálogo de cargos nascem assim), e sem esta
     linha ele seria despejado na vitrine pública no login — com a permissão do
     módulo na mão e nenhuma tela para abrir. Foi o mesmo sintoma que
     `editarPagina` teve quando o Editor de Vitrine virou um cargo. */
  const canAccessTenantPanel = Boolean(cargo?.acessarPainel || cargo?.editarPagina || cargo?.acessarFlow);

  const defaultPublicPath = session?.tenant?.slug ? `/vitrine/${session.tenant.slug}` : DEFAULT_PUBLIC_SHOWCASE;
  /* Para onde a pessoa vai ao entrar. Quem dirige a imobiliária começa no
     Painel do Gestor — é a tela que responde "o que aconteceu desde ontem". Sem
     essa permissão, o painel de imóveis, que é o trabalho dela. */
  /* Para onde a pessoa vai ao entrar.

     Quem SÓ tem o Flow cai no Flow — mandá-la para o Dashboard do Hub abriria
     uma tela que o cargo dela não alcança, e o primeiro contato com o produto
     seria um redirecionamento. Quem tem os dois começa no Hub, que continua
     sendo a casa: é lá que mora o acervo. */
  const destinoAposLogin = !canAccessTenantPanel
    ? defaultPublicPath
    : !cargo?.acessarPainel && podeFlow ? "/flow"
    : cargo?.verPainelGestor ? "/inicio" : "/";

  /* ── Conta suspensa: a parede antes de qualquer rota ──────────────────────
     A sessão de uma conta vencida vem marcada com `suspenso`. Ela alcança duas
     rotas no servidor — ver a situação e assinar — e mais nada; o painel não é
     montado aqui de propósito, e não por falta de dados: montar telas que só
     dariam 403 mostraria uma interface quebrando aos poucos, sem nunca dizer o
     motivo.

     Vem ANTES da resolução de domínio porque não depende dela: quem chegou com
     esta sessão chegou pelo painel. */
  if (session?.suspenso) {
    // Fora da árvore de rotas, e por isso com a própria espera: a tela mora no
    // pedaço do painel, que chega por `import()`.
    return (
      <LimiteDeErro>
        <Suspense fallback={<Carregando />}>
          <ContaSuspensaPage session={session} onLogout={handleLogout} />
        </Suspense>
      </LimiteDeErro>
    );
  }

  // Ainda perguntando de quem é este domínio: não decide nada antes da resposta.
  if (slugDoDominio === undefined) {
    return <div style={{ minHeight: "100vh", background: "#0f172a" }} />;
  }

  /* Domínio da imobiliária: o site inteiro É a vitrine dela. As rotas do
     produto (login, painel, editor) não existem aqui — quem entra por este
     endereço é cliente da imobiliária, não usuário da Omnimob, e qualquer
     caminho desconhecido volta para a home da vitrine em vez de oferecer um
     login que não faz sentido nenhum para ele. */
  if (slugDoDominio) {
    return (
      <>
      <BarraDeProgresso />
      <Routes location={location}>
        <Route path="/" element={<ShowcasePage slugFixo={slugDoDominio} />} />
        <Route path="/imovel/:propertyId" element={<ShowcasePropertyPage slugFixo={slugDoDominio} />} />
        <Route path="/imovel/:propertyId/lp" element={<ShowcasePropertyPage slugFixo={slugDoDominio} isolada />} />
        {/* Páginas de região ("imóveis em <bairro>"), com ou sem o tipo. */}
        <Route path="/imoveis/:regiao" element={<RegiaoPage slugFixo={slugDoDominio} />} />
        <Route path="/imoveis/:regiao/:tipo" element={<RegiaoPage slugFixo={slugDoDominio} />} />
        {/* Os links internos da vitrine ainda montam `/vitrine/:slug/imovel/:id`
            — é o caminho que existe nos endereços da Omnimob. Aceitá-los aqui
            evita que navegar para um imóvel caia no catch-all e volte para a
            home. O canonical continua sendo o caminho curto. */}
        <Route path="/vitrine/:tenantSlug" element={<ShowcasePage slugFixo={slugDoDominio} />} />
        <Route
          path="/vitrine/:tenantSlug/imovel/:propertyId"
          element={<ShowcasePropertyPage slugFixo={slugDoDominio} />}
        />
        <Route path="/vitrine/:tenantSlug/imovel/:propertyId/lp" element={<ShowcasePropertyPage slugFixo={slugDoDominio} isolada />} />
        <Route path="/vitrine/:tenantSlug/imoveis/:regiao" element={<RegiaoPage slugFixo={slugDoDominio} />} />
        <Route path="/vitrine/:tenantSlug/imoveis/:regiao/:tipo" element={<RegiaoPage slugFixo={slugDoDominio} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </>
    );
  }

  return (
    /* Uma fronteira só, no topo: as três rotas tardias estão em ramos
       diferentes da árvore, e cercar cada uma daria três fallbacks para uma
       espera que nunca acontece em paralelo. */
    /* A barreira envolve o Suspense, e não o contrário: o que pode falhar é o
       DOWNLOAD do pedaço, e essa falha chega como promessa rejeitada — o
       Suspense não a captura, ele só espera. Sem a barreira por fora, o erro
       sobe e desmonta a árvore inteira: tela branca sem saída. */
    <>
    {inatividade.restam ? <AvisoDeInatividade restam={inatividade.restam} aoContinuar={inatividade.continuar} aoSair={() => handleLogout()} /> : null}
    {/* Irmã do Suspense, nunca filha: dentro dele a barra seria desmontada
        junto com o fallback no instante em que a tela nova aparece, e o fecho
        — o traço chegando a 100% — nunca chegaria a ser desenhado.

        NÃO aparece na landing. Ali ela não informa nada: quem chega pela
        primeira vez não está navegando entre telas, está abrindo um site — e um
        traço correndo no topo de uma página de vendas lê como problema, não
        como progresso. O painel, onde a pessoa clica de tela em tela, continua
        com ela. */}
    {naLanding ? null : <BarraDeProgresso />}
    <LimiteDeErro>
    <Suspense fallback={<Carregando />}>
    <Routes location={location}>
      <Route
        path="/login"
        element={
          /* ── De volta para onde a pessoa QUERIA ir ────────────────────────
             `location.state.de` é guardado pelo redirecionamento lá embaixo,
             quando alguém sem sessão abre um endereço fundo. Sem isto, o botão
             "gerar meu Pix agora" do e-mail de vencimento levava ao login e
             depois ao Dashboard — a pessoa entrava e tinha de procurar onde
             era, que é o oposto do que o botão prometeu.

             O destino é sempre um caminho INTERNO, montado por nós a partir da
             própria navegação; nada vindo de fora entra aqui. */
          session ? (
            <Navigate to={location.state?.de || destinoAposLogin} replace />
          ) : (
            <LoginPage onLogin={handleLogin} />
          )
        }
      />
      {/* Destino do link mágico do teste grátis: público e sem sessão. */}
      <Route path="/comecar" element={<TrialConfirmarPage />} />
      {/* O "ver por dentro" da landing: abre a sessão de demonstração (somente
          leitura, com tour obrigatório) e entra no painel. Ver DemoPage. */}
      <Route path="/demo" element={<DemoPage onLogin={handleLogin} />} />

      {/* Recuperação de senha. Dois caminhos para a MESMA página: `/recuperar-
          senha` pede o link, `/redefinir-senha?token=…` é para onde o e-mail
          aponta. Separá-los em componentes faria a segunda tela precisar de um
          jeito próprio de voltar para a primeira quando o link expira.

          Públicas por definição: quem esqueceu a senha não tem sessão. E sem o
          `session ?` do login — quem está logado e clicou no link do e-mail
          quer trocar a senha, não ser mandado de volta ao painel. */}
      {/* Públicas e independentes de sessão: quem está logado também precisa
          conseguir ler os termos sem ser jogado para o painel. */}
      <Route path="/termos" element={<TermosPage />} />
      <Route path="/privacidade" element={<PrivacidadePage />} />
      <Route path="/sobre" element={<SobrePage />} />
      <Route path="/contato" element={<ContatoPage />} />
      <Route path="/vitrines" element={<VitrinesPage />} />

      <Route path="/recuperar-senha" element={<RecuperarSenhaPage onLogin={handleLogin} />} />
      <Route path="/redefinir-senha" element={<RecuperarSenhaPage onLogin={handleLogin} />} />

      <Route path="/vitrine/:tenantSlug" element={<ShowcasePage />} />
      <Route path="/vitrine/:tenantSlug/imovel/:propertyId" element={<ShowcasePropertyPage />} />
      {/* A landing isolada do imóvel: a mesma página, sem menu, sugestões nem
          rodapé — para anúncio pago e lançamento. Ver o modo `isolada`. */}
      <Route path="/vitrine/:tenantSlug/imovel/:propertyId/lp" element={<ShowcasePropertyPage isolada />} />
      {/* Páginas de região: "imóveis em <bairro>" e "<tipo> em <bairro>". São
          as páginas que concorrem na busca por bairro — ver `utils/regioes.js`. */}
      <Route path="/vitrine/:tenantSlug/imoveis/:regiao" element={<RegiaoPage />} />
      <Route path="/vitrine/:tenantSlug/imoveis/:regiao/:tipo" element={<RegiaoPage />} />

      {/* Painel super-admin da Omnimob (sessão independente do tenant) */}
      <Route
        path="/admin/login"
        element={adminSession ? <Navigate to="/admin" replace /> : <AdminLoginPage onLogin={handleAdminLogin} />}
      />
      {/* Destino do convite de super-admin (`/admin/definir-senha?token=…`).
          Pública e sem o `adminSession ?`: quem já está logado e recebeu um
          convite para OUTRA conta quer definir aquela senha, não voltar ao
          painel. Ao salvar, a sessão nova substitui a antiga. */}
      <Route path="/admin/definir-senha" element={<AdminConvitePage onLogin={handleAdminLogin} />} />
      <Route
        path="/admin"
        element={adminSession ? comEntrada(<SuperAdminPage session={adminSession} onLogout={handleAdminLogout} />) : <Navigate to="/admin/login" replace />}
      />

      {/* Raiz + painel: UM layout só, de propósito.
          Havia duas rotas de layout — uma para "/" e outra para o resto —, e
          cada uma montava o seu próprio <AdminLayout>. Ir do Início para
          qualquer outra tela trocava de branch, e o React desmontava o painel
          inteiro e montava outro: sidebar recolhida voltava, o badge de leads
          refazia a busca, toasts sumiam no meio e o tour guiado morria na
          primeira troca de página (ele vive dentro do layout).
          É o mesmo motivo do invólucro sempre presente em `comEntrada`, uma
          camada acima — mudar o tipo do elemento naquela posição remonta tudo.

          Visitante continua caindo onde caía: landing na raiz, login no resto. */}
      <Route
        element={
          session && canAccessTenantPanel ? (
            comEntrada(<AdminLayout session={session} onLogout={handleLogout} onSessionUpdate={handleSessionUpdate} />)
          ) : session ? (
            <Navigate to={defaultPublicPath} replace />
          ) : location.pathname === "/" ? (
            <OmnimobLandingPage />
          ) : (
            /* Leva junto para ONDE a pessoa tentou ir. A rota `/login` devolve
               ela para cá depois de entrar — ver o comentário de lá. */
            <Navigate
              to="/login"
              replace
              state={{ de: `${location.pathname}${location.search}` }}
            />
          )
        }
      >
        {/* A raiz é o Dashboard do Hub. Quem não alcança o módulo vai para o
            Flow, se tiver; senão, para a vitrine. Nunca uma parede: quem chegou
            aqui por um link antigo precisa de uma tela que funcione. */}
        <Route path="/" element={
          podeHub
            ? <DashboardPage session={session} />
            : <Navigate to={podeFlow ? "/flow" : defaultPublicPath} replace />
        } />
        {/* ── O Painel do Gestor tem endereço próprio ─────────────────────
            São dois trabalhos diferentes: dirigir a imobiliária (faturamento,
            equipe, o que pede ação) e cuidar do acervo. Chega-se a ele pelo
            cabeçalho da barra lateral, e não por um item de menu.

            Sem a permissão, cai no painel de imóveis — que é onde a pessoa
            trabalha, e não numa parede de "sem acesso". */}
        <Route path="/inicio" element={
          podeHub && cargo?.verPainelGestor
            ? <InicioPage session={session} />
            : <Navigate to={podeHub ? "/" : podeFlow ? "/flow" : defaultPublicPath} replace />
        } />
        {/* ── Imóveis ───────────────────────────────────────────────────────
            Cada endereço diz o que a tela é, e é isso que mudou aqui.

            Antes, "Gerenciar Imóveis" — o índice de cartões — morava em
            `/imoveis/novo`, e o formulário só aparecia com `?ver=novo` grudado
            atrás. Quem olhava a barra do navegador lia "novo" numa tela que não
            cadastra nada, e o link do formulário carregava um parâmetro que
            repetia o que o caminho já dizia.

            A lista, que ocupava `/imoveis`, passa a ter nome próprio:
            `/imoveis/portfolio`. É ela que os botões "Ver portfólio", "Voltar" e
            o atalho da tela inicial procuram — todos foram atualizados junto.

            `/imoveis/portfolio` vem antes de `/imoveis/:propertyId` por clareza;
            o roteador já prefere o trecho literal ao parâmetro, mas ler as duas
            linhas na ordem em que se resolvem poupa a dúvida. */}
        <Route path="/imoveis" element={
          cargo?.gerenciarImoveis
            ? <ImovelFormPage session={session} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        <Route path="/imoveis/novo" element={
          cargo?.gerenciarImoveis
            ? <ImovelFormPage session={session} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        <Route path="/imoveis/portfolio" element={
          cargo?.gerenciarImoveis
            ? <ImovelListPage session={session} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        <Route path="/imoveis/editar" element={
          cargo?.gerenciarImoveis
            ? <ImovelFormPage session={session} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        {/* "Relatórios" reúne leads, relatório mensal, funil e comissões.
            /leads continua respondendo (redireciona) porque havia link para ele
            no menu, no badge e em tours — quebrar endereço antigo por
            renomeação de tela é o tipo de coisa que só aparece semanas depois. */}
        <Route path="/relatorios" element={
          cargo?.verRelatorios
            ? <RelatoriosPage session={session} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        <Route path="/leads" element={<Navigate to="/relatorios" replace />} />
        {/* As três são a MESMA página; a rota diz se é a lista ou o cadastro.
            Ver a nota no bloco de Clientes. */}
        <Route path="/usuarios" element={
          cargo?.gerenciarUsuarios
            ? <UsuariosPage session={session} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        <Route path="/usuarios/novo" element={
          cargo?.gerenciarUsuarios
            ? <UsuariosPage session={session} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        <Route path="/usuarios/:usuarioId" element={
          cargo?.gerenciarUsuarios
            ? <UsuariosPage session={session} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        {/* Sem permissão, de propósito: pedir ajuda e ler a resposta é direito
            de qualquer pessoa da equipe — o mesmo motivo de `chamadoRoutes`
            não ter `requirePermissao`. A lista e a conversa são a MESMA
            página; a rota diz qual das duas. */}
        <Route path="/suporte" element={<SuportePage session={session} />} />
        <Route path="/suporte/:numero" element={<SuportePage session={session} />} />
        {/* Só leitura, e só para quem tem `verAuditoria` — que nasce apenas no
            cargo Administrador. A trilha mostra a movimentação de todo mundo,
            inclusive de quem administra a conta. */}
        <Route path="/auditoria" element={
          cargo?.verAuditoria
            ? <AuditoriaPage session={session} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        <Route path="/agenda" element={
          podeVerAgenda(cargo)
            ? <AgendaPage session={session} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        <Route path="/financeiro" element={
          cargo?.gerenciarFinanceiro
            ? <FinanceiroPage session={session} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        {/* As três são a MESMA página; a rota diz se é a lista ou o cadastro.
            Ver a nota no bloco de Clientes. */}
        <Route path="/cargos" element={
          cargo?.gerenciarCargos
            ? <CargosPage session={session} onSessionUpdate={handleSessionUpdate} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        <Route path="/cargos/novo" element={
          cargo?.gerenciarCargos
            ? <CargosPage session={session} onSessionUpdate={handleSessionUpdate} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        <Route path="/cargos/:cargoId" element={
          cargo?.gerenciarCargos
            ? <CargosPage session={session} onSessionUpdate={handleSessionUpdate} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        {/* ── Clientes ──────────────────────────────────────────────────────
            As três são a MESMA página; o que muda é a rota, e é ela que decide
            se a tela mostra a lista ou o cadastro.

            O cadastro morava num `useState("list" | "form")`, e o preço disso
            aparecia em três lugares: F5 no meio do formulário voltava para a
            lista, o botão Voltar do navegador saía de `/clientes` inteiro (não
            havia entrada de histórico para a sub-tela) e não dava para mandar a
            alguém o link de um cliente. É a mesma migração que `/imoveis` já
            fez ao trocar `?ver=novo` por endereço próprio.

            `/clientes/novo` vem antes de `/clientes/:clienteId` por clareza; o
            roteador já prefere o trecho literal ao parâmetro, mas ler as duas
            linhas na ordem em que se resolvem poupa a dúvida. */}
        <Route path="/clientes" element={
          cargo?.gerenciarClientes
            ? <ClientesPage session={session} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        <Route path="/clientes/novo" element={
          cargo?.gerenciarClientes
            ? <ClientesPage session={session} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        <Route path="/clientes/:clienteId" element={
          cargo?.gerenciarClientes
            ? <ClientesPage session={session} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        {/* ── Tipos de imóvel ───────────────────────────────────────────────
            Cinco endereços para a MESMA página, e o aninhamento é real: um
            atributo mora dentro de um tipo. Era tudo `useState`, e editar um
            atributo com F5 devolvia a pessoa dois níveis acima. Ver a nota no
            bloco de Clientes.

            O literal vem antes do parâmetro nos dois níveis — o roteador já
            prefere assim, mas ler na ordem em que se resolve poupa a dúvida. */}
        <Route path="/tipos-imovel" element={
          cargo?.gerenciarImoveis
            ? <TiposImovelPage session={session} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        <Route path="/tipos-imovel/novo" element={
          cargo?.gerenciarImoveis
            ? <TiposImovelPage session={session} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        <Route path="/tipos-imovel/:tipoId" element={
          cargo?.gerenciarImoveis
            ? <TiposImovelPage session={session} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        <Route path="/tipos-imovel/:tipoId/atributos" element={
          cargo?.gerenciarImoveis
            ? <TiposImovelPage session={session} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        <Route path="/tipos-imovel/:tipoId/atributos/novo" element={
          cargo?.gerenciarImoveis
            ? <TiposImovelPage session={session} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        <Route path="/tipos-imovel/:tipoId/atributos/:atributoId" element={
          cargo?.gerenciarImoveis
            ? <TiposImovelPage session={session} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        <Route path="/configuracoes" element={
          cargo?.verConfiguracoes
            ? <ConfiguracaoPage session={session} onSessionUpdate={handleSessionUpdate} />
            : <Navigate to={defaultPublicPath} replace />
        } />
        {/* ── EDITAR PÁGINA É O PUCK, PARA TODO MUNDO ─────────────────────────
            Não há mais dois editores a escolher. Quem nunca migrou entra e vê a
            própria vitrine já traduzida, pronta para editar; quem já migrou vê
            o documento gravado. A tradução acontece na abertura e não grava
            nada sozinha — ver `VitrinePuckPage`.

            O editor antigo foi removido (31/10/2026). A porta de saída da
            migração continua existindo para o SUPORTE, sem ele: a vitrine
            pública ainda desenha o formato de coordenadas, e voltar uma
            imobiliária para ele é apagar a chave `puck` do `showcaseConfig`
            (`npm run vitrines-classicas -- --slug=X --voltar --aplicar`). */}
        <Route path="/vitrine/:tenantSlug/editar" element={
          cargo?.editarPagina
            ? <VitrinePuckPage />
            : <Navigate to={defaultPublicPath} replace />
        } />
        {/* O endereço do clássico continua levando a algum lugar: ao editor. */}
        <Route path="/vitrine/:tenantSlug/editar/classico" element={<Navigate to=".." relative="path" replace />} />
        {/* O endereço da avaliação continua valendo: links já circularam, e um
            404 numa URL que alguém guardou é pior que um apelido. */}
        <Route path="/vitrine/:tenantSlug/puck" element={
          <Navigate to={`/vitrine/${session?.tenant?.slug || ""}/editar`} replace />
        } />
        <Route path="/imoveis/:propertyId" element={
          cargo?.gerenciarImoveis && cargo?.verRelatorios
            ? <PropertyInsightsPage session={session} />
            : <Navigate to={defaultPublicPath} replace />
        } />

        {/* ══════════════════════════════════════════════════════════════════
            OMNIMOB FLOW
            ══════════════════════════════════════════════════════════════════

            Dentro do MESMO layout do Hub, e é a decisão central desta divisão:
            a moldura não troca. `ds-mod` (o seletor de módulo, que é também a
            porta do Painel do Gestor), `ds-foot`, a barra
            que abre no hover, o menu do perfil, os toasts — tudo continua sendo
            o mesmo componente, na mesma posição. O que muda é o conteúdo da
            navegação e o acento.

            Um `<Route element={<FlowLayout/>}>` paralelo seria a saída óbvia e
            é justamente a armadilha que o editor de vitrine já caiu duas vezes:
            duas versões da mesma moldura divergem, e a segunda envelhece
            calada. Aqui elas não podem divergir porque só existe uma.

            ── AS DUAS PORTAS, EM CADA ROTA ──

            `podeFlow` é `tenant.modulos` ∩ `cargo.acessarFlow`. As duas
            perguntas precisam ser sim, e elas são diferentes: a conta pode ter
            contratado sem que esta pessoa alcance, e esta pessoa pode ter a
            permissão numa conta que não contratou. Ver `utils/modulos.js`.

            Sem acesso, cai no destino padrão em vez de numa parede: quem chegou
            aqui por um link antigo ou por um menu que mudou não precisa de uma
            explicação, precisa de uma tela que funcione. */}
        <Route path="/flow" element={
          podeFlow ? <FlowInicioPage session={session} /> : <Navigate to={destinoAposLogin} replace />
        } />
        <Route path="/flow/funil" element={
          podeFlow && cargo?.gerenciarNegocios
            ? <FunilPage session={session} />
            : <Navigate to={podeFlow ? "/flow" : destinoAposLogin} replace />
        } />
        {/* `/novo` antes de `/:negocioId` — o roteador já prefere o literal ao
            parâmetro, mas ler as duas na ordem em que resolvem poupa a dúvida.
            É a mesma nota de `/imoveis/portfolio`, acima. */}
        <Route path="/flow/negocios/novo" element={
          podeFlow && cargo?.gerenciarNegocios
            ? <NegocioNovoPage session={session} />
            : <Navigate to={podeFlow ? "/flow" : destinoAposLogin} replace />
        } />
        <Route path="/flow/negocios/:negocioId" element={
          podeFlow && cargo?.gerenciarNegocios
            ? <NegocioPage session={session} />
            : <Navigate to={podeFlow ? "/flow" : destinoAposLogin} replace />
        } />
        <Route path="/flow/negocios" element={
          podeFlow && cargo?.gerenciarNegocios
            ? <NegociosPage session={session} />
            : <Navigate to={podeFlow ? "/flow" : destinoAposLogin} replace />
        } />
        {/* Basta UMA das duas permissões de validação: o jurídico e o
            financeiro veem a mesma fila, e cada um só consegue marcar a caixa
            do setor dele. Exigir as duas trancaria a tela para exatamente quem
            ela foi feita. */}
        <Route path="/flow/validacao" element={
          podeFlow && (cargo?.validarJuridico || cargo?.validarFinanceiro)
            ? <ValidacaoPage session={session} />
            : <Navigate to={podeFlow ? "/flow" : destinoAposLogin} replace />
        } />
        <Route path="/flow/comissoes" element={
          podeFlow && cargo?.verComissoes
            ? <ComissoesPage session={session} />
            : <Navigate to={podeFlow ? "/flow" : destinoAposLogin} replace />
        } />
        <Route path="/flow/captacao" element={
          podeFlow && cargo?.gerenciarCaptacao
            ? <CaptacaoPage session={session} />
            : <Navigate to={podeFlow ? "/flow" : destinoAposLogin} replace />
        } />
        <Route path="/flow/contratos" element={
          podeFlow && cargo?.gerenciarContratos
            ? <ContratosPage session={session} />
            : <Navigate to={podeFlow ? "/flow" : destinoAposLogin} replace />
        } />
        <Route path="/flow/modelos" element={
          podeFlow && cargo?.gerenciarContratos
            ? <ModelosPage session={session} />
            : <Navigate to={podeFlow ? "/flow" : destinoAposLogin} replace />
        } />
      </Route>

      {/* 404 DE VERDADE, e não um desvio para a home.

          Era `<Navigate to={defaultPublicPath} replace />`: quem abrisse um
          link velho, um resultado de busca envelhecido ou um endereço com um
          caractere trocado aterrissava na home sem explicação nenhuma — e a
          leitura natural disso é "o site perdeu a minha página". O `replace`
          ainda apagava o endereço torto do histórico, então nem o botão voltar
          desfazia.

          Também custava SEO: buscador que recebe 200 e conteúdo de home para
          mil endereços inexistentes trata todos como páginas legítimas
          duplicadas. */}
      <Route path="*" element={<NaoEncontradaPage />} />
    </Routes>
    </Suspense>
    </LimiteDeErro>
    </>
  );
}
