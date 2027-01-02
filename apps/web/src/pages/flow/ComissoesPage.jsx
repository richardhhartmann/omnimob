import { useEffect, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { CaretLeft, CaretRight, Coins } from "@phosphor-icons/react";
import { api } from "../../api";
import { PageHeader, StatCard, StatGrid, EmptyState, Avatar } from "../../components/adminUi";
import { TabelaDaLista } from "../../components/Lista.jsx";
import { SelectCustom } from "../../components/SelectCustom.jsx";
import { donoDoNegocio, opcoesDeResponsavel, reais, dataCurta } from "../../utils/flow";
import { SkeletonPaineis, SkeletonStats, SkeletonTabela } from "../../components/Skeleton";

/* ────────────────────────────────────────────────────────────────────────────
   COMISSÕES — quanto ficou com a casa e quanto com cada um.

   ── O NÚMERO DESTA TELA É O QUE FOI CONGELADO ──

   Nada aqui é recalculado: os valores saem das colunas `comissao*` do negócio,
   gravadas no instante em que ele foi para Ganho. A imobiliária muda a política
   de 6% para 5% e o mês passado continua exatamente como estava.

   É a diferença entre um relatório e uma projeção — e num relatório de comissão
   ela é a diferença entre a conta do corretor bater com o contracheque dele ou
   não. Ver `services/flow/comissoes.js`.

   ── A SOMA DO RODAPÉ SAI DAS LINHAS ──

   Os totais vêm do mesmo conjunto de negócios que a tabela lista, e não de um
   `groupBy` separado. Duas consultas com o filtro escrito duas vezes é como o
   rodapé deixa de bater com o corpo da tabela.
   ──────────────────────────────────────────────────────────────────────────── */

const MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

export function ComissoesPage({ session }) {
  const tenantSlug = session?.tenant?.slug;
  const navigate = useNavigate();
  const showToast = useOutletContext()?.showToast;

  const hoje = new Date();
  const [ano, setAno] = useState(hoje.getFullYear());
  const [mes, setMes] = useState(hoje.getMonth() + 1);
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [dono, setDono] = useState("");

  useEffect(() => {
    if (!tenantSlug) return undefined;
    let vivo = true;
    setCarregando(true);
    api.comissoesFlow(tenantSlug, { ano, mes })
      .then((r) => { if (vivo) setDados(r); })
      .catch((e) => { if (vivo) showToast?.(e.message || "Não consegui carregar.", "error"); })
      .finally(() => { if (vivo) setCarregando(false); });
    return () => { vivo = false; };
  }, [tenantSlug, ano, mes]);

  const negocios = dados?.negocios || [];
  /* Quem não fechou nada no mês novo não está na lista: volta à equipe toda. */
  const donoNoMes = negocios.some((n) => donoDoNegocio(n) === dono) ? dono : "";

  function andar(passo) {
    let m = mes + passo;
    let a = ano;
    if (m < 1) { m = 12; a -= 1; }
    if (m > 12) { m = 1; a += 1; }
    setMes(m); setAno(a);
  }

  /* Não dá para navegar para o futuro: um mês que ainda não aconteceu só pode
     mostrar zero, e um zero legítimo é indistinguível de um mês ruim. */
  const noFuturo = ano > hoje.getFullYear() || (ano === hoje.getFullYear() && mes >= hoje.getMonth() + 1);

  return (
    <div data-tour="flow-comissoes">
      <PageHeader
        title="Comissões"
        subtitle="Os valores foram congelados quando cada negócio fechou — mudar a política agora não reescreve o passado."
      />

      <div className="flow-mes">
        <button type="button" onClick={() => andar(-1)} aria-label="Mês anterior"><CaretLeft size={15} weight="bold" /></button>
        <strong>{MESES[mes - 1]} de {ano}</strong>
        <button type="button" onClick={() => andar(1)} disabled={noFuturo} aria-label="Próximo mês">
          <CaretRight size={15} weight="bold" />
        </button>
      </div>

      {carregando ? (
        <>
          <SkeletonStats />
          <div style={{ display: "grid", gap: 18 }}>
            <SkeletonPaineis count={1} linhas={3} />
            <SkeletonTabela linhas={4} />
          </div>
        </>
      ) : !dados || dados.negocios.length === 0 ? (
        <EmptyState mensagem={`Nenhum negócio fechado em ${MESES[mes - 1]} de ${ano}.`} />
      ) : (
        <>
          <StatGrid>
            <StatCard label="Vendido no mês" value={reais(dados.totais.vendido, { curto: true })} accent="#14b8a6" icon={<Coins size={19} weight="fill" />} />
            <StatCard label="Comissão total" value={reais(dados.totais.comissao, { curto: true })} accent="#d4af37" icon={<Coins size={19} weight="fill" />} />
            <StatCard label="Ficou com a casa" value={reais(dados.totais.imobiliaria, { curto: true })} accent="var(--accent)" icon={<Coins size={19} weight="fill" />} />
            <StatCard label="Foi para a equipe" value={reais(dados.totais.corretores, { curto: true })} accent="#10b981" icon={<Coins size={19} weight="fill" />} />
          </StatGrid>

          {/* Por corretor primeiro: é a pergunta que se faz nesta tela. A lista
              de negócios embaixo é a comprovação, e ninguém a lê antes de ver o
              total de cada um. */}
          <div className="glass-panel flow-bloco" style={{ marginBottom: 18 }}>
            <h3>Por corretor</h3>
            <ul className="flow-corretores">
              {dados.porCorretor.map((c) => (
                <li key={c.id || "sem"}>
                  <Avatar name={c.nome} size={32} />
                  <span className="flow-corretores__nome">
                    <strong>{c.nome}</strong>
                    <span>{c.negocios === 1 ? "1 negócio" : `${c.negocios} negócios`} · {reais(c.valor, { curto: true })} vendidos</span>
                  </span>
                  <strong className="flow-corretores__valor">{reais(c.comissao)}</strong>
                </li>
              ))}
            </ul>
          </div>

          <div className="lst-barra">
            <strong>Negócios fechados</strong>
            <div className="lst-barra__fim">
              <SelectCustom size="sm" style={{ width: 200 }} value={donoNoMes} options={opcoesDeResponsavel(negocios)} onChange={setDono} ariaLabel="Corretor" />
            </div>
          </div>
          <TabelaDaLista
            colunas={[
              { key: "negocio", titulo: "Negócio", valor: (n) => n.codigo, celula: (n) => <span><strong>#{n.codigo}</strong><small>{n.property?.title || n.titulo}</small></span> },
              { key: "fechado", titulo: "Fechado", valor: (n) => new Date(n.fechadoEm).getTime(), celula: (n) => dataCurta(n.fechadoEm) },
              { key: "corretor", titulo: "Corretor", valor: (n) => n.responsavel?.nome, celula: (n) => n.responsavel?.nome || "—" },
              { key: "valor", titulo: "Valor", n: true, valor: (n) => Number(n.valorFechado), celula: (n) => reais(n.valorFechado) },
              { key: "comissao", titulo: "Comissão", n: true, valor: (n) => Number(n.comissaoTotal), celula: (n) => <span>{reais(n.comissaoTotal)}<small>{n.comissaoPercentual}%</small></span> },
              { key: "casa", titulo: "Casa", n: true, valor: (n) => Number(n.comissaoImobiliaria), celula: (n) => reais(n.comissaoImobiliaria) },
              { key: "parte", titulo: "Parte do corretor", n: true, valor: (n) => Number(n.comissaoCorretor), celula: (n) => reais(n.comissaoCorretor) },
            ]}
            linhas={donoNoMes ? negocios.filter((n) => donoDoNegocio(n) === donoNoMes) : negocios}
            aoAbrir={(n) => navigate(`/flow/negocios/${n.id}`)}
            porPagina={50}
            nome={["negócio", "negócios"]}
            volta={`${ano}-${mes}-${donoNoMes}`}
          />
        </>
      )}
    </div>
  );
}
