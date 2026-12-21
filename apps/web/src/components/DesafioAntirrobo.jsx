import { useEffect, useRef, useState } from "react";

/* O desafio do Cloudflare Turnstile. Só aparece quando o login devolve a chave
   do site, depois de erros seguidos (`api/services/captchaDoLogin.js`). O script
   vem do domínio deles e só é buscado nessa hora. */

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let carga = null;
const carregar = () => {
  carga ||= new Promise((ok, falha) => {
    const s = Object.assign(document.createElement("script"), { src: SRC, async: true, onload: () => ok(window.turnstile), onerror: () => { carga = null; s.remove(); falha(new Error("carga")); } });
    document.head.appendChild(s);
  });
  return carga;
};

/** Cada resposta vale uma tentativa: troque a `key` para pedir outra. */
export function DesafioAntirrobo({ chave, aoResolver }) {
  const caixa = useRef(null);
  const [erro, setErro] = useState(false);
  useEffect(() => {
    let id, vivo = true;
    carregar().then((t) => {
      if (vivo) id = t.render(caixa.current, { sitekey: chave, language: "pt-BR", callback: aoResolver, "expired-callback": () => aoResolver(""), "error-callback": () => setErro(true) });
    }).catch(() => vivo && setErro(true));
    return () => { vivo = false; if (id !== undefined) window.turnstile?.remove(id); };
  }, [chave]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div style={{ display: "grid", justifyItems: "center", gap: 8, minHeight: 65 }}>
      <div ref={caixa} />
      {erro ? <p className="dl-mono ax-nota" role="alert">Não consegui abrir a verificação. Confira sua conexão e recarregue a página.</p> : null}
    </div>
  );
}
