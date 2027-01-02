import { useEffect, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { ArrowCounterClockwise, ArrowDownLeft, ArrowUpRight, CheckCircle, PencilSimple, Tag, Trash, Warning } from "@phosphor-icons/react";
import { api } from "../api";
import { podeExcluir } from "../session";
import { AcoesDoRelatorio } from "../components/AcoesDoRelatorio.jsx";
import { BtnNovo } from "../components/ActionIcons";
import { TabelaDaLista } from "../components/Lista.jsx";
import { EmptyState, FilterTabs, FiltrosDaLista, SearchInput, StatCard, StatGrid } from "../components/adminUi";
import { useConfirm, usePergunta } from "../components/ConfirmModal";
import { MenuDeCanto } from "../components/MenuDeCanto.jsx";
import { Modal } from "../components/Modal.jsx";
import { Paginacao } from "../components/Paginacao.jsx";
import { SelectCustom } from "../components/SelectCustom.jsx";
import { useTituloDaTela } from "../utils/contextoDeCabecalho.jsx";
import { lerValor, reais } from "../utils/dinheiro.js";
import { hojeISO, useChegada, useFiltrosLembrados } from "../utils/filtrosLembrados.js";
import { naHora } from "../utils/naHora.js";
import { useValorAtrasado } from "../utils/useValorAtrasado.js";
import { SkeletonStats, SkeletonTabela } from "../components/Skeleton";

/* Contas a pagar e a receber. É controle: nada aqui paga nem cobra ninguém. */

const SITUACOES = [
  { value: "", label: "Qualquer situação" }, { value: "ABERTA", label: "Em aberto" },
  { value: "ATRASADA", label: "Vencidas" }, { value: "PAGA", label: "Pagas" },
];
const TIPOS = [{ value: "RECEBER", label: "A receber", color: "#10b981" }, { value: "PAGAR", label: "A pagar", color: "#ef4444" }];
const SELO = { PAGA: ["Paga", "#10b981"], ATRASADA: ["Vencida", "#ef4444"], ABERTA: ["Em aberto", "#f59e0b"] };
const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const PADRAO = { tipo: "", situacao: "ABERTA", categoria: "", de: "", ate: "" };
const NOVA = () => ({ tipo: "RECEBER", descricao: "", categoria: "", valor: "", vencimento: hojeISO(), clienteId: "", propertyId: "", observacao: "", parcelas: "1", dividir: true });

/* Nos cartões do topo o centavo só faz o número estourar a caixa. */
const semCentavos = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const dia = (iso) => String(iso).slice(0, 10).split("-").reverse().join("/");

export function FinanceiroPage({ session }) {
  useTituloDaTela({ titulo: "Financeiro", subtitulo: "O que a imobiliária tem a receber e a pagar." });
  const showToast = useOutletContext()?.showToast;
  const slug = session?.tenant?.slug;
  const navigate = useNavigate();
  const [vista, setVista] = useState("contas");
  const [filtros, mudarFiltros] = useFiltrosLembrados("financeiro", session, PADRAO);
  const [busca, setBusca] = useState("");
  const buscaAtrasada = useValorAtrasado(busca);
  const [pagina, setPagina] = useState(1);
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState("");
  const [vez, setVez] = useState(0);
  const [editando, setEditando] = useState(null); // conta do formulário
  const [baixando, setBaixando] = useState(null); // { conta, pagoEm }
  const [excluindo, setExcluindo] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [vendoCategorias, setVendoCategorias] = useState(false);
  const { confirm, modal: modalDeConfirmar } = useConfirm();
  const { perguntar, modal: modalDaPergunta } = usePergunta();

  /* Da busca do painel: a conta escolhida (paga ou não) ou "Nova conta". */
  useChegada((p, state) => {
    if (p.get("busca")) { setVista("contas"); setBusca(p.get("busca")); mudarFiltros({ ...PADRAO, situacao: "" }, false); }
    if (state?.novo) { setEditando(NOVA()); navigate("/financeiro", { replace: true, state: null }); }
  });

  const consulta = { ...filtros, busca: buscaAtrasada };
  const chave = JSON.stringify(consulta);
  useEffect(() => { setPagina(1); }, [chave]);
  useEffect(() => {
    let vivo = true;
    api.listarContas(slug, { ...consulta, pagina })
      .then((r) => { if (vivo) { setDados(r); setErro(""); } })
      .catch((e) => vivo && setErro(e.message));
    return () => { vivo = false; };
  }, [slug, chave, pagina, vez]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Toda gravação daqui: trava os botões, avisa e relê a lista. */
  async function gravar(acao, aviso) {
    setOcupado(true);
    try { const r = await acao(); showToast?.(typeof aviso === "function" ? aviso(r) : aviso); setVez((v) => v + 1); return true; }
    catch (e) { showToast?.(e.message, "error"); return false; }
    finally { setOcupado(false); }
  }
  const mudarContas = (f) => setDados((d) => (d ? { ...d, contas: f(d.contas) } : d));
  const baixar = () => {
    const { conta: { id }, pagoEm } = baixando;
    setBaixando(null);
    return gravar(() => naHora(mudarContas, id, { pagoEm, situacao: "PAGA" }, () => api.darBaixa(slug, id, pagoEm)), "Baixa registrada.");
  };
  const excluir = async (grupo) => {
    if (await gravar(() => api.excluirConta(slug, excluindo.id, { grupo }), (r) => (r.excluidas > 1 ? `${r.excluidas} parcelas excluídas.` : "Conta excluída."))) setExcluindo(null);
  };

  async function trocarCategoria(de, para, aviso) {
    if (await gravar(() => api.trocarCategoria(slug, de, para), aviso) && filtros.categoria === de) mudarFiltros({ categoria: para });
  }
  async function renomearCategoria(de) {
    const para = await perguntar("Renomear categoria", { inicial: de, obrigatoria: true, teto: 60 });
    if (para && para !== de) trocarCategoria(de, para, "Categoria renomeada.");
  }
  async function excluirCategoria(de) {
    if (await confirm(`As contas de "${de}" continuam, sem categoria.`, "Excluir categoria")) trocarCategoria(de, "", "Categoria excluída.");
  }

  const editar = (c) => setEditando({ ...c, valor: c.valor.toLocaleString("pt-BR", { minimumFractionDigits: 2 }), vencimento: c.vencimento.slice(0, 10), clienteId: c.clienteId || "", propertyId: c.propertyId || "" });
  const { receber, pagar } = dados?.resumo || {};
  const contas = dados?.contas || [];
  return (
    <div className="casca-relatorio">
      {erro ? <div className="error" style={{ marginBottom: 16 }}>{erro}</div> : null}
      {!dados && !erro ? <SkeletonStats /> : null}
      {dados ? <StatGrid>
        <StatCard label="A receber" value={semCentavos(receber?.aberto)} accent="#10b981" icon={<ArrowDownLeft size={20} />} />
        <StatCard label="Vencido a receber" value={semCentavos(receber?.atrasado)} accent="#f59e0b" icon={<Warning size={20} />} />
        <StatCard label="A pagar" value={semCentavos(pagar?.aberto)} accent="#ef4444" icon={<ArrowUpRight size={20} />} />
        <StatCard label="Vencido a pagar" value={semCentavos(pagar?.atrasado)} accent="#f59e0b" icon={<Warning size={20} />} />
      </StatGrid> : null}

      <div className="lst-barra is-dupla">
        <FilterTabs value={vista} onChange={setVista} options={[{ key: "contas", label: "Contas" }, { key: "fluxo", label: "Mês a mês" }]} />
        {vista === "contas" ? (
          <>
            <SearchInput value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Descrição, categoria, cliente ou imóvel" />
            <FiltrosDaLista ativos={Object.keys(PADRAO).filter((c) => filtros[c] !== PADRAO[c]).length}>
            <SelectCustom size="sm" style={{ width: 150 }} value={filtros.tipo} options={[{ value: "", label: "Entradas e saídas" }, ...TIPOS]} onChange={(tipo) => mudarFiltros({ tipo })} ariaLabel="Tipo" />
            <SelectCustom size="sm" style={{ width: 160 }} value={filtros.situacao} options={SITUACOES} onChange={(situacao) => mudarFiltros({ situacao })} ariaLabel="Situação" />
            <SelectCustom size="sm" style={{ width: 160 }} value={filtros.categoria} options={[{ value: "", label: "Toda categoria" }, ...(dados?.categorias || []).map((c) => ({ value: c, label: c }))]} onChange={(categoria) => mudarFiltros({ categoria })} ariaLabel="Categoria" />
            <div className="campo-periodo-par">
              <label className="campo-periodo">Vence de <input type="date" value={filtros.de} onChange={(e) => mudarFiltros({ de: e.target.value })} /></label>
              <label className="campo-periodo">até <input type="date" value={filtros.ate} onChange={(e) => mudarFiltros({ ate: e.target.value })} /></label>
            </div>
            </FiltrosDaLista>
          </>
        ) : null}
        <div className="lst-barra__fim">
          {vista === "contas" ? <button type="button" className="btn-secundario" onClick={() => setVendoCategorias(true)}><Tag size={15} />Categorias</button> : null}
          {vista === "contas" ? <AcoesDoRelatorio session={session} chave="financeiro" filtros={consulta} /> : null}
          <BtnNovo label="Nova conta" onClick={() => setEditando(NOVA())} />
        </div>
      </div>

      {vista === "fluxo" ? <FluxoDoAno slug={slug} vez={vez} /> : (
        <>
          {!dados && !erro ? <SkeletonTabela /> : null}
          {dados && !contas.length ? (
            <EmptyState mensagem={chave === JSON.stringify({ ...PADRAO, busca: "" }) ? "Nenhuma conta em aberto." : "Nenhuma conta com estes filtros."} acaoLabel="Nova conta" onAcao={() => setEditando(NOVA())} />
          ) : null}
          {contas.length ? (
            <TabelaDaLista
              colunas={[
                { key: "conta", titulo: "Conta", celula: (c) => (
                  <span><strong>{c.descricao}{c.parcelas > 1 ? ` (${c.parcela}/${c.parcelas})` : ""}</strong>
                    <small>{[c.categoria, c.cliente?.nome, c.property?.title].filter(Boolean).join(" · ")}</small></span>
                ) },
                { key: "vencimento", titulo: "Vencimento", celula: (c) => <span>{dia(c.vencimento)}{c.pagoEm ? <small>paga em {dia(c.pagoEm)}</small> : null}</span> },
                { key: "valor", titulo: "Valor", n: true, celula: (c) => <span style={{ color: c.tipo === "RECEBER" ? "#10b981" : "#ef4444" }}>{c.tipo === "RECEBER" ? "+" : "−"} {reais(c.valor)}</span> },
                { key: "situacao", titulo: "Situação", celula: (c) => <span className="selo-gestao" style={{ "--selo": SELO[c.situacao][1] }}>{SELO[c.situacao][0]}</span> },
                /* Fora do "⋮": é a ação do dia a dia. */
                { key: "baixa", titulo: "Baixa", celula: (c) => (c.pagoEm ? "—"
                  : <button type="button" className="btn-secundario" disabled={ocupado} onClick={() => setBaixando({ conta: c, pagoEm: hojeISO() })}><CheckCircle size={15} />Dar baixa</button>) },
              ]}
              linhas={contas}
              nomeDaLinha={(c) => c.descricao}
              aoAbrir={editar}
              acoes={(c) => [
                { key: "editar", rotulo: "Editar", Icone: PencilSimple, desabilitado: ocupado, aoClicar: () => editar(c) },
                c.pagoEm ? { key: "reabrir", rotulo: "Reabrir", Icone: ArrowCounterClockwise, desabilitado: ocupado, aoClicar: () => gravar(() => api.darBaixa(slug, c.id, null), "Conta reaberta.") } : null,
                podeExcluir() ? { key: "excluir", rotulo: "Excluir", Icone: Trash, perigo: true, desabilitado: ocupado, aoClicar: () => setExcluindo(c) } : null,
              ]}
            />
          ) : null}
          <Paginacao pagina={pagina} porPagina={dados?.porPagina || 50} total={dados?.total || 0} aoMudar={setPagina} nome={["conta", "contas"]} />
        </>
      )}

      {editando ? <FormularioDaConta slug={slug} inicial={editando} categorias={dados?.categorias || []} ocupado={ocupado} aoFechar={() => setEditando(null)}
        aoSalvar={async (payload) => {
          const ok = await gravar(() => (editando.id ? api.salvarConta(slug, editando.id, payload) : api.criarConta(slug, payload)), (r) => (r?.criadas > 1 ? `${r.criadas} parcelas criadas.` : "Conta salva."));
          if (ok) setEditando(null);
        }} /> : null}

      <Modal aberto={vendoCategorias} aoFechar={() => setVendoCategorias(false)} largura={460} titulo="Categorias" subtitulo="Para criar uma, escreva o nome no campo Categoria de uma conta.">
        <div className="lcad">
          {dados?.categorias?.length ? dados.categorias.map((c) => (
            <div key={c} className="lcad-item" data-linha>
              <strong>{c}</strong>
              <MenuDeCanto naLinha rotulo={`Ações de ${c}`} itens={[
                { key: "editar", rotulo: "Renomear", Icone: PencilSimple, desabilitado: ocupado, aoClicar: () => renomearCategoria(c) },
                podeExcluir() ? { key: "excluir", rotulo: "Excluir", Icone: Trash, perigo: true, desabilitado: ocupado, aoClicar: () => excluirCategoria(c) } : null,
              ]} />
            </div>
          )) : <p>Nenhuma conta tem categoria ainda.</p>}
        </div>
      </Modal>
      {modalDeConfirmar}
      {modalDaPergunta}

      <Modal aberto={Boolean(baixando)} aoFechar={() => setBaixando(null)} ocupado={ocupado} largura={400}
        titulo={baixando?.conta.tipo === "PAGAR" ? "Marcar como paga" : "Marcar como recebida"} subtitulo={baixando ? `${baixando.conta.descricao}, ${reais(baixando.conta.valor)}` : ""}
        acoes={<button type="button" className="btn-principal" onClick={baixar} disabled={ocupado || !baixando?.pagoEm}>Dar baixa</button>}>
        <div className="form-linhas"><label>Em que dia<input type="date" value={baixando?.pagoEm || ""} onChange={(e) => setBaixando((b) => ({ ...b, pagoEm: e.target.value }))} /></label></div>
      </Modal>

      <Modal aberto={Boolean(excluindo) && podeExcluir()} aoFechar={() => setExcluindo(null)} ocupado={ocupado} largura={440}
        titulo="Excluir conta" subtitulo={excluindo ? `${excluindo.descricao}, ${reais(excluindo.valor)}, vence em ${dia(excluindo.vencimento)}` : ""}
        acoes={<>
          <button type="button" className="btn-secundario is-perigo" disabled={ocupado} onClick={() => excluir(false)}>{excluindo?.grupo ? "Só esta parcela" : "Excluir"}</button>
          {excluindo?.grupo && !excluindo.pagoEm ? <button type="button" className="btn-secundario is-perigo" disabled={ocupado} onClick={() => excluir(true)}>Esta e as próximas em aberto</button> : null}
        </>}>
        <p style={{ margin: 0 }}>Não dá para desfazer.{excluindo?.grupo ? " Parcelas já pagas continuam no histórico." : ""}</p>
      </Modal>
    </div>
  );
}

function FormularioDaConta({ slug, inicial, categorias, ocupado, aoSalvar, aoFechar }) {
  const [f, setF] = useState(inicial);
  const [erro, setErro] = useState("");
  const [listas, setListas] = useState({ clientes: [], imoveis: [] });
  const set = (campo) => (e) => setF((v) => ({ ...v, [campo]: e?.target ? e.target.value : e }));
  useEffect(() => {
    /* Quem cuida só do financeiro pode não alcançar uma das listas: o campo
       some, em vez de o formulário não abrir. */
    Promise.all([api.listClientes(slug).catch(() => []), api.listarOpcoesDeImovel(slug).catch(() => null)])
      .then(([clientes, i]) => setListas({ clientes, imoveis: i?.properties || [] }));
  }, [slug]);

  const parcelas = Math.trunc(Number(f.parcelas)) || 1;
  const valor = lerValor(f.valor);
  function enviar(e) {
    e.preventDefault();
    if (!(valor > 0)) { setErro("Digite o valor, como 1.250,00."); return; }
    setErro("");
    aoSalvar({
      tipo: f.tipo, descricao: f.descricao, categoria: f.categoria, valor, vencimento: f.vencimento, observacao: f.observacao,
      clienteId: f.clienteId || null, propertyId: f.propertyId || null, ...(f.id ? {} : { parcelas, dividir: parcelas > 1 && f.dividir }),
    });
  }
  return (
    <Modal aoFechar={aoFechar} ocupado={ocupado} largura={560} titulo={f.id ? "Editar conta" : "Nova conta"}
      acoes={<button type="submit" form="form-conta" className="btn-principal" disabled={ocupado}>Salvar</button>}>
      <form id="form-conta" className="form-linhas" onSubmit={enviar}>
        {erro ? <div className="error" role="alert">{erro}</div> : null}
        <div className="form-dupla">
          <label>Tipo<SelectCustom value={f.tipo} options={TIPOS} onChange={set("tipo")} ariaLabel="Tipo" /></label>
          <label>Categoria<SelectCustom value={f.categoria} onChange={set("categoria")} aoCriar={(nome) => set("categoria")(nome.slice(0, 60))} ariaLabel="Categoria" placeholder="Aluguel, comissão, salário…"
            options={[...(f.categoria ? [{ value: "", label: "Sem categoria" }] : []), ...[...new Set([...categorias, f.categoria].filter(Boolean))].map((c) => ({ value: c, label: c }))]} /></label>
        </div>
        <label>Descrição<input required maxLength={200} value={f.descricao} onChange={set("descricao")} autoFocus /></label>
        <div className="form-dupla">
          <label>{parcelas > 1 && f.dividir && !f.id ? "Valor total" : "Valor"}<input required inputMode="decimal" value={f.valor} onChange={set("valor")} placeholder="0,00" /></label>
          <label>{parcelas > 1 && !f.id ? "Primeiro vencimento" : "Vencimento"}<input required type="date" value={f.vencimento} onChange={set("vencimento")} /></label>
        </div>
        {f.id ? null : (
          <div className="form-dupla">
            <label>Parcelas<input type="number" min={1} max={120} value={f.parcelas} onChange={set("parcelas")} /></label>
            {parcelas > 1 ? <label>Cada parcela<SelectCustom value={f.dividir} onChange={set("dividir")} ariaLabel="Valor de cada parcela" options={[
              { value: true, label: "Divide o valor", description: valor > 0 ? `${parcelas}x de ${reais(valor / parcelas)}` : "" },
              { value: false, label: "Repete o valor", description: valor > 0 ? `${parcelas}x de ${reais(valor)}` : "" }]} /></label> : null}
          </div>
        )}
        <div className="form-dupla">
          {listas.clientes.length ? <label>Cliente<SelectCustom value={f.clienteId} onChange={set("clienteId")} ariaLabel="Cliente" options={[{ value: "", label: "Nenhum" }, ...listas.clientes.map((c) => ({ value: c.id, label: c.nome }))]} /></label> : null}
          {listas.imoveis.length ? <label>Imóvel<SelectCustom value={f.propertyId} onChange={set("propertyId")} ariaLabel="Imóvel" options={[{ value: "", label: "Nenhum" }, ...listas.imoveis.map((p) => ({ value: p.id, label: p.title, description: p.city }))]} /></label> : null}
        </div>
        <label>Observação<textarea rows={2} maxLength={2000} value={f.observacao} onChange={set("observacao")} /></label>
      </form>
    </Modal>
  );
}

/* O pago conta no mês em que foi pago; o que está em aberto, no mês em que vence. */
function FluxoDoAno({ slug, vez }) {
  const [ano, setAno] = useState(Number(hojeISO().slice(0, 4)));
  const [meses, setMeses] = useState(null);
  const [erro, setErro] = useState("");
  const irPara = (a) => { setAno(a); setMeses(null); }; // os meses na tela são do outro ano
  useEffect(() => {
    let vivo = true;
    api.fluxoDeCaixa(slug, ano).then((r) => vivo && (setMeses(r.meses), setErro(""))).catch((e) => vivo && setErro(e.message));
    return () => { vivo = false; };
  }, [slug, ano, vez]);
  const total = (meses || []).reduce((t, m) => Object.fromEntries(["recebido", "pago", "aReceber", "aPagar"].map((k) => [k, (t[k] || 0) + m[k]])), {});
  const linha = (nome, m) => (
    <><td>{nome}</td><td className="n">{reais(m.recebido)}</td><td className="n">{reais(m.pago)}</td>
      <td className="n" style={{ fontWeight: 600, color: m.recebido - m.pago < 0 ? "#ef4444" : undefined }}>{reais(m.recebido - m.pago)}</td>
      <td className="n">{reais(m.aReceber)}</td><td className="n">{reais(m.aPagar)}</td></>
  );
  return (
    <>
      <div className="lst-barra">
        <button type="button" className="btn-secundario" onClick={() => irPara(ano - 1)} aria-label={`Ver ${ano - 1}`}>‹</button>
        <strong>{ano}</strong>
        <button type="button" className="btn-secundario" onClick={() => irPara(ano + 1)} aria-label={`Ver ${ano + 1}`}>›</button>
      </div>
      {erro ? <div className="error">{erro}</div> : null}
      {meses ? (
        <div className="glass-panel tabela-painel">
          <table>
            <thead><tr><th>Mês</th><th className="n">Recebido</th><th className="n">Pago</th><th className="n">Saldo</th><th className="n">A receber</th><th className="n">A pagar</th></tr></thead>
            <tbody>{meses.map((m) => <tr key={m.mes}>{linha(MESES[m.mes - 1], m)}</tr>)}</tbody>
            <tfoot><tr>{linha("No ano", total)}</tr></tfoot>
          </table>
        </div>
      ) : erro ? null : <SkeletonTabela linhas={12} />}
    </>
  );
}
