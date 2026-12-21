/* A paginação das listas do painel — a mesma em imóveis, leads e clientes.
   Some quando tudo cabe numa página. */
export function Paginacao({ pagina, porPagina, total, aoMudar, nome = "registros", disabled = false }) {
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  if (paginas <= 1) return null;
  return (
    <nav className="aud-paginacao" aria-label="Paginação" style={{ marginTop: "20px" }}>
      <button type="button" disabled={disabled || pagina <= 1} onClick={() => aoMudar(pagina - 1)}>Anterior</button>
      <span>Página {pagina} de {paginas} · {total.toLocaleString("pt-BR")} {nome}</span>
      <button type="button" disabled={disabled || pagina >= paginas} onClick={() => aoMudar(pagina + 1)}>Próxima</button>
    </nav>
  );
}
