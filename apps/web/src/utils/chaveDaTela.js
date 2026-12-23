/* A CHAVE COM QUE O PAINEL RECRIA A TELA A CADA ENDEREÇO (ver `AdminLayout`).

   Nestas quatro, a lista e o cadastro são a MESMA página: quem clica em editar
   preenche o formulário e muda de endereço em seguida. Recriar a tela ali jogava
   fora o que tinha acabado de ser preenchido, e o cadastro reaparecia vazio, com
   cara de "novo", até a lista voltar do servidor. */
const LISTA_E_CADASTRO = /^\/(usuarios|cargos|clientes|tipos-imovel)(?=\/|$)/;

export function chaveDaTela(pathname) {
  return LISTA_E_CADASTRO.exec(pathname)?.[0] || pathname;
}
