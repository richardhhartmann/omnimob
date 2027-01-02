/* Os campos de área do imóvel. Os quatro de fábrica são coluna no banco e vão
   para os portais; os que a imobiliária cria ficam em `areasExtras`, pela chave. */
export const AREAS_DE_FABRICA = [
  { chave: "areaTerreno", nome: "Área do terreno" },
  { chave: "areaConstruida", nome: "Área construída" },
  { chave: "areaPrivativa", nome: "Área privativa" },
  { chave: "areaTotal", nome: "Área total" },
];

/** As metragens preenchidas do imóvel, com o nome que a imobiliária deu a cada uma.
 *  `campos` vazio é conta que nunca abriu o catálogo: valem os de fábrica. */
export function metragensPreenchidas(imovel, campos) {
  return (campos?.length ? campos : AREAS_DE_FABRICA)
    .map(({ chave, nome }) => ({ chave, nome, valor: Number(imovel[chave] ?? imovel.areasExtras?.[chave]) }))
    .filter((m) => m.valor > 0);
}
