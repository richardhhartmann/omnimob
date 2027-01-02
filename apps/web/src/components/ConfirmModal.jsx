import { useCallback, useState } from "react";
import { Question, Warning } from "@phosphor-icons/react";
import { Modal } from "./Modal.jsx";

/* A confirmação do painel. É o `Modal` de sempre com a pergunta e dois botões:
   véu, Esc, foco e tema vêm dele. O botão que confirma já nasce com o foco, então
   Enter confirma e Esc cancela.

   `tone` continua em "danger" por padrão: quase toda confirmação daqui é sobre
   apagar ou desativar algo. "primary" existe para o caso oposto — confirmar um
   upgrade de plano em vermelho faz a pessoa hesitar diante de uma coisa boa. */
export function ConfirmModal({ open, message, confirmLabel = "Confirmar", tone = "danger", onConfirm, onCancel }) {
  const perigo = tone !== "primary";
  return (
    <Modal
      aberto={open}
      aoFechar={onCancel}
      papel="alertdialog"
      largura={420}
      titulo={`${confirmLabel}?`}
      adorno={perigo ? <Warning size={20} weight="fill" color="#ef4444" /> : <Question size={20} weight="fill" color="var(--accent)" />}
      acoes={<>
        <button type="button" className="btn-secundario" onClick={onCancel}>Cancelar</button>
        <button
          type="button"
          autoFocus
          className={`btn-principal${perigo ? " is-perigo" : ""}`}
          onClick={onConfirm}
          /* Enter segurado no botão que ABRIU a pergunta não pode responder a ela. */
          onKeyDown={(e) => { if (e.key === "Enter" && e.repeat) e.preventDefault(); }}
        >
          {confirmLabel}
        </button>
      </>}
    >
      {/* Quem chama escreve a mensagem em parágrafos e listas: a quebra vale. */}
      <p className="mdl-pergunta">{message}</p>
    </Modal>
  );
}

// ── Hook ──────────────────────────────────────────────────────────────────────

const FECHADA = { open: false, message: "", confirmLabel: "Confirmar", tone: "danger", resolve: null };

export function useConfirm() {
  const [state, setState] = useState(FECHADA);

  const confirm = useCallback((message, confirmLabel = "Confirmar", tone = "danger") => {
    return new Promise((resolve) => {
      setState({ open: true, message, confirmLabel, tone, resolve });
    });
  }, []);

  function close(value) {
    state.resolve?.(value);
    setState(FECHADA);
  }

  const modal = (
    <ConfirmModal
      open={state.open}
      message={state.message}
      confirmLabel={state.confirmLabel}
      tone={state.tone}
      onConfirm={() => close(true)}
      onCancel={() => close(false)}
    />
  );

  return { confirm, modal };
}

/* A pergunta de um texto só, no lugar do `window.prompt`. `perguntar` devolve o
   texto, ou `null` se a pessoa desistiu: quem chama PARA no `null`. */
export function usePergunta() {
  const [pergunta, setPergunta] = useState(null);
  const [texto, setTexto] = useState("");

  const perguntar = useCallback((titulo, { acao = "Salvar", obrigatoria = false, inicial = "", exemplo = "", teto = 500 } = {}) => new Promise((resolve) => {
    setTexto(inicial);
    setPergunta({ titulo, acao, obrigatoria, exemplo, teto, resolve });
  }), []);
  const fechar = (valor) => { pergunta.resolve(valor); setPergunta(null); };

  const modal = pergunta ? (
    <Modal aoFechar={() => fechar(null)} largura={440} titulo={pergunta.titulo}
      acoes={<>
        <button type="button" className="btn-secundario" onClick={() => fechar(null)}>Cancelar</button>
        <button type="submit" form="form-pergunta" className="btn-principal" disabled={pergunta.obrigatoria && !texto.trim()}>{pergunta.acao}</button>
      </>}>
      <form id="form-pergunta" className="form-linhas" onSubmit={(e) => { e.preventDefault(); fechar(texto.trim()); }}>
        <input autoFocus aria-label={pergunta.titulo} maxLength={pergunta.teto} value={texto} onChange={(e) => setTexto(e.target.value)}
          placeholder={pergunta.exemplo || (pergunta.obrigatoria ? "" : "Opcional")} />
      </form>
    </Modal>
  ) : null;

  return { perguntar, modal };
}
