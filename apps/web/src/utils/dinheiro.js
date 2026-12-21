/** "R$ 1.234,56" → 1234.56. Vazio → `null`; o que não é valor → `NaN`.
 *  "1234.56", com ponto de centavo, também serve: é como o teclado numérico digita. */
export function lerValor(texto) {
  const t = String(texto ?? "").replace(/R\$|\s/g, "");
  if (!t) return null;
  if (/^\d+\.\d{1,2}$/.test(t)) return Number(t);
  return /^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(t) ? Number(t.replace(/\./g, "").replace(",", ".")) : NaN;
}

export const reais = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
