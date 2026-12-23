import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PaperPlaneRight, Sparkle } from "@phosphor-icons/react";
import { api } from "../api";
import { useTituloDaTela } from "../utils/contextoDeCabecalho.jsx";
import { useChegada } from "../utils/filtrosLembrados.js";

/* Pergunta em português, resposta com os números da imobiliária. Quem decide o
   que dá para consultar é o servidor, pelos relatórios que o cargo abre. A
   conversa vive só nesta tela. */
const SUGESTOES = [
  "Quantos leads chegaram neste mês e de onde vieram?",
  "Quem mais fechou negócios nos últimos três meses?",
  "Quais imóveis ativos estão sem nenhum lead?",
  "Por que perdemos leads neste mês?",
];

export function AssistenteDeDados({ session }) {
  useTituloDaTela({ titulo: "Pergunte aos seus dados", subtitulo: "Respostas com os números da sua imobiliária." });
  const navigate = useNavigate();
  const [conversa, setConversa] = useState([]);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const fim = useRef(null);
  useEffect(() => { if (conversa.length) fim.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [conversa, pensando]);

  async function perguntar(pergunta) {
    if (pensando || pergunta.trim().length < 3) return;
    const historico = conversa.filter((m) => !m.erro).map(({ autor, texto: t }) => ({ autor, texto: t }));
    setConversa((c) => [...c, { autor: "pessoa", texto: pergunta.trim() }]);
    setTexto("");
    setPensando(true);
    try {
      const r = await api.perguntarIA(session?.tenant?.slug, { pergunta: pergunta.trim(), historico });
      setConversa((c) => [...c, { autor: "ia", texto: r.resposta, fontes: r.consultados }]);
    } catch (e) {
      setConversa((c) => [...c, { autor: "ia", texto: e.message, erro: true }]);
      setTexto(pergunta); // o que a pessoa escreveu não se perde
    } finally { setPensando(false); }
  }

  // A pergunta escrita na busca do painel (Ctrl+K) já chega feita.
  useChegada((_, state) => {
    if (!state?.pergunta) return;
    perguntar(state.pergunta);
    navigate("/relatorios?ver=assistente", { replace: true, state: null }); // F5 não pergunta de novo
  });

  return (
    <div className="glass-panel assistente">
      <div className="assistente__conversa" role="log" aria-live="polite">
        {!conversa.length ? (
          <div className="assistente__inicio">
            <Sparkle size={26} weight="duotone" />
            <p>Pergunte como perguntaria a alguém da equipe.</p>
            <div>{SUGESTOES.map((s) => <button key={s} type="button" className="btn-secundario" onClick={() => perguntar(s)}>{s}</button>)}</div>
          </div>
        ) : conversa.map((m, i) => (
          <div key={i} className={`assistente__fala is-${m.autor}${m.erro ? " is-erro" : ""}`}>
            <p>{m.texto}</p>
            {m.fontes?.length ? <small>Consultei: {m.fontes.join(", ")}</small> : null}
          </div>
        ))}
        {pensando ? <div className="assistente__fala is-ia"><p>Consultando os relatórios…</p></div> : null}
        <span ref={fim} />
      </div>
      <form className="assistente__campo" onSubmit={(e) => { e.preventDefault(); perguntar(texto); }}>
        <input value={texto} maxLength={1000} onChange={(e) => setTexto(e.target.value)} placeholder="Ex.: quanto vendemos em novembro?" aria-label="Sua pergunta" autoFocus />
        <button type="submit" className="btn-principal" disabled={pensando || texto.trim().length < 3} aria-label="Perguntar"><PaperPlaneRight size={17} weight="fill" /></button>
      </form>
      <small className="assistente__nota">A IA pode errar. Confira no relatório antes de decidir.</small>
    </div>
  );
}
