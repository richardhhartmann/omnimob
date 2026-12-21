/* A tela muda no clique; o servidor confirma depois (~1 s em produção).

   Se ele recusar, só ESTA mudança é desfeita: as outras que estiverem no ar
   ficam como estão. `mudanca` nula tira a linha da lista. Devolve a resposta do
   servidor e relança o erro, para a tela dizer o que houve. */
export async function naHora(setLista, id, mudanca, enviar) {
  let antes;
  let posicao = -1;
  setLista((lista) => {
    posicao = lista.findIndex((x) => x.id === id);
    antes = lista[posicao];
    if (!antes) return lista;
    return mudanca ? lista.map((x) => (x.id === id ? { ...x, ...mudanca } : x)) : lista.filter((x) => x.id !== id);
  });
  try {
    return await enviar();
  } catch (erro) {
    if (antes) {
      setLista((lista) => {
        if (mudanca) {
          const voltar = Object.fromEntries(Object.keys(mudanca).map((k) => [k, antes[k]]));
          return lista.map((x) => (x.id === id ? { ...x, ...voltar } : x));
        }
        return lista.some((x) => x.id === id) ? lista : [...lista.slice(0, posicao), antes, ...lista.slice(posicao)];
      });
    }
    throw erro;
  }
}
