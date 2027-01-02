import { useEffect, useMemo, useState } from "react";
import { CaretDown, CaretUp, CaretUpDown } from "@phosphor-icons/react";
import { MenuDeCanto } from "./MenuDeCanto.jsx";
import { Paginacao } from "./Paginacao.jsx";
import { ordenar } from "../utils/ordenar.js";

/* A tabela das listas de cadastro (clientes, usuários, cargos, negócios…).

   `colunas`: [{ key, titulo, celula(l), valor?(l), n? }]. Coluna com `valor`
   ganha cabeçalho que ordena; `n` alinha à direita. No celular a linha vira
   cartão e o título da coluna aparece ao lado de cada valor.
   `aoAbrir(l)`: o clique na linha. `acoes(l)`: os itens do "⋮", que também abre
   com o botão direito (ver `MenuDeCanto`). `detalhe(l)`: o que se desdobra sob a
   linha.
   Com `porPagina`, a tabela recebe a lista INTEIRA e pagina sozinha. Lista
   paginada no servidor não passa `valor` nem `porPagina`: ordenar só a página à
   vista daria a resposta errada.
   `agrupar(l)` devolve o nome do grupo da linha: cada um ganha um cabeçalho, com
   o "⋮" de `acoesDoGrupo(nome)`; quem não tem grupo vai para o fim. */
export function TabelaDaLista({ agrupar, acoesDoGrupo, semGrupo = "Sem grupo", colunas, linhas, chave = (l) => l.id, aoAbrir, acoes, nomeDaLinha = () => "", detalhe, inativa, porPagina, nome, volta }) {
  const [ordem, setOrdem] = useState({ key: null, desc: false });
  const [pagina, setPagina] = useState(1);
  /* `volta`: o que, ao mudar (busca, filtro), devolve à primeira página. */
  useEffect(() => { setPagina(1); }, [volta, ordem]);

  const coluna = colunas.find((c) => c.key === ordem.key);
  const ordenadas = useMemo(() => {
    const lista = coluna ? ordenar(linhas, coluna.valor, ordem.desc) : linhas;
    return agrupar ? ordenar(lista, agrupar) : lista; // a ordenação é estável: a de cima vale dentro do grupo
  }, [linhas, coluna, ordem.desc, agrupar]);
  const atual = porPagina ? Math.min(pagina, Math.max(1, Math.ceil(linhas.length / porPagina))) : 1;
  const naTela = porPagina ? ordenadas.slice((atual - 1) * porPagina, atual * porPagina) : ordenadas;

  /* Crescente, decrescente, e de volta à ordem em que a lista veio. */
  const trocar = (key) => setOrdem((o) => (o.key !== key ? { key, desc: false } : o.desc ? { key: null, desc: false } : { key, desc: true }));
  const abrir = (e, l) => {
    if (e.target.closest("a, button, input, label, [data-detalhe]") || String(window.getSelection())) return;
    aoAbrir(l);
  };

  return (
    <>
      <div className="glass-panel tabela-painel lst-tabela">
        <table>
          <thead>
            <tr>
              {colunas.map((c) => {
                const ativa = ordem.key === c.key;
                const Seta = !ativa ? CaretUpDown : ordem.desc ? CaretDown : CaretUp;
                return (
                  <th key={c.key} className={c.n ? "n" : undefined} aria-sort={ativa ? (ordem.desc ? "descending" : "ascending") : undefined}>
                    {c.valor ? (
                      <button type="button" className={`lst-ordena${ativa ? " is-ativa" : ""}`} onClick={() => trocar(c.key)}>
                        {c.titulo}<Seta size={12} weight="bold" aria-hidden="true" />
                      </button>
                    ) : c.titulo}
                  </th>
                );
              })}
              {acoes ? <th className="lst-acoes"><span className="sr-only">Ações</span></th> : null}
            </tr>
          </thead>
          <tbody>
            {naTela.map((l, i) => {
              const aberto = detalhe?.(l);
              const grupo = agrupar?.(l) || "";
              return [
                agrupar && (i === 0 || grupo !== (agrupar(naTela[i - 1]) || "")) ? (
                  <tr key={`grupo-${grupo}`} className="lst-grupo">
                    <th scope="rowgroup" colSpan={colunas.length}>{grupo || semGrupo} <small>{linhas.filter((x) => (agrupar(x) || "") === grupo).length}</small></th>
                    {acoes ? <td className="lst-acoes">{grupo && acoesDoGrupo ? <MenuDeCanto naLinha itens={acoesDoGrupo(grupo)} rotulo={`Ações do grupo ${grupo}`} /> : null}</td> : null}
                  </tr>
                ) : null,
                <tr key={chave(l)} className={`${aoAbrir ? "is-abrivel" : ""}${inativa?.(l) ? " is-inativa" : ""}`} onClick={aoAbrir ? (e) => abrir(e, l) : undefined}>
                  {colunas.map((c) => <td key={c.key} className={c.n ? "n" : undefined} data-rotulo={c.titulo}>{c.celula(l)}</td>)}
                  {acoes ? <td className="lst-acoes"><MenuDeCanto naLinha itens={acoes(l)} rotulo={`Ações de ${nomeDaLinha(l)}`} /></td> : null}
                </tr>,
                aberto ? <tr key={`${chave(l)}-detalhe`} className="lst-detalhe"><td data-detalhe colSpan={colunas.length + (acoes ? 1 : 0)}>{aberto}</td></tr> : null,
              ];
            })}
          </tbody>
        </table>
      </div>
      {porPagina ? <Paginacao pagina={atual} porPagina={porPagina} total={linhas.length} aoMudar={setPagina} nome={nome} /> : null}
    </>
  );
}
