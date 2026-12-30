import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { BotaoGoogle } from "../components/BotaoGoogle.jsx";
import { DesafioAntirrobo } from "../components/DesafioAntirrobo.jsx";
import { Campo, CascaDeAcesso, UltimoUtilizado } from "../components/CascaDeAcesso.jsx";
import { GOOGLE, SENHA, lerUltimoAcesso, registrarUltimoAcesso } from "../utils/ultimoAcesso";
import { useSaidaDeAuth } from "../styles/omnimobKit";

/* Login do painel do tenant.

   A página é só o FORMULÁRIO: a cidade, os recortes e a saída animada moram no
   `CascaDeAcesso`, compartilhado com o login do super-admin e com a
   recuperação de senha. */

/* Avisos de quem chegou ao login por uma ação do produto. A chave viaja no
   state do roteador (ver `handleLogout` no App) e some depois de lida — sem
   isso, o recado voltaria a cada F5 e a cada passo para trás. */
const AVISOS_DE_ENTRADA = {
  "sessao-encerrada": "Sessão encerrada. Entre novamente para voltar ao painel.",
  /* Estes dois só existem desde que o acesso passou a ser conferido no banco a
     cada requisição. Antes, quem fosse desativado seguia usando o painel até o
     token vencer — não havia momento em que este recado pudesse aparecer. */
  "acesso-revogado": "Seu acesso foi encerrado. Fale com o administrador da sua imobiliária.",
  "acesso-restrito": "Seu cargo não entra no painel neste horário ou a partir desta rede. Fale com o administrador da sua imobiliária.",
  "inatividade": "Você ficou um tempo sem usar o painel e a sessão foi encerrada. Entre novamente para continuar.",
  "conta-inativa": "A conta da sua imobiliária está desativada. Assine um plano para voltar a usar o painel.",
};

export function LoginPage({ onLogin }) {
  const [searchParams] = useSearchParams();
  const tenantFromShowcase = searchParams.get("tenant") || "";
  const local = useLocation();
  const navegar = useNavigate();
  /* Quem acabou de assinar chega aqui vindo do modal da landing, com o acesso
     no state do roteador. Preencher os campos evita copiar e colar de uma tela
     que ele acabou de fechar — e a senha é temporária mesmo, trocada logo em
     seguida. Só vale na montagem: depois disso os campos são de quem digita. */
  const recebidas = local.state?.credenciais || null;
  const [form, setForm] = useState({
    login: recebidas?.login || "",
    senha: recebidas?.senha || "",
  });
  // Guardado à parte porque a limpeza logo abaixo apaga `recebidas` no
  // re-render, e o aviso da tela precisa continuar de pé. `origem` diz de qual
  // fluxo o acesso veio — assinatura (padrão) ou liberação do teste grátis.
  const [origem] = useState(recebidas ? local.state?.origem || "assinatura" : null);
  const veioDeAcessoPronto = Boolean(origem);
  /* Recado de quem chegou aqui por uma AÇÃO, e não digitando o endereço. Hoje
     só "encerrei a sessão"; a forma é de mapa para o dia em que houver outro
     ("sua sessão expirou", por exemplo).

     Guardado em estado na montagem pelo mesmo motivo das credenciais: a limpeza
     logo abaixo apaga `local.state` no re-render, e o aviso precisa continuar
     de pé enquanto a pessoa lê. */
  const [aviso] = useState(() => AVISOS_DE_ENTRADA[local.state?.motivo] || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  /* A chave do desafio, quando o servidor passa a exigi-lo; `vez` muda a cada
     tentativa, porque a resposta só vale uma vez. */
  const [desafio, setDesafio] = useState(null); // { chave, vez, resposta }
  const { saindo, sair } = useSaidaDeAuth();

  /* Qual caminho funcionou nesta máquina da última vez. Lido UMA vez, na
     montagem: ele muda no meio do login bem-sucedido, e reler faria o marcador
     saltar para o outro botão no instante em que a tela está saindo. */
  const [ultimoAcesso] = useState(lerUltimoAcesso);

  /* Limpa o state assim que ele é lido: sem isso a senha ficaria no
     history.state do navegador e voltaria a cada F5 ou passo para trás. */
  useEffect(() => {
    if (!recebidas && !local.state?.motivo) return;
    navegar(local.pathname + local.search, { replace: true, state: null });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Quando o backend exige definir senha (1º acesso ou troca obrigatória),
  // guardamos o login/senha atual e trocamos para a tela de nova senha.
  const [novaSenhaFor, setNovaSenhaFor] = useState(null); // { login, senhaAtual } | null

  function validarTenant(session) {
    if (tenantFromShowcase && session?.tenant?.slug !== tenantFromShowcase) {
      setError("Este usuário não pertence ao tenant da vitrine selecionada.");
      return false;
    }
    return true;
  }

  /* O botão do Google só existe se o servidor souber falar com ele. */
  const [google, setGoogle] = useState({ disponivel: false, clientId: null });
  const [comGoogle, setComGoogle] = useState(false);
  useEffect(() => {
    api.googleDisponivel().then(setGoogle).catch(() => {});
  }, []);

  async function entrarComGoogle(credencial) {
    setComGoogle(true);
    setError("");
    try {
      const session = await api.entrarComGoogle(credencial);
      if (!validarTenant(session)) return;
      registrarUltimoAcesso(GOOGLE);
      sair(() => onLogin(session));
    } catch (err) {
      /* A mensagem do servidor já explica o caso mais comum — conta sem vínculo
         — e diz o que fazer. Substituí-la por um genérico apagaria a única
         instrução que a pessoa tem. */
      setError(err.message || "Não consegui entrar com o Google.");
    } finally {
      setComGoogle(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const session = await api.login(desafio ? { ...form, captcha: desafio.resposta } : form);
      if (!validarTenant(session)) return;
      /* Só depois de a sessão vir. Gravar no envio marcaria como "último
         utilizado" um caminho que acabou de recusar a senha. */
      registrarUltimoAcesso(SENHA);
      // A troca de sessão só acontece quando a tela terminar de sair.
      sair(() => onLogin(session));
    } catch (err) {
      setDesafio((d) => (err?.body?.captcha ? { chave: err.body.captcha, vez: (d?.vez || 0) + 1, resposta: "" } : null));
      if (err?.body?.forcaAlterarSenha) {
        // Cai na tela de definir nova senha.
        setNovaSenhaFor({ login: err.body.login || form.login, senhaAtual: form.senha });
        setError("");
      } else if (err?.body?.precisaAtivar) {
        /* Conta criada pelo painel e ainda sem senha: a ativação é pelo link
           do e-mail de convite, e não por aqui. A mensagem do servidor já diz
           isso e aponta o reenvio pelo administrador. */
        setError(err.message);
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }

  if (novaSenhaFor) {
    return (
      <DefinirSenhaCard
        alvo={novaSenhaFor}
        onCancelar={() => { setNovaSenhaFor(null); setError(""); }}
        onConcluir={(session) => { if (validarTenant(session)) onLogin(session); }}
      />
    );
  }

  return (
    <CascaDeAcesso
      titulo={
        veioDeAcessoPronto
          ? origem === "teste"
            ? "Teste liberado. É só entrar."
            : "Assinatura confirmada. É só entrar."
          : "Entre no painel da sua imobiliária."
      }
      descricao={
        veioDeAcessoPronto
          ? "Já preenchemos o seu acesso. Na sequência, vamos pedir que você troque a senha temporária."
          : tenantFromShowcase
            ? `Você está entrando na conta ${tenantFromShowcase}. Use o login dessa imobiliária.`
            : ""
      }
      onSubmit={handleSubmit}
      error={error}
      aviso={aviso}
      saindo={saindo}
      /* ── Sem link para /admin/login ────────────────────────────────────
         A porta da administração da plataforma existe, mas não se anuncia
         na tela por onde entram todos os clientes. Ela não vale como
         segredo — a rota continua respondendo a quem digitar o endereço, e
         tratar isso como proteção seria segurança por obscuridade. O que
         ela evita é outra coisa: um alvo apontado, com nome e link, na
         página mais visitada do produto. Quem precisa dela sabe o caminho
         e o guarda nos favoritos. */
      rodape={<Link to="/recuperar-senha" className="ax-link">Esqueci minha senha</Link>}
    >
      <Campo
        rotulo="Login ou e-mail"
        placeholder="seu.login ou voce@email.com"
        value={form.login}
        onChange={(e) => setForm((prev) => ({ ...prev, login: e.target.value }))}
        required
        autoComplete="username"
      />
      <Campo
        rotulo="Senha"
        type="password"
        value={form.senha}
        onChange={(e) => setForm((prev) => ({ ...prev, senha: e.target.value }))}
        autoComplete="current-password"
      />

      {desafio ? <DesafioAntirrobo key={desafio.vez} chave={desafio.chave} aoResolver={(resposta) => setDesafio((d) => d && { ...d, resposta })} /> : null}

      <UltimoUtilizado marcado={ultimoAcesso === SENHA}>
        <button type="submit" className="lp-botao" disabled={loading || (desafio && !desafio.resposta)}>
          {loading ? "Entrando…" : "Entrar"}
        </button>
      </UltimoUtilizado>

      {/* ── Entrar com Google ────────────────────────────────────────────────
          Só aparece se o servidor tiver client id configurado. Um botão de
          login que falha no clique é pior que um a menos: ele quebra a
          confiança no passo em que ela mais importa.

          E ele NÃO cria conta. Quem nunca vinculou recebe uma recusa que diz o
          caminho — entrar uma vez com login e senha e vincular pelo menu do
          perfil. Se criasse, qualquer pessoa com uma conta Google entraria no
          painel de qualquer imobiliária. */}
      {google.disponivel ? (
        <>
          <div className="ax-divisor">ou continue com</div>
          {/* O botão é desenhado pelo Google. A primeira versão era nosso, com
              `prompt()` por trás — e o One Tap foi suprimido pelo navegador em
              toda tentativa (FedCM desativado, 403 no status). Ver
              `utils/google.js`. */}
          {comGoogle
            ? <p className="ax-nota">Entrando…</p>
            : (
              <UltimoUtilizado marcado={ultimoAcesso === GOOGLE}>
                <div className="ax-google">
                  <BotaoGoogle clientId={google.clientId} aoReceber={entrarComGoogle} largura={320} aparencia={{ shape: "rectangular", logo_alignment: "center" }} />
                </div>
              </UltimoUtilizado>
            )}
        </>
      ) : null}
    </CascaDeAcesso>
  );
}

// ─── Tela de definição de nova senha (primeiro acesso / troca obrigatória) ────

function DefinirSenhaCard({ alvo, onConcluir, onCancelar }) {
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { saindo, sair } = useSaidaDeAuth();

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (novaSenha.length < 8) {
      setError("A nova senha deve ter ao menos 8 caracteres.");
      return;
    }
    if (novaSenha !== confirmar) {
      setError("As senhas não coincidem.");
      return;
    }
    setLoading(true);
    try {
      const session = await api.definirSenha({
        login: alvo.login,
        senhaAtual: alvo.senhaAtual,
        novaSenha,
      });
      sair(() => onConcluir(session));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <CascaDeAcesso
      titulo="Defina a sua senha para continuar."
      onSubmit={handleSubmit}
      error={error}
      /* Sem `aviso` aqui. Ele existe no `LoginPage` e descreve por que a pessoa
         CAIU na tela de login — "sua sessão foi encerrada", por exemplo. Este
         cartão só aparece DEPOIS de um login bem-sucedido, então repetir aquele
         texto seria falar de um problema que acabou de ser resolvido.

         Antes a linha era `aviso={aviso}`, referenciando uma variável de outro
         componente: derrubava a tela inteira com "aviso is not defined" no
         primeiro acesso de todo usuário novo — exatamente quando a troca de
         senha é obrigatória. */
      saindo={saindo}
    >
      <Campo
        rotulo="Nova senha"
        dica="No mínimo 8 caracteres."
        autoFocus
        type="password"
        value={novaSenha}
        onChange={(e) => setNovaSenha(e.target.value)}
        required
        autoComplete="new-password"
      />
      <Campo
        rotulo="Repita a nova senha"
        type="password"
        value={confirmar}
        onChange={(e) => setConfirmar(e.target.value)}
        required
        autoComplete="new-password"
      />

      <button type="submit" className="lp-botao" disabled={loading}>
        {loading ? "Salvando…" : "Definir senha e entrar"}
      </button>
      <button type="button" className="ax-link" onClick={onCancelar} disabled={loading}>Voltar</button>
    </CascaDeAcesso>
  );
}
