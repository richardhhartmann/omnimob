import { useEffect, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { api } from "../api";
import { podeExcluir } from "../session";
import { BtnNovo } from "../components/ActionIcons";
import { FilterTabs } from "../components/adminUi";
import { useConfirm } from "../components/ConfirmModal";
import { Modal } from "../components/Modal.jsx";
import { SelectCustom } from "../components/SelectCustom.jsx";
import { chaveDoDia, diasDaVista, horaDe, intervalo, porDia, somarDias } from "../utils/agenda.js";
import { useTituloDaTela } from "../utils/contextoDeCabecalho.jsx";
import { numeroDoWhatsApp } from "../utils/masks.js";
import { useChegada, useFiltrosLembrados } from "../utils/filtrosLembrados.js";
import { Skeleton } from "../components/Skeleton";

/* A agenda da equipe: visita, reunião e vistoria. Cada um vê a sua; quem
   gerencia a equipe vê todas e escolhe de quem.

   O lead e o cliente abrem esta tela com o formulário já preenchido, pelo
   `state` da navegação (`{ novo: {…} }`). */

const TIPOS = [
  { value: "VISITA", label: "Visita", color: "var(--accent)" }, { value: "REUNIAO", label: "Reunião", color: "#06b6d4" },
  { value: "VISTORIA", label: "Vistoria", color: "#f59e0b" }, { value: "OUTRO", label: "Outro", color: "#94a3b8" },
];
const STATUS = [{ value: "MARCADO", label: "Marcado" }, { value: "REALIZADO", label: "Realizado" }, { value: "CANCELADO", label: "Cancelado" }];
const tipoDe = (v) => TIPOS.find((t) => t.value === v) || TIPOS[3];
const VAZIO = { tipo: "VISITA", titulo: "", status: "MARCADO", usuarioId: "", clienteId: "", propertyId: "", leadId: "", observacao: "", de: "09:00", ate: "10:00" };

export function AgendaPage({ session }) {
  useTituloDaTela({ titulo: "Agenda", subtitulo: "Visitas, reuniões e vistorias da equipe." });
  const slug = session?.tenant?.slug;
  const showToast = useOutletContext()?.showToast;
  const navigate = useNavigate();
  const [filtros, mudarFiltros] = useFiltrosLembrados("agenda", session, { vista: "semana", usuarioId: "", tipo: "" });
  const [ref, setRef] = useState(() => new Date());
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState("");
  const [vez, setVez] = useState(0);
  const [editando, setEditando] = useState(null);

  const { vista, usuarioId, tipo } = filtros;
  const dias = diasDaVista(ref, vista);
  const [de, ate] = [dias[0].toISOString(), somarDias(dias.at(-1), 1).toISOString()];
  useEffect(() => {
    let vivo = true;
    api.listarAgenda(slug, { de, ate, usuarioId })
      .then((r) => { if (vivo) { setDados({ ...r, de }); setErro(""); } })
      .catch((e) => vivo && setErro(e.message));
    return () => { vivo = false; };
  }, [slug, de, ate, usuarioId, vez]);

  const novo = (dia = new Date(), extra = {}) => setEditando({ ...VAZIO, usuarioId: usuarioId || session?.usuario?.id || "", dia: chaveDoDia(dia), ...extra });
  /* Quem chega com `state.novo` quer o formulário; com `?dia=&id=` (a busca do
     painel), aquele compromisso aberto, no dia dele. */
  const [pedido, setPedido] = useState(null);
  useChegada((p, state) => {
    const dia = new Date(`${p.get("dia")}T12:00:00`);
    if (state?.novo) novo(new Date(), state.novo);
    else if (!Number.isNaN(dia.getTime())) { setRef(dia); setPedido(p.get("id")); if (usuarioId || tipo) mudarFiltros({ usuarioId: "", tipo: "" }, false); }
    else return;
    navigate("/agenda", { replace: true, state: null }); // F5 não reabre o formulário
  });
  useEffect(() => {
    const c = pedido && dados?.compromissos.find((x) => x.id === pedido);
    if (c) { setPedido(null); abrir(c); }
  }, [pedido, dados]); // eslint-disable-line react-hooks/exhaustive-deps

  const abrir = (c) => {
    const [i, f] = [new Date(c.inicio), new Date(c.fim)];
    setEditando({ ...VAZIO, ...Object.fromEntries(Object.keys(VAZIO).map((k) => [k, c[k] ?? VAZIO[k]])), id: c.id, dia: chaveDoDia(i), de: horaDe(i), ate: horaDe(f), lead: c.lead, cliente: c.cliente, property: c.property });
  };
  const andar = (n) => setRef(vista === "semana" ? somarDias(ref, 7 * n) : new Date(ref.getFullYear(), ref.getMonth() + n, 1));
  const doDia = porDia((dados?.compromissos || []).filter((c) => !tipo || c.tipo === tipo));
  const hoje = chaveDoDia(new Date());
  // O que está na tela ainda é de outro período: dia vazio agora não quer dizer dia livre.
  const esperando = !erro && dados?.de !== de;
  const equipe = dados?.equipe || [];
  const titulo = vista === "semana"
    ? `${dias[0].toLocaleDateString("pt-BR", { day: "numeric", month: "short" })} a ${dias[6].toLocaleDateString("pt-BR", { day: "numeric", month: "short", year: "numeric" })}`
    : ref.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  return (
    <div className="casca-relatorio">
      {erro ? <div className="error" style={{ marginBottom: 16 }}>{erro}</div> : null}
      <div className="lst-barra agenda-barra">
        <button type="button" className="btn-secundario" onClick={() => andar(-1)} aria-label={vista === "semana" ? "Semana anterior" : "Mês anterior"}>‹</button>
        <button type="button" className="btn-secundario" onClick={() => setRef(new Date())}>Hoje</button>
        <button type="button" className="btn-secundario" onClick={() => andar(1)} aria-label={vista === "semana" ? "Próxima semana" : "Próximo mês"}>›</button>
        <strong aria-live="polite">{titulo}</strong>
        <div className="lst-barra__fim" style={{ flexWrap: "wrap" }}>
          {equipe.length > 1 ? <SelectCustom size="sm" style={{ width: 190 }} value={usuarioId} options={[{ value: "", label: "Toda a equipe" }, ...equipe.map((u) => ({ value: u.id, label: u.nome }))]} onChange={(v) => mudarFiltros({ usuarioId: v })} ariaLabel="De quem" /> : null}
          <SelectCustom size="sm" style={{ width: 150 }} value={tipo} options={[{ value: "", label: "Todo tipo" }, ...TIPOS]} onChange={(v) => mudarFiltros({ tipo: v })} ariaLabel="Tipo de compromisso" />
          <FilterTabs value={vista} onChange={(v) => mudarFiltros({ vista: v })} options={[{ key: "semana", label: "Semana" }, { key: "mes", label: "Mês" }]} />
          <BtnNovo label="Novo compromisso" onClick={() => novo()} />
        </div>
      </div>

      <div className={`agenda-grade is-${vista}`} aria-busy={esperando}>
        {dias.map((d, i) => {
          const chave = chaveDoDia(d);
          const marca = esperando && i % 2 === 0;
          const itens = doDia[chave] || [];
          return (
            <section key={chave} className={`agenda-dia${chave === hoje ? " is-hoje" : ""}${vista === "mes" && d.getMonth() !== ref.getMonth() ? " is-fora" : ""}${itens.length || marca ? "" : " is-vazio"}`} aria-label={d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}>
              <button type="button" className="agenda-dia__cab" onClick={() => novo(d)} title="Marcar neste dia"><span>{d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "")}</span><strong>{d.getDate()}</strong></button>
              {marca ? <Skeleton height={44} /> : null}
              {itens.map((c) => (
                <button key={c.id} type="button" className={`agenda-item is-${c.status.toLowerCase()}`} style={{ "--cor": tipoDe(c.tipo).color }} onClick={() => abrir(c)}>
                  <b>{horaDe(new Date(c.inicio))} <span>{c.titulo}</span></b>
                  <small>{[equipe.length > 1 && !usuarioId ? c.usuario?.nome : null, c.cliente?.nome || c.lead?.name, c.property?.title].filter(Boolean).join(" · ")}</small>
                </button>
              ))}
            </section>
          );
        })}
      </div>

      {editando ? <FormularioDoCompromisso slug={slug} inicial={editando} equipe={equipe} aoFechar={() => setEditando(null)}
        aoSalvar={(aviso) => { setEditando(null); showToast?.(aviso); setVez((v) => v + 1); }} /> : null}
    </div>
  );
}

function FormularioDoCompromisso({ slug, inicial, equipe, aoSalvar, aoFechar }) {
  const [f, setF] = useState(inicial);
  const [erro, setErro] = useState("");
  const [choque, setChoque] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [listas, setListas] = useState({ clientes: [], imoveis: [] });
  const { confirm, modal } = useConfirm();
  const set = (campo) => (e) => { setChoque(false); setF((v) => ({ ...v, [campo]: e?.target ? e.target.value : e })); };
  useEffect(() => {
    // Quem não alcança uma das listas marca do mesmo jeito, sem o vínculo.
    Promise.all([api.listClientes(slug).catch(() => []), api.listarOpcoesDeImovel(slug).catch(() => null)])
      .then(([clientes, i]) => setListas({ clientes, imoveis: i?.properties || [] }));
  }, [slug]);

  async function salvar(forcar) {
    setOcupado(true); setErro("");
    try {
      await api.salvarCompromisso(slug, f.id || null, {
        tipo: f.tipo, titulo: f.titulo.trim() || tipoDe(f.tipo).label, status: f.status, ...intervalo(f.dia, f.de, f.ate), observacao: f.observacao, forcar,
        ...(f.usuarioId ? { usuarioId: f.usuarioId } : {}), clienteId: f.clienteId || null, propertyId: f.propertyId || null, leadId: f.leadId || null,
      });
      aoSalvar(f.id ? "Compromisso atualizado." : "Compromisso marcado.");
    } catch (e) {
      setChoque(e.body?.code === "CHOQUE_DE_HORARIO"); setErro(e.message); setOcupado(false);
    }
  }
  async function excluir() {
    if (!await confirm("Excluir este compromisso? Para manter no histórico, mude a situação para Cancelado.", "Excluir")) return;
    setOcupado(true);
    try { await api.excluirCompromisso(slug, f.id); aoSalvar("Compromisso excluído."); }
    catch (e) { setErro(e.message); setOcupado(false); }
  }
  const telefone = String(f.cliente?.whatsapp || f.cliente?.telefone || f.lead?.phone || "").replace(/\D/g, "");
  return (
    <Modal aoFechar={aoFechar} ocupado={ocupado} largura={560} titulo={f.id ? "Compromisso" : "Novo compromisso"}
      subtitulo={f.lead ? `Lead: ${f.lead.name}` : undefined}
      acoes={<>
        {f.id && podeExcluir() ? <button type="button" className="btn-secundario is-perigo" disabled={ocupado} onClick={excluir}>Excluir</button> : null}
        {choque ? <button type="button" className="btn-secundario" disabled={ocupado} onClick={() => salvar(true)}>Marcar assim mesmo</button> : null}
        <button type="submit" form="form-agenda" className="btn-principal" disabled={ocupado}>Salvar</button>
      </>}>
      {modal}
      <form id="form-agenda" className="form-linhas" onSubmit={(e) => { e.preventDefault(); salvar(false); }}>
        {erro ? <div className="error" role="alert">{erro}</div> : null}
        <div className="form-dupla">
          <label>Tipo<SelectCustom value={f.tipo} options={TIPOS} onChange={set("tipo")} ariaLabel="Tipo" /></label>
          <label>Dia<input required type="date" value={f.dia} onChange={set("dia")} /></label>
          <label>Das<input required type="time" value={f.de} onChange={set("de")} /></label>
          <label>Às<input required type="time" value={f.ate} onChange={set("ate")} /></label>
        </div>
        <label>Título<input maxLength={160} value={f.titulo} onChange={set("titulo")} placeholder={tipoDe(f.tipo).label} /></label>
        <div className="form-dupla">
          {equipe.length > 1 ? <label>Responsável<SelectCustom value={f.usuarioId} options={equipe.map((u) => ({ value: u.id, label: u.nome }))} onChange={set("usuarioId")} ariaLabel="Responsável" /></label> : null}
          {f.id ? <label>Situação<SelectCustom value={f.status} options={STATUS} onChange={set("status")} ariaLabel="Situação" /></label> : null}
          {listas.clientes.length ? <label>Cliente<SelectCustom value={f.clienteId} onChange={set("clienteId")} ariaLabel="Cliente" options={[{ value: "", label: "Nenhum" }, ...listas.clientes.map((c) => ({ value: c.id, label: c.nome }))]} /></label> : null}
          {listas.imoveis.length ? <label>Imóvel<SelectCustom value={f.propertyId} onChange={set("propertyId")} ariaLabel="Imóvel" options={[{ value: "", label: "Nenhum" }, ...listas.imoveis.map((p) => ({ value: p.id, label: p.title, description: p.city }))]} /></label> : null}
        </div>
        <label>Observação<textarea rows={2} maxLength={2000} value={f.observacao} onChange={set("observacao")} /></label>
        {telefone.length >= 10 ? <a href={`https://wa.me/${numeroDoWhatsApp(telefone)}`} target="_blank" rel="noopener noreferrer">Falar no WhatsApp</a> : null}
      </form>
    </Modal>
  );
}
