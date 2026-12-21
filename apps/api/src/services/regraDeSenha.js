/* A senha NOVA. Não vale para o login: quem tem uma senha antiga mais curta
   continua entrando com ela. */
export const SENHA_MINIMA = 8;
const OBVIAS = new Set([
  "12345678", "123456789", "1234567890", "87654321", "11111111", "00000000",
  "password", "password1", "senha123", "senha1234", "qwerty123", "abcd1234", "omnimob1", "omnimob123",
]);

/** O motivo da recusa, pronto para a tela, ou `null` quando serve. */
export function problemaDaSenha(senha) {
  const texto = String(senha ?? "");
  if (texto.length < SENHA_MINIMA) return `A nova senha deve ter ao menos ${SENHA_MINIMA} caracteres.`;
  if (texto.length > 200) return "A nova senha é longa demais.";
  if (OBVIAS.has(texto.toLowerCase())) return "Essa senha é das primeiras que alguém tentaria. Escolha outra.";
  return null;
}
