/* Qual recepção esta conta ainda não teve: "teste", "assinante" ou nenhuma (`null`). `situacao` é a resposta de `/me/trial`.

   A marca do banco (`boasVindasVistas`) só é gravada quando a pessoa chega ao fim do assistente. Quem salvou a ficha e
   fechou a aba no passo seguinte reencontrava, no celular, o cadastro que já tinha preenchido. O endereço não é pedido
   em nenhum lugar antes da ficha: se ele existe, a ficha foi salva, e o resto do assistente (catálogos, modelo,
   domínio, importação) tem tela própria no painel.

   Assinar é outro momento: a recepção de assinante aparece uma vez, com a ficha preenchida ou não. */
export function recepcaoPendente(situacao) {
  const qual = situacao?.assinaturaAtiva ? "assinante" : situacao?.emTrial ? "teste" : null;
  if (!qual || situacao.boasVindasVistas?.includes(qual)) return null;
  return qual === "teste" && fichaPreenchida(situacao) ? null : qual;
}

/** Só o endereço: é obrigatório na ficha, e a cidade não. Exigir as duas pedia tudo de novo a quem a deixou em branco. */
export const fichaPreenchida = (situacao) => Boolean(situacao?.endereco?.linha);
