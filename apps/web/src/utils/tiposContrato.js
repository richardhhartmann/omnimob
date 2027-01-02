// Tipos de contrato do imóvel — a natureza do negócio.
//
// Os quatro de fábrica, e a base de todo tipo que a imobiliária cria. Para mostrar
// o contrato de um imóvel, use `contratoDoImovel`. As chaves espelham o enum
// `TipoContrato` do Prisma (apps/api/prisma/schema.prisma).
//
// Não confundir com `aceitaPermuta`, que é outra coisa: um imóvel de VENDA pode
// aceitar permuta como parte do pagamento sem que o negócio seja uma PERMUTA.

export const TIPOS_CONTRATO = [
  {
    key: "VENDA",
    label: "Venda",
    descricao: "Transferência de propriedade",
    cor: "#10b981",
  },
  {
    key: "LOCACAO",
    label: "Locação",
    descricao: "Aluguel do imóvel",
    cor: "#6366f1",
  },
  {
    key: "PERMUTA",
    label: "Permuta",
    descricao: "Troca de bens",
    cor: "#d4af37",
  },
  {
    key: "BUILT_TO_SUIT",
    label: "Built to Suit",
    descricao: "Construção sob medida para locação comercial",
    cor: "#f472b6",
  },
];

const POR_CHAVE = Object.fromEntries(TIPOS_CONTRATO.map((t) => [t.key, t]));

export function tipoContratoInfo(key) {
  return POR_CHAVE[key] || null;
}

export function tipoContratoLabel(key, fallback = "—") {
  return POR_CHAVE[key]?.label ?? fallback;
}

/* O tipo de contrato COMO A IMOBILIÁRIA O CHAMA. Ela cria e renomeia os seus
   (`components/CatalogosDoImovel.jsx`); a chave acima é a base, a que os portais
   e os filtros entendem. Sem o do catálogo, vale o de fábrica. */
export function contratoDoImovel(imovel) {
  const base = tipoContratoInfo(imovel?.tipoContrato);
  if (!imovel?.contrato) return base;
  const { nome, descricao, cor } = imovel.contrato;
  return { ...base, label: nome, descricao: descricao || "", cor: cor || base?.cor || "#94a3b8" };
}
