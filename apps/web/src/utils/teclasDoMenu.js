/* As letras do menu de ações de uma linha: com o menu aberto, apertar a letra
   desenhada ao lado da ação faz o mesmo que clicar nela. Só existem com o menu
   aberto, e excluir continua passando pela confirmação da tela.

   Editar é E, excluir é D, clonar é C, imprimir é I e cancelar é X em qualquer
   tela: essas letras são reservadas, senão significariam coisas diferentes em
   telas vizinhas. O resto tira a letra do rótulo — a inicial da primeira palavra
   que conta, depois a das seguintes, depois qualquer letra dele. Ação nova ganha
   tecla sozinha. */
const FIXAS = [
  ["e", /^(editar|alterar)$/],
  ["d", /^(excluir|remover|apagar)$/],
  ["c", /^clonar$/],
  ["i", /^imprimir$/],
  ["x", /^cancelar$/],
];
const RESERVADAS = new Set(FIXAS.map(([letra]) => letra));
const SEM_INICIAL = new Set("a o as os de do da dos das e em no na nos nas para por com sem ao aos um uma que".split(" "));

const palavras = (rotulo) => rotulo
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .split(/[^a-z]+/).filter((p) => p && !SEM_INICIAL.has(p));

/** `itens`: [{ key, rotulo }] na ordem do menu. Devolve Map de `key` para a letra. */
export function teclasDoMenu(itens) {
  const teclas = new Map(), usadas = new Set();
  const dar = (key, letra) => { teclas.set(key, letra); usadas.add(letra); };
  /* Os fixos primeiro: "Desativar" não pode tomar o D do "Excluir" por vir antes. */
  for (const { key } of itens) {
    const fixa = FIXAS.find(([, chaves]) => chaves.test(key))?.[0];
    if (fixa && !usadas.has(fixa)) dar(key, fixa);
  }
  for (const { key, rotulo } of itens) {
    if (teclas.has(key)) continue;
    const ps = palavras(rotulo);
    const livre = [...ps.map((p) => p[0]), ...ps.join(""), ..."abcdefghijklmnopqrstuvwxyz"].find((l) => !usadas.has(l) && !RESERVADAS.has(l));
    if (livre) dar(key, livre);
  }
  return teclas;
}
