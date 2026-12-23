import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "@phosphor-icons/react";

/* ────────────────────────────────────────────────────────────────────────────
   O modal do painel. Um só.

   ── POR QUE ELE PRECISA SER UM COMPONENTE, E NÃO UMA CONVENÇÃO ──

   Cada modal desta base montava o próprio véu com `position: fixed`. Isso
   FUNCIONA em quase toda tela, e falha em silêncio nas que importam — o
   `AdminLayout` embrulha o `<Outlet/>` numa `<div>` com a animação
   `chicEntrance`, que termina em `matrix` identidade. Invisível a olho nu, e
   suficiente para a div virar BLOCO DE CONTENÇÃO.

   A partir daí `position: fixed` deixa de medir pela JANELA e passa a medir por
   ela. O véu cobre só o pedaço da página onde o conteúdo está, o resto segue
   claro e clicável, e o modal parece "meio quebrado" — que foi exatamente o
   sintoma na exclusão de imóvel.

   É a armadilha recorrente daqui: o fantasma do arrasto na biblioteca do editor
   caiu nela primeiro (ver o comentário em `ShowcaseEditorPage`). A única defesa
   confiável é sair do `transform` — `createPortal` para o `<body>`, sempre.
   Modal novo que monte o próprio `fixed` volta a cair.

   ── UM MODAL SOBRE O OUTRO ──

   `pilha` diz qual está por cima: o Esc e o Tab são só dele. Sem isso a
   confirmação aberta de dentro de um cadastro fechava os dois de uma vez.

   ── FECHAR É EXPLÍCITO ──

   Sai pelo X ou pelo Esc. Clicar no véu NÃO fecha, de propósito: estes modais
   carregam decisão (excluir imóvel, remover anúncio de portal), e um clique
   torto perdendo o que a pessoa já marcou é pior que um clique a mais para
   sair. `aoFecharPeloFundo` existe para quem quiser o contrário em modal
   puramente informativo.
   ──────────────────────────────────────────────────────────────────────────── */

const pilha = [];
const FOCAVEIS = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';

export function Modal({
  aberto = true,
  aoFechar,
  titulo,
  subtitulo,
  /* Enfeite à esquerda do título — o triângulo de perigo, um ícone de rede. */
  adorno,
  largura = 480,
  /* Rodapé de ações. Fica fora do corpo rolável, então os botões continuam
     visíveis num modal alto. */
  acoes,
  /* Trava o X e o Esc enquanto uma operação está em curso: fechar no meio de um
     DELETE deixaria a pessoa sem saber se ele aconteceu. */
  ocupado = false,
  aoFecharPeloFundo = false,
  papel = "dialog",
  children,
}) {
  const raizRef = useRef(null);
  /* Anotado no render: no efeito, o `autoFocus` de dentro já levou o foco. */
  const abridor = useRef(null);
  if (aberto && !raizRef.current) abridor.current = document.activeElement;

  /* Entra na pilha, leva o foco para dentro e, ao fechar, devolve o foco a quem
     abriu. A saída animada é uma cópia do cartão: o React já tirou o original da
     tela, e segurá-lo montado obrigaria todo dono a esperar a animação. */
  useLayoutEffect(() => {
    if (!aberto) return undefined;
    const raiz = raizRef.current;
    const antes = abridor.current;
    pilha.push(raiz);
    if (!raiz.contains(document.activeElement)) raiz.querySelector(".mdl-cartao").focus({ preventScroll: true });
    return () => {
      pilha.splice(pilha.indexOf(raiz), 1);
      if (antes?.isConnected) antes.focus?.({ preventScroll: true });
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const copia = raiz.cloneNode(true);
      copia.classList.add("is-saindo");
      copia.inert = true;
      copia.removeAttribute("role");
      document.body.append(copia);
      setTimeout(() => copia.remove(), 160);
    };
  }, [aberto]);

  /* A rolagem do fundo trava enquanto o modal está aberto. Sem isto, a roda do
     mouse sobre o véu rola a página atrás dele. */
  useEffect(() => {
    if (!aberto) return undefined;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = anterior; };
  }, [aberto]);

  const fechar = useRef(null);
  useEffect(() => { fechar.current = ocupado ? null : aoFechar; });
  useEffect(() => {
    if (!aberto) return undefined;
    const aoTeclar = (e) => {
      const raiz = raizRef.current;
      if (e.defaultPrevented || pilha.at(-1) !== raiz) return;
      if (e.key === "Escape" && fechar.current) {
        e.preventDefault(); // o de baixo e os atalhos do painel não respondem à mesma tecla
        fechar.current();
      } else if (e.key === "Tab" && (raiz.contains(document.activeElement) || document.activeElement === document.body)) {
        const focaveis = [...raiz.querySelectorAll(FOCAVEIS)].filter((el) => el.offsetParent);
        const ponta = e.shiftKey ? focaveis[0] : focaveis.at(-1);
        const dentro = focaveis.includes(document.activeElement);
        if (focaveis.length && (document.activeElement === ponta || !dentro)) {
          e.preventDefault();
          (e.shiftKey ? focaveis.at(-1) : focaveis[0]).focus();
        }
      }
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [aberto]);

  if (!aberto) return null;

  return createPortal(
    <div ref={raizRef} className="mdl-raiz" role={papel} aria-modal="true" aria-label={titulo}>
      {/* O véu desfoca E captura o clique. Sem ele, clicar ao lado do cartão
          acertaria o que estivesse embaixo e a página podia navegar. */}
      <div
        className="mdl-veu"
        onClick={aoFecharPeloFundo && !ocupado ? aoFechar : undefined}
        aria-hidden="true"
      />

      <div className="mdl-cartao modal-cartao" tabIndex={-1} style={{ maxWidth: `${largura}px` }}>
        {aoFechar ? (
          <button
            type="button"
            className="mdl-x"
            onClick={aoFechar}
            disabled={ocupado}
            aria-label="Fechar"
          >
            <X size={16} weight="bold" />
          </button>
        ) : null}

        {titulo ? (
          <header className="mdl-topo">
            {adorno ? <div className="mdl-adorno">{adorno}</div> : null}
            <div className="mdl-titulos">
              <h3>{titulo}</h3>
              {subtitulo ? <p>{subtitulo}</p> : null}
            </div>
          </header>
        ) : null}

        <div className="mdl-corpo">{children}</div>

        {acoes ? <footer className="mdl-acoes">{acoes}</footer> : null}
      </div>
    </div>,
    document.body,
  );
}
