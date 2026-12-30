import { useState } from "react";
import { Link } from "react-router-dom";
import { adminApi, setAdminToken } from "../api";
import { Campo, CascaDeAcesso } from "../components/CascaDeAcesso.jsx";
import { useSaidaDeAuth } from "../styles/omnimobKit";

/* Login do painel super-admin.

   Mesma casca do login do cliente (`CascaDeAcesso`), com `tom="admin"`: o que
   muda é a paleta, a hora da cidade e o recado.

   ── DUAS ETAPAS QUANDO HÁ SEGUNDO FATOR ──

   A senha é a primeira. Se a conta tiver aplicativo autenticador ligado, o
   servidor não devolve sessão: devolve um DESAFIO de cinco minutos, e a tela
   troca os campos pelo de seis dígitos. A senha digitada NÃO fica guardada
   esperando o segundo passo — é o desafio que carrega "a senha já passou".

   Contas sem segundo fator entram num passo só, como sempre. */

export function AdminLoginPage({ onLogin }) {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  // Quando existe, a tela está no segundo passo.
  const [desafio, setDesafio] = useState(null);
  const [codigo, setCodigo] = useState("");
  const { saindo, sair } = useSaidaDeAuth();

  function entrar(res) {
    setAdminToken(res.token);
    /* A troca de sessão só acontece quando a tela terminar de sair. As
       permissões vão junto para o painel desenhar o menu certo no primeiro
       quadro — ele as relê do servidor logo em seguida (`GET /api/admin/eu`). */
    sair(() => onLogin({
      token: res.token, email: res.email, nome: res.nome, id: res.id,
      cargo: res.cargo, cargoId: res.cargoId, permissoes: res.permissoes,
    }));
  }

  async function handleSenha(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await adminApi.login({ email, senha });
      if (res?.precisaTotp) {
        setDesafio(res.desafio);
        /* A senha sai da memória da tela junto: daqui em diante quem prova a
           primeira etapa é o desafio, e guardá-la só aumentaria a superfície. */
        setSenha("");
        return;
      }
      entrar(res);
    } catch (err) {
      setError(err.message || "Falha no login.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCodigo(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await adminApi.loginTotp(desafio, codigo);
      /* Quantos códigos de recuperação sobraram vive na aba Segurança do
         painel, que os lê do servidor. Guardar o número aqui daria duas fontes
         para o mesmo dado — e a desta tela envelheceria na primeira ativação
         nova. A resposta traz `recuperacaoRestantes` para quem precisar. */
      entrar(res);
    } catch (err) {
      /* Desafio vencido tem saída diferente de código errado: um pede a senha
         de novo, o outro pede o próximo código. Insistir no campo errado é o
         que essa distinção evita. */
      if (err?.body?.code === "DESAFIO_EXPIRADO") {
        setDesafio(null);
        setCodigo("");
        setAviso("A etapa da senha expirou. Entre novamente.");
        setError("");
      } else {
        setError(err.message || "Codigo invalido.");
      }
    } finally {
      setLoading(false);
    }
  }

  if (desafio) {
    return (
      <CascaDeAcesso
        tom="admin"
        titulo="Digite o código do seu aplicativo."
        descricao="São seis dígitos, e eles trocam a cada 30 segundos. Sem o celular, use um dos códigos de recuperação."
        error={error}
        saindo={saindo}
        onSubmit={handleCodigo}
        nota="O código vale uma vez só."
        rodape={
          <button
            type="button"
            className="ax-link"
            onClick={() => { setDesafio(null); setCodigo(""); setError(""); }}
          >
            Voltar e digitar a senha
          </button>
        }
      >
        <Campo
          key="codigo" /* sem isto o React reaproveita o campo do e-mail, e o `autoFocus` não acontece */
          rotulo="Código"
          dica={"Ou um código de recuperação, no formato XXXXX\u2011XXXXX."} /* hífen que não quebra a linha */
          className="ax-codigo"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          required
          /* `one-time-code` é o que faz o iOS e o Android oferecerem o código
             copiado; `off` no autocorretor porque ele "conserta" o hífen do
             código de recuperação. */
          autoComplete="one-time-code"
          autoCorrect="off"
          autoCapitalize="characters"
          spellCheck={false}
          inputMode="text"
          maxLength={11}
          placeholder="000000"
          autoFocus
        />

        <button type="submit" className="lp-botao" disabled={loading}>
          {loading ? "Conferindo…" : "Confirmar"}
        </button>
      </CascaDeAcesso>
    );
  }

  return (
    <CascaDeAcesso
      tom="admin"
      titulo="Painel super-admin."
      descricao="Acesso restrito e monitorado. Use as credenciais da plataforma."
      error={error}
      aviso={aviso}
      saindo={saindo}
      onSubmit={handleSenha}
      rodape={<Link to="/login" className="ax-link">É de uma imobiliária? Entre no painel do cliente</Link>}
    >
      <Campo
        rotulo="E-mail"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
        autoComplete="username"
      />
      <Campo
        rotulo="Senha"
        type="password"
        value={senha}
        onChange={(e) => setSenha(e.target.value)}
        required
        autoComplete="current-password"
      />

      <button type="submit" className="lp-botao" disabled={loading}>
        {loading ? "Entrando…" : "Entrar"}
      </button>
    </CascaDeAcesso>
  );
}
