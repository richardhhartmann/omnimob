/* Para onde um item do menu do cabeçalho leva. `ancora` é o `id` do elemento na
   página; `widget`, a peça que o recebe (`ShowcaseWidget`); `contrato`, o filtro
   que o clique aplica na grade de imóveis. */
export const DESTINOS_DO_MENU = {
  imoveis: { rotulo: "Imóveis", ancora: "destaques" },
  comprar: { rotulo: "Comprar", ancora: "destaques", contrato: "VENDA" },
  alugar: { rotulo: "Alugar", ancora: "destaques", contrato: "LOCACAO" },
  busca: { rotulo: "Busca de imóveis", ancora: "busca", widget: "property-search" },
  diferenciais: { rotulo: "Destaques", ancora: "diferenciais" },
  equipe: { rotulo: "Equipe", ancora: "equipe", widget: "team" },
  regioes: { rotulo: "Regiões", ancora: "regioes", widget: "regions" },
  mapa: { rotulo: "Localização", ancora: "localizacao", widget: "map" },
  horarios: { rotulo: "Horários", ancora: "horarios", widget: "hours" },
  duvidas: { rotulo: "Dúvidas", ancora: "duvidas", widget: "faq" },
  financiamento: { rotulo: "Financiamento", ancora: "financiamento", widget: "finance" },
  depoimentos: { rotulo: "Depoimentos", ancora: "depoimentos", widget: "testimonial" },
  rodape: { rotulo: "Rodapé", ancora: "footer" },
};

/* O menu de quem nunca mexeu nele. */
export const MENU_PADRAO = [
  { rotulo: "Imóveis", destino: "imoveis" },
  { rotulo: "Destaques", destino: "imoveis" },
  { rotulo: "Sobre nós", destino: "rodape" },
];

export function ancoraDoWidget(tipo) {
  return Object.values(DESTINOS_DO_MENU).find((d) => d.widget === tipo)?.ancora;
}

/** O menu e o botão escolhidos no editor, para as páginas de imóvel e de região,
 *  que desenham o mesmo cabeçalho fora da árvore do Puck. */
export function cabecalhoDoEditor(config) {
  const { menu, botao, botaoEstilo } = config?.puck?.content?.find((p) => p?.type === "BlocoCabecalho")?.props || {};
  return { menu, botao, botaoEstilo };
}
