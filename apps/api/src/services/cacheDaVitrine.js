/* A resposta pública da vitrine, guardada por instantes na memória.

   É a página mais lida do produto e a que muda menos: cada visita refazia as
   mesmas consultas, e em produção cada ida ao banco custa perto de um segundo.

   Quem limpa é a trilha de auditoria (`extensaoDeAuditoria`), por onde passa
   toda escrita feita por uma pessoa: publicar, editar imóvel, trocar a equipe.
   Assim nenhuma rota precisa lembrar. O que escreve fora de uma requisição (o
   agendador de importação) espera o prazo curto abaixo.

   Este módulo não importa nada de propósito: `db.js` depende da auditoria, que
   depende dele. shortcut: memória do processo, trocar por Redis quando houver
   mais de uma instância da API. */
const FRESCA_MS = 60_000;
/* Depois de vencida ela ainda é servida, enquanto a nova é montada por trás:
   ninguém espera, e o visitante seguinte já vê a atualizada. */
const TOLERADA_MS = 5 * 60_000;
const TETO = 500;

const guardadas = new Map(); // chave → { tenantId, em, valor }
const montando = new Map();
let geracao = 0;

export async function vitrineEmCache(chave, montar) {
  const g = guardadas.get(chave);
  const idade = g ? Date.now() - g.em : Infinity;
  if (idade < FRESCA_MS) return g.valor;
  const nova = renovar(chave, montar);
  if (idade < TOLERADA_MS) {
    nova.catch((e) => console.warn(`[vitrine] não renovei ${chave}: ${e.message}`));
    return g.valor;
  }
  return nova;
}

/* Uma montagem por vez: vinte visitas simultâneas na vitrine fria são UMA ida
   ao banco, e não vinte. */
function renovar(chave, montar) {
  const emCurso = montando.get(chave);
  if (emCurso?.geracao === geracao) return emCurso.promessa;
  const minha = geracao;
  const promessa = (async () => {
    const { tenantId, valor } = await montar();
    /* Alguém gravou enquanto esta lia: o que veio pode ser o de antes. Serve
       para quem pediu, mas não fica guardado. */
    if (tenantId && minha === geracao) {
      if (guardadas.size >= TETO) guardadas.delete(guardadas.keys().next().value);
      guardadas.set(chave, { tenantId, em: Date.now(), valor });
    }
    return valor;
  })().finally(() => { if (montando.get(chave)?.promessa === promessa) montando.delete(chave); });
  montando.set(chave, { geracao: minha, promessa });
  return promessa;
}

export function esquecerVitrine(tenantId) {
  geracao += 1;
  for (const [chave, g] of guardadas) if (!tenantId || g.tenantId === tenantId) guardadas.delete(chave);
}

/** Depois de uma escrita. A segunda limpeza cobre a escrita feita dentro de uma
 *  transação, que só aparece para os outros quando ela termina. */
export function vitrineMudou(tenantId) {
  esquecerVitrine(tenantId);
  setTimeout(() => esquecerVitrine(tenantId), 2000).unref();
}
