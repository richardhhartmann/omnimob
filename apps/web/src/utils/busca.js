/* ────────────────────────────────────────────────────────────────────────────
   A BUSCA DO PAINEL (Ctrl+K) — a parte que não desenha nada.

   Três fontes na mesma lista:

   1. TELAS, achatadas da MESMA lista que desenha a barra lateral
      (`gruposDoModulo`), subitens inclusive. Aquela lista já passou pelos
      filtros de cargo, plano e módulo; uma segunda aqui ofereceria à
      recepcionista o caminho para uma tela que o cargo dela não abre.
      `test/buscaDeAtalhos.test.jsx` tranca isso.
   2. AÇÕES ("Novo cliente"), penduradas numa tela: a ação só existe se a tela
      dela existe para a pessoa.
   3. REGISTROS, do servidor (`GET /api/busca`), que cobra as permissões dele.
   ──────────────────────────────────────────────────────────────────────────── */

/** A ordem das abas e dos grupos em "Todos". */
export const TIPOS = [
  { id: "telas", rotulo: "Telas" }, { id: "imoveis", rotulo: "Imóveis" }, { id: "clientes", rotulo: "Clientes" },
  { id: "leads", rotulo: "Leads" }, { id: "negocios", rotulo: "Negócios" }, { id: "contratos", rotulo: "Contratos" },
  { id: "agenda", rotulo: "Agenda" }, { id: "financeiro", rotulo: "Financeiro" }, { id: "usuarios", rotulo: "Usuários" },
  { id: "cargos", rotulo: "Cargos" }, { id: "chamados", rotulo: "Chamados" }, { id: "acoes", rotulo: "Ações" },
];

/** Sem acento e em minúsculas: "Relatórios" casa com "relatorios". */
export function chao(texto) {
  return String(texto || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
}

/** Achata os grupos da barra numa lista de destinos, pais e filhos juntos. */
export function destinosDe(grupos) {
  const saida = [];
  for (const grupo of grupos || []) {
    for (const item of grupo.itens || []) {
      if (!item) continue;
      saida.push({
        chave: item.key,
        rotulo: item.label,
        Icone: item.Icon,
        onde: grupo.label || null,
        bloqueado: item.bloqueado || null,
        ir: item.onClick,
        href: item.href,
        externo: item.external,
      });
      for (const sub of item.subitens || []) {
        /* O pai vira o "onde": é ele que explica por que "Aparência" é uma tela. */
        saida.push({ chave: sub.key, rotulo: sub.label, Icone: sub.Icon, onde: item.label, ir: sub.onClick });
      }
    }
  }
  return saida;
}

/** As telas do módulo aberto e, depois, as dos outros que a pessoa alcança.
 *  A tela que mora nos dois (Configurações) aparece uma vez só. */
export function telasDaBusca(grupos, outros = []) {
  const vistas = new Set();
  return [...destinosDe(grupos), ...outros.flatMap((o) => destinosDe(o.grupos).map((d) => ({ ...d, onde: [o.nome, d.onde].filter(Boolean).join(" · ") })))]
    .filter((d) => !vistas.has(d.chave) && vistas.add(d.chave))
    .map(({ chave, rotulo, onde, ...d }) => ({ ...d, id: `tela:${chave}`, chave, tipo: "telas", titulo: rotulo, descricao: onde || "Painel" }));
}

const ACOES = [
  { da: "clientes", titulo: "Novo cliente", href: "/clientes/novo" },
  { da: "imovel-tipos", titulo: "Nova categoria de imóvel", href: "/tipos-imovel/novo" },
  { da: "agenda", titulo: "Novo compromisso", href: "/agenda", state: { novo: {} } },
  { da: "financeiro", titulo: "Nova conta a pagar ou receber", href: "/financeiro", state: { novo: true } },
  { da: "flow-negocios", titulo: "Novo negócio", href: "/flow/negocios/novo" },
  { da: "usuarios", titulo: "Novo usuário", href: "/usuarios/novo" },
  { da: "cargos", titulo: "Novo cargo", href: "/cargos/novo" },
];

/** As ações que a pessoa alcança: as das telas que ela tem. */
export function acoesDaBusca(telas) {
  return ACOES.flatMap(({ da, ...a }) => {
    const tela = telas.find((t) => t.chave === da);
    return tela ? [{ ...a, id: `acao:${a.titulo}`, tipo: "acoes", descricao: tela.titulo }] : [];
  });
}

/**
 * Os itens que casam com o termo, do mais parecido para o menos. Cada palavra
 * precisa aparecer no nome ou no "onde fica", em qualquer ordem: "ver pag" acha
 * "Cobrança e pagamentos". Nome igual > começa com > uma palavra começa com >
 * aparece no nome > só no "onde fica".
 */
export function filtrar(itens, termo) {
  const t = chao(termo);
  const palavras = t.split(/\s+/).filter(Boolean);
  if (!palavras.length) return [];
  const nota = (nome) =>
    nome === t ? 4 : nome.startsWith(t) ? 3 : nome.split(/[\s/·-]+/).some((w) => w.startsWith(palavras[0])) ? 2 : nome.includes(palavras[0]) ? 1 : 0;
  return itens
    .map((item) => ({ item, nome: chao(item.titulo), onde: chao(item.descricao) }))
    .filter(({ nome, onde }) => palavras.every((w) => nome.includes(w) || onde.includes(w)))
    .sort((a, b) => nota(b.nome) - nota(a.nome) || a.nome.length - b.nome.length)
    .map(({ item }) => item);
}

/** Os grupos na ordem das abas, só os que têm algo. */
export function agrupar(resultados) {
  return TIPOS.map((t) => ({ ...t, itens: resultados.filter((r) => r.tipo === t.id) })).filter((g) => g.itens.length);
}

const COMECO_DE_PERGUNTA = /^(quant[oa]s?|quais|qual|como|onde|quando|quem|por ?que|o que|me (diga|mostre)|tem) /;
/** Texto que é pergunta: a IA vem primeiro, e o Enter vai para ela. "Casa no
 *  centro com piscina" é busca. */
export function pareceUmaPergunta(termo) {
  return String(termo).trim().endsWith("?") || COMECO_DE_PERGUNTA.test(chao(termo));
}
