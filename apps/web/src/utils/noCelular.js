/* A mesma largura do `@media` de painelNoCelular.css. Lida no render: girar o
   aparelho só muda o que depende dela no próximo. */
export const noCelular = () => window.matchMedia("(max-width: 640px)").matches;

/* Sem mouse não há hover nem arrasto confiável: o que depende dos dois precisa de outro caminho.
   Vale também para o tablet e para o celular deitado. */
export const semMouse = () => window.matchMedia("(max-width: 640px), (hover: none)").matches;

/* O tour aponta para a barra lateral, que abaixo disto não existe (`LARGURA_MINIMA` dos tours). */
export const cabeOTour = () => window.matchMedia("(min-width: 900px)").matches;
