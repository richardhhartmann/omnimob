/* Ordena uma lista pelo valor que `de(item)` devolve. Texto compara como gente
   (sem acento, sem maiúscula, "item 10" depois de "item 9"), e quem não tem valor
   fica no fim nos dois sentidos. */
const comparar = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true }).compare;
const vazio = (v) => v === null || v === undefined || v === "";

export function ordenar(lista, de, desc = false) {
  return [...lista].sort((a, b) => {
    const x = de(a), y = de(b);
    if (vazio(x) || vazio(y)) return vazio(x) - vazio(y);
    const r = typeof x === "string" ? comparar(x, y) : x - y;
    return desc ? -r : r;
  });
}
