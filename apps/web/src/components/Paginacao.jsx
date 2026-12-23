import { CaretDoubleLeft, CaretDoubleRight, CaretLeft, CaretRight } from "@phosphor-icons/react";

/* O rodapé das listas do painel: o total sempre à vista e, quando não cabe tudo
   numa página, "1–24 de 154" com as setas. O mesmo em toda lista. */
export function Paginacao({ pagina, porPagina, total, aoMudar, nome = ["registro", "registros"], disabled = false }) {
  if (!total) return null;
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  const n = (v) => v.toLocaleString("pt-BR");
  const seta = (Icone, rotulo, destino, para) => (
    <button type="button" title={rotulo} aria-label={rotulo} disabled={disabled || para} onClick={() => aoMudar(destino)}><Icone size={15} weight="bold" /></button>
  );
  return (
    <nav className="lst-rodape" aria-label="Paginação">
      <span>{n(total)} {total === 1 ? nome[0] : nome[1]}</span>
      {paginas > 1 ? (
        <div className="lst-rodape__paginas">
          <span aria-live="polite">{n((pagina - 1) * porPagina + 1)}–{n(Math.min(total, pagina * porPagina))} de {n(total)}</span>
          {seta(CaretDoubleLeft, "Primeira página", 1, pagina <= 1)}
          {seta(CaretLeft, "Página anterior", pagina - 1, pagina <= 1)}
          {seta(CaretRight, "Próxima página", pagina + 1, pagina >= paginas)}
          {seta(CaretDoubleRight, "Última página", paginas, pagina >= paginas)}
        </div>
      ) : null}
    </nav>
  );
}
