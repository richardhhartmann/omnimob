import { useEffect, useRef, useState } from "react";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";
import { CalendarPlus, Phone } from "@phosphor-icons/react";
import { api } from "../api";
import { naHora } from "../utils/naHora.js";
import { LeadAtendimento, ESTAGIOS, corDoEstagio, rotuloDoEstagio } from "../components/LeadAtendimento.jsx";
import { Avatar, EmptyState, FiltrosDaLista } from "../components/adminUi";
import { useConfirm } from "../components/ConfirmModal";
import { BtnNovo } from "../components/ActionIcons";
import { Modal } from "../components/Modal.jsx";
import { SelectCustom } from "../components/SelectCustom";
import { SkeletonListRows } from "../components/Skeleton";
import { planoLiberaIA } from "../utils/planos";
import { gravarNoTenant, CHAVES } from "../utils/chaveDoTenant";
import { CascaDeRelatorio } from "../components/CascaDeRelatorio.jsx";
import { Paginacao } from "../components/Paginacao.jsx";
import { useValorAtrasado } from "../utils/useValorAtrasado.js";
import { formatPhone, numeroDoWhatsApp } from "../utils/masks.js";
import { noCelular } from "../utils/noCelular.js";
import { useChegada, useFiltrosLembrados } from "../utils/filtrosLembrados.js";

function formatDate(iso) {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

// Tempo relativo amigável ("agora", "há 2h", "ontem", ou a data).
function timeAgo(iso) {
  if (!iso) return "-";
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h}h`;
  const d = Math.floor(h / 24);
  if (d === 1) return "ontem";
  if (d < 7) return `há ${d} dias`;
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

const PAGE_SIZE = 8;

// ─── Ícones ───────────────────────────────────────────────────────────────────

const IconWhats = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" /></svg>
);
const IconMail = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 6-10 7L2 6" /></svg>
);
const IconHome = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>
);
const IconCopy = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
);
const IconRelogio = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
);
const IconTrash = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>
);

// ─── Lead que chegou por fora: telefone, balcão, indicação ────────────────────

function NovoLead({ tenantSlug, equipe, aoCriar, aoFechar }) {
  const [f, setF] = useState({ nome: "", telefone: "", email: "", propertyId: "", responsavelId: "", mensagem: "" });
  const [imoveis, setImoveis] = useState(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const mudar = (campo, valor) => setF((v) => ({ ...v, [campo]: valor }));
  useEffect(() => {
    api.listarOpcoesDeImovel(tenantSlug).then((r) => setImoveis(r.properties || [])).catch((e) => { setImoveis([]); setErro(e.message); });
  }, [tenantSlug]);

  async function enviar(e) {
    e.preventDefault();
    if (!f.telefone.trim() && !f.email.trim()) { setErro("Informe o telefone ou o e-mail, para a equipe poder responder."); return; }
    if (!f.propertyId) { setErro("Escolha o imóvel de interesse."); return; }
    setOcupado(true);
    setErro("");
    try { aoCriar(await api.criarLead(tenantSlug, f)); } catch (e2) { setErro(e2.message); setOcupado(false); }
  }

  return (
    <Modal aoFechar={aoFechar} ocupado={ocupado} largura={520} titulo="Novo lead" subtitulo="Para quem ligou, passou na loja ou veio por indicação."
      acoes={<button type="submit" form="form-lead" className="btn-principal" disabled={ocupado}>Cadastrar</button>}>
      <form id="form-lead" className="form-linhas" onSubmit={enviar}>
        {erro ? <div className="error" role="alert">{erro}</div> : null}
        <label>Nome<input autoFocus required maxLength={120} value={f.nome} onChange={(e) => mudar("nome", e.target.value)} /></label>
        <div className="form-dupla">
          <label>Telefone<input type="tel" value={f.telefone} onChange={(e) => mudar("telefone", formatPhone(e.target.value))} placeholder="(11) 90000-0000" /></label>
          <label>E-mail<input type="email" maxLength={200} value={f.email} onChange={(e) => mudar("email", e.target.value)} /></label>
        </div>
        <label>Imóvel de interesse
          <SelectCustom value={f.propertyId} onChange={(v) => mudar("propertyId", v)} ariaLabel="Imóvel de interesse" disabled={!imoveis?.length}
            placeholder={imoveis?.length === 0 ? "Nenhum imóvel cadastrado" : "Escolha o imóvel"} options={(imoveis || []).map((p) => ({ value: p.id, label: p.title, description: p.city }))} />
        </label>
        {equipe.length ? (
          <label>Responsável
            <SelectCustom value={f.responsavelId} onChange={(v) => mudar("responsavelId", v)} ariaLabel="Responsável"
              options={[{ value: "", label: "Distribuir pela fila" }, ...equipe.map((u) => ({ value: u.id, label: u.nome }))]} />
          </label>
        ) : null}
        <label>O que procura<textarea rows={3} maxLength={2000} value={f.mensagem} onChange={(e) => mudar("mensagem", e.target.value)} /></label>
      </form>
    </Modal>
  );
}

export function LeadsPage({ session }) {
  const tenantSlug = session?.tenant?.slug || "";
  const showToast = useOutletContext()?.showToast;
  const { confirm, modal: confirmModal } = useConfirm();
  const [data, setData] = useState({ leads: [], total: 0, equipe: [], imoveis: [] });
  /* TODO filtro vai para o SERVIDOR: "os leads do Pedro que estão em proposta"
     e "o da Maria, de março" precisam varrer a base inteira, e não só a página
     carregada — senão o filtro mente. */
  /* Os três nascem da URL quando ela os traz: o funil de atendimento linka
     "os leads do Pedro" e "os em proposta", e o e-mail de aviso linka
     `?parados=1`. Quem clica quer a lista já filtrada. */
  const [parametros, setParametros] = useSearchParams();
  /* Sem nada na URL, a tela abre como a pessoa deixou. */
  const veioFiltrado = ["estagio", "responsavel", "parados", "busca"].some((k) => parametros.get(k));
  const [lembrados, lembrar] = useFiltrosLembrados("leads", session, { estagio: "", responsavel: "", contato: "all", ordem: "recent" });
  const iniciais = veioFiltrado ? { ...lembrados, estagio: parametros.get("estagio") || "", responsavel: parametros.get("responsavel") || "" } : lembrados;
  const [estagioFiltro, setEstagioFiltro] = useState(iniciais.estagio);
  const [responsavelFiltro, setResponsavelFiltro] = useState(iniciais.responsavel);
  /* "Só os parados" também vai ao servidor — é ele quem sabe contar horas
     (`leadsParados.js`). */
  const [paradosFiltro, setParadosFiltro] = useState(parametros.get("parados") === "1");
  const [loading, setLoading] = useState(Boolean(tenantSlug));
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(null);
  const [criando, setCriando] = useState(false);

  /* ── IA sobre o lead (Premium) ──────────────────────────────────────────────
     Uma análise por lead, guardada por id enquanto a tela está aberta: quem
     analisa, lê, responde e volta não deve pagar a chamada de novo — nem a
     espera. Não persiste no banco de propósito; a resposta certa muda conforme
     o acervo muda, e uma análise de três semanas atrás sugeriria imóveis que
     já foram vendidos. */
  const temIA = planoLiberaIA(session?.tenant?.plano);
  const [analises, setAnalises] = useState({});   // { [leadId]: resultado }
  const [analisando, setAnalisando] = useState(null);
  const [erroIA, setErroIA] = useState({});       // { [leadId]: mensagem }

  async function analisarComIA(leadId) {
    setAnalisando(leadId);
    setErroIA((e) => ({ ...e, [leadId]: "" }));
    try {
      const r = await api.analisarLeadIA(tenantSlug, leadId);
      setAnalises((a) => ({ ...a, [leadId]: r }));
    } catch (err) {
      setErroIA((e) => ({ ...e, [leadId]: err.message || "Não foi possível analisar." }));
    } finally {
      setAnalisando(null);
    }
  }

  const [search, setSearch] = useState("");
  const busca = useValorAtrasado(search);
  const [propertyFilter, setPropertyFilter] = useState("");
  const [contactFilter, setContactFilter] = useState(iniciais.contato); // all | whatsapp | email
  const [sortOrder, setSortOrder] = useState(iniciais.ordem); // recent | old
  const [page, setPage] = useState(1);

  /* A busca do painel chega com `?busca=`: os outros filtros saem, senão um
     deles esconderia o lead que a pessoa acabou de escolher. */
  useChegada((p) => {
    if (!p.get("busca")) return;
    setSearch(p.get("busca"));
    setEstagioFiltro(p.get("estagio") || ""); setResponsavelFiltro(p.get("responsavel") || ""); setParadosFiltro(p.get("parados") === "1");
    setPropertyFilter(""); setContactFilter("all");
  });

  /* A última consulta feita: a resposta de uma busca velha não pode chegar
     depois e vencer a nova. */
  const consulta = useRef(0);

  async function loadLeads(emSilencio = false) {
    if (!tenantSlug) return;
    const minha = (consulta.current += 1);
    if (!emSilencio) setLoading(true);
    setError("");
    try {
      const result = await api.listLeads(tenantSlug, {
        page, limit: PAGE_SIZE,
        busca,
        propertyId: propertyFilter,
        contato: contactFilter === "all" ? "" : contactFilter,
        ordem: sortOrder === "old" ? "antigos" : "",
        estagio: estagioFiltro,
        responsavelId: responsavelFiltro,
        parados: paradosFiltro,
      });
      if (minha !== consulta.current) return;
      // Remover o último lead da última página: volta para a que existe.
      if (result.leads.length === 0 && page > 1) { setPage(Math.max(1, Math.ceil(result.total / PAGE_SIZE))); return; }
      setData(result);
      if (busca || propertyFilter || contactFilter !== "all" || estagioFiltro || responsavelFiltro || paradosFiltro) return;
      /* Atualiza o "último total visto" para sumir o badge na sidebar. Chaveado
         pelo ID da imobiliária, e não pelo slug — que é reutilizável entre
         empresas. Precisa casar com a leitura no AdminLayout. */
      gravarNoTenant(
        CHAVES.leadsVistos,
        session?.tenant?.id,
        String(result.total),
      );
    } catch (err) {
      if (minha === consulta.current) setError(err.message);
    } finally {
      if (minha === consulta.current) setLoading(false);
    }
  }

  /* Trocar o filtro volta à primeira página. Na página 5, "só os do Pedro"
     cairia no vazio. */
  const chaveDosFiltros = [busca, propertyFilter, contactFilter, sortOrder, estagioFiltro, responsavelFiltro, paradosFiltro].join("|");
  const chaveAnterior = useRef(chaveDosFiltros);
  useEffect(() => {
    if (chaveAnterior.current !== chaveDosFiltros) {
      chaveAnterior.current = chaveDosFiltros;
      lembrar({ estagio: estagioFiltro, responsavel: responsavelFiltro, contato: contactFilter, ordem: sortOrder }, !parametros.get("busca"));
      if (page !== 1) { setPage(1); return; }
    }
    loadLeads();
  }, [tenantSlug, chaveDosFiltros, page]); // eslint-disable-line react-hooks/exhaustive-deps

  function alternarParados() {
    const proximo = !paradosFiltro;
    setParadosFiltro(proximo);
    /* Mantém a URL contando a verdade, para o link ser compartilhável e o
       Voltar do navegador fazer sentido. `ver=leads` fica: é ele que diz à
       página de Relatórios qual relatório está aberto. */
    const p = new URLSearchParams(parametros);
    if (proximo) p.set("parados", "1"); else p.delete("parados");
    p.delete("busca"); // o texto já está no campo, e a pessoa pode tê-lo mudado
    setParametros(p, { replace: true });
  }

  /* Troca o lead na lista em vez de recarregar. Recarregar depois de cada
     clique de estágio faria a lista inteira piscar e rolar sob o cursor de
     quem está no meio de uma triagem. */
  function substituirLead(atualizado) {
    setData((d) => ({
      ...d,
      leads: d.leads.map((l) => (l.id === atualizado.id ? { ...l, ...atualizado } : l)),
    }));
  }

  async function handleDelete(leadId) {
    if (!await confirm("Remover este lead?", "Remover")) return;
    try {
      await naHora((f) => setData((d) => ({ ...d, leads: f(d.leads) })), leadId, null, () => api.deleteLead(tenantSlug, leadId));
      loadLeads(true);
      showToast?.("Lead removido.");
    } catch (err) {
      setError(err.message);
      showToast?.(err.message, "error");
    }
  }

  async function copyToClipboard(text, key) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 1500);
    } catch {
      /* ignore */
    }
  }

  function openWhatsApp(lead) {
    const phone = numeroDoWhatsApp(lead.phone);
    const msg = `Olá ${lead.name || ""}! Tudo bem? Vi que você demonstrou interesse no imóvel "${lead.property?.title || ""}".`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg.trim())}`, "_blank");
  }

  const pageItems = data.leads;
  const properties = data.imoveis || [];

  /* Vêm do servidor. Só o total acompanha os filtros da tela; os outros três
     são o retrato da casa inteira. */
  const stats = {
    total: data.total,
    whats: data.comWhatsapp ?? 0,
    parados: data.parados ?? 0,
    recent: data.recentes ?? 0,
  };
  const horasParado = data.horasParaParado || 48;
  const rotuloPrazo = horasParado >= 48 && horasParado % 24 === 0 ? `${horasParado / 24} dias` : `${horasParado}h`;

  const hasFilters = search || propertyFilter || contactFilter !== "all" || estagioFiltro || responsavelFiltro || paradosFiltro;

  const inputStyle = {
    width: "100%", boxSizing: "border-box", background: "var(--sup-04, rgba(255,255,255,0.04))",
    border: "1px solid var(--linha-10, rgba(255,255,255,0.1))", borderRadius: "10px", color: "inherit",
    padding: "10px 12px", fontSize: "14px", outline: "none",
  };

  /* Esta tela é a REFERÊNCIA visual dos relatórios — foi a partir dela que a
     casca nasceu. Ela passa pela casca também, e não "por ser igual": duas
     molduras parecidas divergem, e aí o modelo deixa de ser modelo. */
  const metricas = [
    { label: "Total de leads", value: stats.total, accent: "var(--accent)", icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
    ) },
    { label: "Com WhatsApp", value: stats.whats, accent: "#25d366", icon: <IconWhats /> },
    /* No lugar de "Com e-mail": contar quem tem e-mail não muda o que alguém
       faz hoje; contar quem está ESQUECIDO muda. */
    { label: `Parados há +${rotuloPrazo}`, value: stats.parados, accent: "#f87171", icon: <IconRelogio /> },
    { label: "Últimos 7 dias", value: stats.recent, accent: "#f59e0b", icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" /></svg>
    ) },
  ];

  return (
    <CascaDeRelatorio
      titulo="Gestão de Leads"
      subtitulo="Contatos captados pela sua vitrine pública. Responda rápido para aumentar a conversão."
      metricas={metricas}
      carregando={loading}
      erro={error}
      tourCabecalho="leads-cabecalho"
      tourConteudo="leads-lista"
      exportar={{ session, chave: "leads", filtros: {
        busca, propertyId: propertyFilter, contato: contactFilter === "all" ? "" : contactFilter, ordem: sortOrder === "old" ? "antigos" : "",
        estagio: estagioFiltro, responsavelId: responsavelFiltro, parados: paradosFiltro,
      } }}
      filtros={
        <>
        <div className="ui-busca" style={{ position: "relative", flex: 1, minWidth: "220px" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }}><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
          <input
            placeholder="Buscar..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ ...inputStyle, paddingLeft: "36px" }}
          />
        </div>
        <FiltrosDaLista ativos={[propertyFilter, estagioFiltro, responsavelFiltro, sortOrder !== "recent", contactFilter !== "all"].filter(Boolean).length}>
        <SelectCustom
          value={propertyFilter}
          placeholder="Todos os imóveis"
          style={{ minWidth: "200px", maxWidth: "260px" }}
          options={[{ value: "", label: "Todos os imóveis" }, ...properties.map((p) => ({ value: p.id, label: p.title }))]}
          onChange={setPropertyFilter}
        />
        <SelectCustom
          value={estagioFiltro}
          placeholder="Todo estágio"
          style={{ minWidth: "170px" }}
          options={[{ value: "", label: "Todo estágio" }, ...ESTAGIOS.map((e) => ({ value: e.valor, label: e.rotulo }))]}
          onChange={setEstagioFiltro}
        />
        <SelectCustom
          value={responsavelFiltro}
          placeholder="Toda a equipe"
          style={{ minWidth: "180px" }}
          /* "Sem responsável" é a caixa comum — os leads que a distribuição não
             conseguiu atribuir. É a lista que alguém precisa abrir todo dia, e
             por isso ela é uma opção e não a ausência de filtro. */
          options={[
            { value: "", label: "Toda a equipe" },
            { value: "sem", label: "Sem responsável" },
            ...(data.equipe || []).map((u) => ({ value: u.id, label: u.nome })),
          ]}
          onChange={setResponsavelFiltro}
        />
        <SelectCustom
          value={sortOrder}
          style={{ minWidth: "160px" }}
          options={[
            { value: "recent", label: "Mais recentes" },
            { value: "old", label: "Mais antigos" },
          ]}
          onChange={setSortOrder}
        />
        {/* Filtro de contato */}
        <div className="ui-segmentado" style={{ display: "flex", background: "var(--codigo-fundo, rgba(0,0,0,0.2))", borderRadius: "10px", padding: "3px", border: "1px solid var(--linha-08, rgba(255,255,255,0.08))" }}>
          {[
            { key: "all", label: "Todos" },
            { key: "whatsapp", label: "WhatsApp" },
            { key: "email", label: "E-mail" },
          ].map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setContactFilter(opt.key)}
              style={{
                width: "auto", padding: "7px 14px", borderRadius: "7px", border: "none", fontSize: "13px", fontWeight: "600", cursor: "pointer",
                background: contactFilter === opt.key ? "color-mix(in srgb, var(--accent) 25%, transparent)" : "transparent",
                color: contactFilter === opt.key ? "var(--text-main)" : "var(--text-muted)",
                transition: "all 0.2s",
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
        </FiltrosDaLista>
        {/* Só os parados. Vermelho quando ligado: é um alerta, não um filtro
            como os outros — e a contagem no botão diz se vale clicar. */}
        <button
          type="button"
          onClick={alternarParados}
          aria-pressed={paradosFiltro}
          title={`Leads abertos sem nenhum registro há mais de ${rotuloPrazo}`}
          style={{
            width: "auto", padding: "8px 14px", borderRadius: "10px", fontSize: "13px", fontWeight: 600, cursor: "pointer",
            display: "inline-flex", alignItems: "center", gap: "7px", flexShrink: 0,
            background: paradosFiltro ? "rgba(248,113,113,0.22)" : "var(--sup-05, rgba(255,255,255,0.05))",
            border: `1px solid ${paradosFiltro ? "rgba(248,113,113,0.6)" : "var(--linha-12, rgba(255,255,255,0.12))"}`,
            color: paradosFiltro ? "#fca5a5" : (stats.parados > 0 ? "#f87171" : "var(--text-muted)"),
            transition: "all 0.2s",
          }}
        >
          <IconRelogio /> Parados{stats.parados > 0 ? ` (${stats.parados})` : ""}
        </button>
        <BtnNovo label="Novo lead" onClick={() => setCriando(true)} />
        </>
      }
    >
      {confirmModal}
      {criando ? <NovoLead tenantSlug={tenantSlug} equipe={data.equipe || []} aoFechar={() => setCriando(false)}
        aoCriar={(lead) => { setCriando(false); showToast?.(lead.responsavel ? `Lead cadastrado, com ${lead.responsavel.nome}.` : "Lead cadastrado."); loadLeads(true); }} /> : null}

      {loading ? <SkeletonListRows count={5} /> : null}

      {/* Estados vazios */}
      {!loading && !error && pageItems.length === 0 && !hasFilters ? (
        /* Lead vazio nao e perda: a vitrine acabou de subir. O desenho e um
           envelope CHEGANDO numa caixa aberta, e nao uma caixa vazia — a
           diferenca entre "esta ligado e esperando" e "ninguem apareceu". */
        <EmptyState
          padding="56px 24px"
          mensagem="Nenhum lead registrado ainda."
          desenho="/ilustracoes/vazio-leads.png"
          desenhoAlt="Caixa de correio aberta recebendo o primeiro envelope"
        />
      ) : !loading && !error && pageItems.length === 0 ? (
        <div className="glass-panel" style={{ textAlign: "center", padding: "48px 24px" }}>
          <p style={{ color: "var(--text-muted)", fontSize: "15px", marginBottom: "16px" }}>Nenhum lead encontrado com estes filtros.</p>
          <button type="button" className="button-secondary" style={{ width: "auto", padding: "8px 16px" }}
            onClick={() => { setSearch(""); setPropertyFilter(""); setContactFilter("all"); setSortOrder("recent"); setEstagioFiltro(""); setResponsavelFiltro(""); if (paradosFiltro) alternarParados(); }}>
            Limpar filtros
          </button>
        </div>
      ) : null}

      {/* Lista de leads */}
      {!loading && pageItems.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {pageItems.map((lead) => {
            const numero = numeroDoWhatsApp(lead.phone);
            return (
              <div
                key={lead.id}
                className="glass-panel lead-cartao"
                style={{ padding: "16px 18px", display: "flex", gap: "16px", alignItems: "flex-start", transition: "border-color 0.2s, transform 0.2s" }}
                onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; }}
              >
                {/* Avatar — o mesmo das outras listas, na cor da imobiliária. */}
                <Avatar name={lead.name} size={44} />

                {/* Conteúdo */}
                <div className="lead-cartao__corpo" style={{ flex: 1, minWidth: 0 }}>
                  <div className="lead-cartao__topo" style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", marginBottom: "8px" }}>
                    <span style={{ fontSize: "15px", fontWeight: "600" }}>
                      {lead.name || <span style={{ color: "var(--text-muted)", fontWeight: "400" }}>Sem nome</span>}
                    </span>
                    <span style={{ fontSize: "11px", fontWeight: "700", color: "var(--accent)", background: "color-mix(in srgb, var(--accent) 15%, transparent)", padding: "2px 8px", borderRadius: "999px" }}>
                      {lead.source === "showcase" ? "Vitrine" : lead.source === "visita" ? "Pedido de visita" : lead.source === "manual" ? "Cadastrado à mão" : (lead.source || "Lead")}
                    </span>
                    <span style={{ fontSize: "12px", color: "var(--text-muted)" }} title={formatDate(lead.createdAt)}>
                      {timeAgo(lead.createdAt)}
                    </span>
                    {/* O estágio também aqui em cima, e não só no funil abaixo:
                        numa lista de trinta cartões, é a informação que decide
                        se vale parar neste — e ela precisa ser lida de relance. */}
                    <span
                      className="lead-cartao__estagio"
                      style={{
                        fontSize: "11px", fontWeight: 700,
                        padding: "2px 8px", borderRadius: "999px",
                        color: corDoEstagio(lead.estagio),
                        background: `${corDoEstagio(lead.estagio)}1f`,
                        border: `1px solid ${corDoEstagio(lead.estagio)}44`,
                      }}
                    >
                      {rotuloDoEstagio(lead.estagio)}
                    </span>
                    {lead.responsavel?.nome ? (
                      <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>· {lead.responsavel.nome}</span>
                    ) : (
                      <span style={{ fontSize: "12px", color: "#fbbf24" }}>· sem responsável</span>
                    )}
                    {/* O selo de parado é decidido pelo servidor; aqui só se
                        desenha. "Desde" é o último registro, não a chegada. */}
                    {lead.parado ? (
                      <span
                        title={`Nenhum registro desde ${formatDate(lead.ultimoToqueEm)}`}
                        style={{
                          display: "inline-flex", alignItems: "center", gap: "5px",
                          fontSize: "11px", fontWeight: 700,
                          padding: "2px 8px", borderRadius: "999px",
                          color: "#fca5a5", background: "rgba(248,113,113,0.16)", border: "1px solid rgba(248,113,113,0.45)",
                        }}
                      >
                        <IconRelogio /> Parado {timeAgo(lead.ultimoToqueEm)}
                      </span>
                    ) : null}
                    {lead.estagio === "PERDIDO" && lead.motivoPerda ? (
                      <span style={{ fontSize: "12px", color: "var(--text-muted)" }} title="Motivo da perda">· {lead.motivoPerda}</span>
                    ) : null}
                  </div>

                  {/* Chips de contato + imóvel */}
                  <div className="lead-cartao__chips" style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: lead.message ? "10px" : 0 }}>
                    {/* No celular o número liga: o WhatsApp já é o botão do cartão. */}
                    {lead.phone ? (
                      <a {...(noCelular() ? { href: `tel:+${numero}` } : { href: `https://wa.me/${numero}`, target: "_blank", rel: "noreferrer" })} style={chipStyle("#25d366")}>
                        {noCelular() ? <Phone size={15} weight="fill" /> : <IconWhats />} {lead.phone}
                      </a>
                    ) : null}
                    {lead.email ? (
                      <a href={`mailto:${lead.email}`} style={chipStyle("#0ea5e9")}>
                        <IconMail /> {lead.email}
                      </a>
                    ) : null}
                    {lead.property?.id ? (
                      <Link to={`/imoveis/${lead.property.id}`} style={chipStyle("#a78bfa")}>
                        <IconHome /> {lead.property.title || "Imóvel"}
                      </Link>
                    ) : null}
                    {!lead.phone && !lead.email ? (
                      <span style={{ fontSize: "12px", color: "var(--text-muted)", fontStyle: "italic" }}>Sem contato informado</span>
                    ) : null}
                  </div>

                  {lead.message ? (
                    <p style={{ margin: 0, fontSize: "13px", color: "var(--text-muted)", lineHeight: "1.5", background: "var(--sup-03, rgba(255,255,255,0.03))", padding: "10px 12px", borderRadius: "8px", borderLeft: "2px solid color-mix(in srgb, var(--accent) 40%, transparent)" }}>
                      {lead.message}
                    </p>
                  ) : null}

                  <LeadAtendimento
                    lead={lead}
                    equipe={data.equipe}
                    tenantSlug={tenantSlug}
                    aoAtualizar={substituirLead}
                    showToast={showToast}
                  />

                  {temIA ? (
                    <AnaliseIA
                      lead={lead}
                      analise={analises[lead.id]}
                      carregando={analisando === lead.id}
                      erro={erroIA[lead.id]}
                      onAnalisar={() => analisarComIA(lead.id)}
                      onCopiar={(texto) => copyToClipboard(texto, `ia-${lead.id}`)}
                      copiado={copied === `ia-${lead.id}`}
                    />
                  ) : null}
                </div>

                {/* Ações */}
                <div className="lead-cartao__acoes" style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
                  {lead.phone ? (
                    <button type="button" className="btn-whatsapp" onClick={() => openWhatsApp(lead)} title="Responder no WhatsApp"
                      style={actionStyle("#25d366")}>
                      <IconWhats /><span className="so-no-celular">WhatsApp</span>
                    </button>
                  ) : null}
                  {(lead.phone || lead.email) ? (
                    <button type="button" onClick={() => copyToClipboard(lead.phone || lead.email, lead.id)} title="Copiar contato"
                      style={actionStyle(copied === lead.id ? "#10b981" : "#94a3b8")}>
                      {copied === lead.id
                        ? <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                        : <IconCopy />}
                    </button>
                  ) : null}
                  <Link to="/agenda" state={{ novo: { leadId: lead.id, propertyId: lead.property?.id || "", titulo: `Visita: ${lead.name}` } }} title="Marcar na agenda" aria-label={`Marcar na agenda: ${lead.name}`} style={actionStyle("#0ea5e9")}>
                    <CalendarPlus size={15} />
                  </Link>
                  {session?.usuario?.cargo?.excluirRegistros === false ? null : (
                    <button type="button" className="btn-danger" onClick={() => handleDelete(lead.id)} title="Remover lead"
                      style={actionStyle("#f87171")}>
                      <IconTrash />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}


      {!loading ? <Paginacao pagina={page} porPagina={PAGE_SIZE} total={data.total} aoMudar={setPage} nome={["lead", "leads"]} /> : null}
    </CascaDeRelatorio>
  );
}

/* ── Análise do lead pela IA ──────────────────────────────────────────────────
   Fechada até alguém pedir. A chamada custa dinheiro e uns segundos de espera,
   e a maioria dos leads é respondida sem precisar dela — analisar os cem da
   lista ao abrir a tela seria cem chamadas para talvez três leituras. */

const TEMPERATURA_META = {
  QUENTE: { rotulo: "Quente", cor: "#f87171", fundo: "rgba(248,113,113,0.14)" },
  MORNO:  { rotulo: "Morno",  cor: "#fbbf24", fundo: "rgba(251,191,36,0.14)" },
  FRIO:   { rotulo: "Frio",   cor: "#60a5fa", fundo: "rgba(96,165,250,0.14)" },
};

function AnaliseIA({ lead, analise, carregando, erro, onAnalisar, onCopiar, copiado }) {
  if (!analise && !carregando && !erro) {
    return (
      <button
        type="button"
        onClick={onAnalisar}
        style={{
          marginTop: "10px", width: "auto", padding: "7px 13px", borderRadius: "999px",
          display: "inline-flex", alignItems: "center", gap: "7px",
          fontSize: "12px", fontWeight: 600, cursor: "pointer",
          background: "rgba(212,175,55,0.12)", border: "1px solid rgba(212,175,55,0.34)",
          color: "#e8cf7a",
        }}
      >
        <IconeFaisca /> Analisar com IA
      </button>
    );
  }

  if (carregando) {
    return (
      <p style={{ marginTop: "10px", fontSize: "12px", color: "var(--text-muted)", fontStyle: "italic" }}>
        Lendo o contato e olhando o acervo…
      </p>
    );
  }

  if (erro) {
    return (
      <p style={{ marginTop: "10px", fontSize: "12px", color: "#fca5a5" }}>
        {erro}{" "}
        <button type="button" onClick={onAnalisar} style={{ width: "auto", padding: 0, background: "none", border: 0, color: "#e8cf7a", cursor: "pointer", fontSize: "12px", textDecoration: "underline" }}>
          tentar de novo
        </button>
      </p>
    );
  }

  const t = TEMPERATURA_META[analise.temperatura] || TEMPERATURA_META.FRIO;
  return (
    <div style={{ marginTop: "12px", padding: "12px 14px", borderRadius: "10px", background: "rgba(212,175,55,0.05)", border: "1px solid rgba(212,175,55,0.20)", display: "grid", gap: "10px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "9px", flexWrap: "wrap" }}>
        <span style={{ fontSize: "9px", fontWeight: 700, letterSpacing: "0.12em", color: "#e8cf7a" }}>ANÁLISE DA IA</span>
        <span style={{ fontSize: "11px", fontWeight: 700, color: t.cor, background: t.fundo, padding: "2px 9px", borderRadius: "999px" }}>
          {t.rotulo}
        </span>
        {/* O porquê fica ao lado do rótulo, e não escondido: "quente" sem
            justificativa é um palpite que ninguém tem como conferir. */}
        <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>{analise.porqueTemperatura}</span>
      </div>

      <p style={{ margin: 0, fontSize: "13px", lineHeight: 1.55 }}>{analise.resumo}</p>

      <div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "5px" }}>
          <span style={{ fontSize: "11px", fontWeight: 600, color: "var(--text-muted)" }}>Resposta sugerida</span>
          <button
            type="button"
            onClick={() => onCopiar(analise.resposta)}
            style={{ width: "auto", padding: "3px 9px", borderRadius: "999px", fontSize: "11px", cursor: "pointer", background: copiado ? "rgba(16,185,129,0.16)" : "var(--sup-06, rgba(255,255,255,0.06))", border: "1px solid var(--linha-12, rgba(255,255,255,0.12))", color: copiado ? "#6ee7b7" : "var(--text-muted)" }}
          >
            {copiado ? "Copiado" : "Copiar"}
          </button>
        </div>
        <p style={{ margin: 0, fontSize: "13px", lineHeight: 1.6, whiteSpace: "pre-wrap", background: "var(--codigo-fundo, rgba(0,0,0,0.22))", padding: "10px 12px", borderRadius: "8px" }}>
          {analise.resposta}
        </p>
      </div>

      {analise.sugestoes?.length ? (
        <div>
          <span style={{ fontSize: "11px", fontWeight: 600, color: "var(--text-muted)", display: "block", marginBottom: "6px" }}>
            Também pode servir para {lead.name?.split(" ")[0] || "este contato"}
          </span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "7px" }}>
            {analise.sugestoes.map((s) => (
              <Link key={s.id} to={`/imoveis/${s.id}`} style={chipStyle("#e8cf7a")}>
                <IconHome /> {s.title || "Imóvel"}
                {s.neighborhood ? ` · ${s.neighborhood}` : ""}
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function IconeFaisca() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2l1.9 5.8L20 9.7l-5.1 3.4L16 19l-4-3.2L8 19l1.1-5.9L4 9.7l6.1-1.9z" />
    </svg>
  );
}

// Chip de contato (link)
function chipStyle(color) {
  return {
    display: "inline-flex", alignItems: "center", gap: "6px",
    fontSize: "12px", fontWeight: "500", color,
    background: `${color}1a`, border: `1px solid ${color}33`,
    padding: "4px 10px", borderRadius: "999px", textDecoration: "none",
    maxWidth: "260px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
  };
}

// Botão de ação (ícone)
function actionStyle(color) {
  return {
    width: "34px", height: "34px", padding: 0, borderRadius: "9px",
    display: "flex", alignItems: "center", justifyContent: "center",
    background: `${color}18`, border: `1px solid ${color}33`, color,
    cursor: "pointer", flexShrink: 0, transition: "all 0.2s",
  };
}
