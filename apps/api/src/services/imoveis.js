import prismaPkg from "@prisma/client";

const { PropertyStatus } = prismaPkg;

/* Os filtros do portfólio moram AQUI, e não na tela: filtrar no navegador só
   alcança a página carregada, e a busca dizia "nenhum imóvel" para um imóvel
   que existia na página seguinte. */
export function filtroDaLista({ status, busca, tipo, cidade, precoMin, precoMax, quartos, contrato }, tenantId) {
  const numero = (v) => (v !== undefined && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
  const min = numero(precoMin);
  const max = numero(precoMax);
  const termo = typeof busca === "string" ? busca.trim() : "";
  const contem = { contains: termo, mode: "insensitive" };
  return {
    tenantId,
    ...(Object.values(PropertyStatus).includes(status) ? { status } : {}),
    ...(tipo ? { propertyType: String(tipo) } : {}),
    ...(numero(contrato) ? { contratoId: Math.trunc(numero(contrato)) } : {}),
    ...(cidade ? { city: String(cidade) } : {}),
    ...(min !== null || max !== null
      ? { price: { ...(min !== null ? { gte: min } : {}), ...(max !== null ? { lte: max } : {}) } }
      : {}),
    ...(numero(quartos) ? { bedrooms: { gte: Math.trunc(numero(quartos)) } } : {}),
    ...(termo
      ? { OR: ["title", "description", "address", "neighborhood", "city"].map((campo) => ({ [campo]: contem })) }
      : {}),
  };
}
