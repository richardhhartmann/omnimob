import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { adminApi, setAdminToken } from "../api";
import { Campo, CascaDeAcesso } from "../components/CascaDeAcesso.jsx";

/* ────────────────────────────────────────────────────────────────────────────
   O convite para operar a plataforma, do lado de quem o recebe.

   É a `DefinirNova` da recuperação de senha com o tom do super-admin: confere
   o link ANTES de mostrar os campos, e depois de salvar já entra — a rota
   devolve a sessão pronta, e mandar para o login seria pedir a senha que a
   pessoa acabou de escolher. Destino do link `/admin/definir-senha?token=…`.
   ──────────────────────────────────────────────────────────────────────────── */

export function AdminConvitePage({ onLogin }) {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const navigate = useNavigate();

  const [checando, setChecando] = useState(true);
  const [valido, setValido] = useState(false);
  const [convite, setConvite] = useState(null);
  const [senha, setSenha] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let vivo = true;
    if (!token) {
      setError("Convite inválido.");
      setChecando(false);
      return undefined;
    }
    adminApi.lerConvite(token)
      .then((r) => { if (vivo) { setValido(true); setConvite(r); } })
      .catch((err) => { if (vivo) setError(err.message || "Convite inválido."); })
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
      setError("A senha deve ter ao menos 8 caracteres.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const sessao = await adminApi.aceitarConvite(token, senha);
      setAdminToken(sessao.token);
      onLogin?.(sessao);
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(err.message || "Não foi possível definir a senha.");
      if (["TOKEN_USADO", "TOKEN_EXPIRADO", "TOKEN_INVALIDO"].includes(err?.body?.code)) {
        setValido(false);
      }
    } finally {
      setLoading(false);
    }
  }

  if (checando) {
    return (
      <CascaDeAcesso tom="admin" titulo="Conferindo o seu convite…" onSubmit={(e) => e.preventDefault()}>
        <p>Um instante.</p>
      </CascaDeAcesso>
    );
  }

  if (!valido) {
    return (
      <CascaDeAcesso
        tom="admin"
        titulo="Este convite não vale mais."
        descricao={error || "Peça a quem te convidou para reenviar o convite."}
        nota="Convites valem 24 horas e só funcionam uma vez."
        onSubmit={(e) => { e.preventDefault(); navigate("/admin/login", { replace: true }); }}
      >
        <button type="submit" className="lp-botao">Ir para o login</button>
      </CascaDeAcesso>
    );
  }

  const primeiroNome = convite?.nome ? convite.nome.split(" ")[0] : "";

  return (
    <CascaDeAcesso
      tom="admin"
      titulo={`${primeiroNome ? `Olá, ${primeiroNome}.` : "Quase lá."} Escolha a sua senha.`}
      descricao={
        `Seu acesso é ${convite?.email}${convite?.cargo ? `, com o cargo ${convite.cargo}` : ""}. ` +
        "Depois de salvar, você já entra no painel."
      }
      error={error}
      nota="O acesso à plataforma é monitorado."
      rodape={<Link to="/admin/login" className="ax-link">Já tem senha? Entre</Link>}
      onSubmit={handleSubmit}
    >
      <Campo
        rotulo="Senha"
        dica="No mínimo 8 caracteres."
        type="password"
        value={senha}
        onChange={(e) => setSenha(e.target.value)}
        required
        autoComplete="new-password"
        autoFocus
      />
      <Campo
        rotulo="Repita a senha"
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
