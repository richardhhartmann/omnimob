import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { Campo, CascaDeAcesso } from "../components/CascaDeAcesso.jsx";

/* ────────────────────────────────────────────────────────────────────────────
   Recuperação de senha — uma página, dois momentos.

   Sem token na URL, ela pede o login ou o e-mail. Com token (o link que chegou
   por e-mail), ela pede a senha nova. São a mesma página porque são o mesmo
   assunto, e porque a segunda precisa poder voltar para a primeira quando o
   link expira — o que num par de páginas separadas viraria uma ida e volta em
   que a pessoa se perde.

   A casca visual vem do `CascaDeAcesso`, a mesma do login, de propósito: nesta tela em
   particular, qualquer diferença de aparência em relação ao login parece golpe.
   ──────────────────────────────────────────────────────────────────────────── */

export function RecuperarSenhaPage({ onLogin }) {
  const [params] = useSearchParams();
  const token = params.get("token");
  /* `convite=1`: o link veio do cadastro de usuário, e a pessoa está CRIANDO a
     senha, não redefinindo. Mesma tela, mesma rota do servidor — só o texto
     muda, porque "recuperar acesso" para quem nunca teve acesso confunde. */
  const convite = params.get("convite") === "1";
  return token
    ? <DefinirNova token={token} onLogin={onLogin} convite={convite} />
    : <PedirLink />;
}

// ─── Momento 1: pedir o link ────────────────────────────────────────────────

function PedirLink() {
  const [identificador, setIdentificador] = useState("");
  const [loading, setLoading] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await api.pedirRecuperacaoSenha(identificador.trim());
      setEnviado(true);
    } catch (err) {
      /* A rota responde 200 mesmo quando não encontra ninguém, então cair aqui
         é falha de rede ou do servidor — nunca "conta não existe". */
      setError(err.message || "Não consegui enviar agora. Tente de novo em instantes.");
    } finally {
      setLoading(false);
    }
  }

  /* Confirmação sem promessa. "Enviamos para o seu e-mail" afirmaria que a conta
     existe e que ela tem e-mail — as duas coisas que a resposta esconde de
     propósito. O texto diz o que fazer e o que checar, sem confirmar nada. */
  if (enviado) {
    return (
      <CascaDeAcesso
        titulo="Se a conta existir, o link já está a caminho."
        descricao="Verifique a caixa de entrada e o spam. O link vale por 1 hora e só funciona uma vez."
        nota="Não recebeu? Confira se o acesso está correto e tente de novo."
        rodape={<Link to="/login" className="ax-link">Voltar para o login</Link>}
        onSubmit={(e) => e.preventDefault()}
      >
        <p>
          Se o seu usuário não tiver e-mail cadastrado, o link não chega. Nesse caso, quem redefine
          a sua senha é o administrador da sua imobiliária, na tela de Usuários.
        </p>
      </CascaDeAcesso>
    );
  }

  return (
    <CascaDeAcesso
      titulo="Esqueceu a sua senha?"
      descricao="Informe o seu login ou o e-mail cadastrado. Enviamos um link, que vale por 1 hora, para você escolher uma nova senha."
      error={error}
      rodape={<Link to="/login" className="ax-link">Voltar para o login</Link>}
      onSubmit={handleSubmit}
    >
      <Campo
        rotulo="Login ou e-mail"
        placeholder="seu.login ou voce@email.com"
        value={identificador}
        onChange={(e) => setIdentificador(e.target.value)}
        required
        autoComplete="username"
      />

      <button type="submit" className="lp-botao" disabled={loading}>
        {loading ? "Enviando…" : "Enviar o link"}
      </button>
    </CascaDeAcesso>
  );
}

// ─── Momento 2: escolher a senha nova ───────────────────────────────────────

function DefinirNova({ token, onLogin, convite = false }) {
  const navigate = useNavigate();
  const [checando, setChecando] = useState(true);
  const [valido, setValido] = useState(false);
  const [nome, setNome] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [codigo, setCodigo] = useState("");

  /* Confere o link ANTES de mostrar os campos. Sem isso a pessoa digitaria a
     senha duas vezes para só então descobrir que o link expirou — e teria de
     digitar tudo de novo depois de pedir outro. */
  useEffect(() => {
    let vivo = true;
    api.validarTokenSenha(token)
      .then((r) => { if (vivo) { setValido(true); setNome(r?.nome || ""); } })
      .catch((err) => { if (vivo) { setError(err.message || "Link inválido. Peça um novo."); setCodigo(err?.body?.code || ""); } })
      .finally(() => { if (vivo) setChecando(false); });
    return () => { vivo = false; };
  }, [token]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (senha !== confirmar) {
      setError("As senhas não conferem.");
      return;
    }
    if (senha.length < 8) {
      setError("A nova senha deve ter ao menos 8 caracteres.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const sessao = await api.redefinirSenha(token, senha);
      /* A rota devolve a sessão pronta. Mandar para o login depois de redefinir
         seria pedir a senha que a pessoa acabou de escolher, na tela seguinte. */
      onLogin?.(sessao);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.message || "Não foi possível redefinir a senha.");
      /* Token queimado ou vencido: os campos somem e sobra o caminho de pedir
         outro link, que é a única coisa que resolve. */
      if (["TOKEN_USADO", "TOKEN_EXPIRADO", "TOKEN_INVALIDO"].includes(err?.body?.code)) {
        setValido(false);
        setCodigo(err.body.code);
      }
    } finally {
      setLoading(false);
    }
  }

  if (checando) {
    return (
      <CascaDeAcesso
        titulo="Conferindo o seu link…"
        onSubmit={(e) => e.preventDefault()}
      >
        <p>Um instante.</p>
      </CascaDeAcesso>
    );
  }

  /* O e-mail do convite continua na caixa de entrada, e a pessoa clica nele de
     novo para entrar. A senha já existe: o caminho é o login, e não outro link. */
  if (!valido && convite && codigo === "TOKEN_USADO") {
    return (
      <CascaDeAcesso
        titulo="Você já criou a sua senha."
        descricao="Agora é só entrar com o seu usuário e a senha que você escolheu."
        rodape={<Link to="/recuperar-senha" className="ax-link">Esqueci a senha</Link>}
        onSubmit={(e) => { e.preventDefault(); navigate("/login", { replace: true }); }}
      >
        <button type="submit" className="lp-botao">Entrar no painel</button>
      </CascaDeAcesso>
    );
  }

  if (!valido) {
    return (
      <CascaDeAcesso
        titulo="Este link não vale mais."
        descricao={error || "Peça um novo link para escolher a sua senha."}
        nota={convite ? "O link do convite tem prazo e só funciona uma vez." : "Links de recuperação valem 1 hora e só funcionam uma vez."}
        rodape={<Link to="/login" className="ax-link">Voltar para o login</Link>}
        onSubmit={(e) => { e.preventDefault(); navigate("/recuperar-senha", { replace: true }); }}
      >
        <button type="submit" className="lp-botao">Pedir um novo link</button>
      </CascaDeAcesso>
    );
  }

  return (
    <CascaDeAcesso
      titulo={`${nome ? `Olá, ${nome.split(" ")[0]}.` : "Quase lá."} ${convite ? "Crie a sua senha para entrar." : "Escolha a sua nova senha."}`}
      descricao={convite
        ? "Esta senha é a da sua conta no painel. Depois de salvar, você já entra, e nas próximas vezes pode entrar com o seu e-mail."
        : "Depois de salvar, você já entra no painel. Não precisa fazer login de novo."}
      error={error}
      rodape={<Link to="/login" className="ax-link">Voltar para o login</Link>}
      onSubmit={handleSubmit}
    >
      <Campo
        rotulo={convite ? "Senha" : "Nova senha"}
        dica="No mínimo 8 caracteres."
        type="password"
        value={senha}
        onChange={(e) => setSenha(e.target.value)}
        required
        autoComplete="new-password"
      />
      <Campo
        rotulo={convite ? "Repita a senha" : "Repita a nova senha"}
        type="password"
        value={confirmar}
        onChange={(e) => setConfirmar(e.target.value)}
        required
        autoComplete="new-password"
      />

      <button type="submit" className="lp-botao" disabled={loading}>
        {loading ? "Salvando…" : "Salvar e entrar"}
      </button>
    </CascaDeAcesso>
  );
}

export default RecuperarSenhaPage;
