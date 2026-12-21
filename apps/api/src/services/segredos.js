import "dotenv/config";

/* O segredo que assina os tokens, num lugar só.

   O valor de desenvolvimento está escrito aqui, num repositório PÚBLICO: quem o
   conhece fabrica uma sessão de qualquer pessoa. Em produção a API se recusa a
   subir sem um segredo próprio — o deploy falha à vista, e a versão anterior
   segue no ar, em vez de tudo funcionar com a porta aberta. */
const DE_DESENVOLVIMENTO = "omnimob-dev-secret";

export function lerSegredo(env = process.env) {
  const valor = env.JWT_SECRET || DE_DESENVOLVIMENTO;
  const emProducao = env.NODE_ENV === "production" || Boolean(env.RENDER);
  if (emProducao && valor === DE_DESENVOLVIMENTO) {
    throw new Error("JWT_SECRET não definido em produção: sem ele qualquer pessoa assina uma sessão válida. Defina um segredo longo e aleatório.");
  }
  return valor;
}

export const JWT_SECRET = lerSegredo();
