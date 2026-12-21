/* Quatro telas, as que se abre de pé no celular; o resto está no Menu. Quem
   escolheu uma seção na barra lateral vê aqui as telas dessa seção. */
const NA_FRENTE = ["dashboard", "imoveis-lista", "leads", "agenda", "flow-inicio", "flow-funil", "flow-negocios", "flow-captacao"];

export function itensDaBarraInferior(grupos) {
  const peso = ({ key }) => (NA_FRENTE.includes(key) ? NA_FRENTE.indexOf(key) : NA_FRENTE.length);
  return grupos.flatMap((g) => g.itens).filter((i) => i.onClick && !i.bloqueado).sort((a, b) => peso(a) - peso(b)).slice(0, 4);
}
