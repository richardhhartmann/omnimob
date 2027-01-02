import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api";
import { naHora } from "../utils/naHora.js";
import { PerfisDeBusca } from "../components/PerfisDeBusca.jsx";
import { useOutletContext, useNavigate, useParams, useLocation } from "react-router-dom";
import { BtnNovo } from "../components/ActionIcons";
import { useConfirm } from "../components/ConfirmModal";
import { SelectCustom } from "../components/SelectCustom.jsx";
import { AcoesDoRelatorio } from "../components/AcoesDoRelatorio.jsx";
import { Avatar, Chip, EmptyState, FilterTabs, FiltrosDaLista, SearchInput, StatCard, StatGrid, StatusPill } from "../components/adminUi";
import { SkeletonFormulario, SkeletonStats, SkeletonListRows } from "../components/Skeleton";
import { formatCep, formatCpf, formatPhone, formatRg, numeroDoWhatsApp, onlyDigits } from "../utils/masks";
import { ConviteDeCriacao } from "../components/ConviteDeCriacao.jsx";
import { UserCirclePlus, PlusCircle, PencilSimple, Cake, CalendarPlus, CheckCircle, Prohibit, Trash } from "@phosphor-icons/react";
import { degrausAte } from "../utils/trilhaDoPainel";
import { useSaidaDaTela } from "../components/useSaidaDaTela";
import { TabelaDaLista } from "../components/Lista.jsx";
import { podeExcluir } from "../session";
import { useTituloDaTela } from "../utils/contextoDeCabecalho.jsx";
import { mesmoId } from "../utils/mesmoId";

const FORM_EMPTY = {
  nome: "", cpf: "", rg: "", nascimento: "", email: "", telefone: "", whatsapp: "",
  cep: "", endereco: "", bairro: "", cidade: "", estado: "", observacoes: "", ativo: true,
  aceitaDivulgacao: false,
};

function IconAlvo() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.4" />
    </svg>
  );
}

function formatarData(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString("pt-BR", { timeZone: "UTC" });
}

const IconWhats = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" /></svg>
);
const IconMail = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 6-10 7L2 6" /></svg>
);
const IconPin = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>
);
const IconMegafone = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 11 18-5v12L3 14v-3z" /><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" /></svg>
);

const CLIENTES_POR_PAGINA = 30;
const fazAnosNesteMes = (c) => Boolean(c.nascimento) && new Date(c.nascimento).getUTCMonth() === new Date().getMonth();

export function ClientesPage({ session }) {
  const navigate = useNavigate();
  const tenantSlug = session?.tenant?.slug;
  const { confirm, modal: confirmModal } = useConfirm();
  const showToast = useOutletContext()?.showToast;
  const [clientes, setClientes] = useState([]);

  /* ── A VISTA SAI DA ROTA ─────────────────────────────────────────────────
     Era `useState("list" | "form")`, e o preço aparecia em três lugares: F5 no
     meio do formulário voltava para a lista, o Voltar do navegador saía de
     `/clientes` inteiro, e não havia link para mandar a alguém. Ver o bloco de
     rotas em `App.jsx`. */
  const { clienteId } = useParams();
  const criando = useLocation().pathname.endsWith("/novo");
  const view = criando || clienteId ? "form" : "list";
  const [editando, setEditando] = useState(null);
  /* O endereço diz que é edição antes de os dados chegarem (link, F5, busca do
     painel). Até lá a tela mostra o esqueleto, nunca o formulário vazio. */
  const abrindo = Boolean(clienteId) && !mesmoId(editando?.id, clienteId);
  /* Um cliente por vez com os perfis abertos. Vários abertos ao mesmo tempo
     transformariam a lista numa parede de formulários — e a pergunta "o que
     este cliente procura" é sempre sobre UM cliente. */
  const [perfisDe, setPerfisDe] = useState(null);
  const [tiposImovel, setTiposImovel] = useState([]);
  const [form, setForm] = useState(FORM_EMPTY);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // all | active | inactive
  const [cidade, setCidade] = useState("");
  const [aniversario, setAniversario] = useState(false);
  const [soDivulgacao, setSoDivulgacao] = useState(false);  // só contatos que recebem divulgação
  const [cepLoading, setCepLoading] = useState(false);
  const searchTimer = useRef(null);
  const lastCepRef = useRef("");

  function carregarClientes(searchTerm = "") {
    if (!tenantSlug) return;
    api.listClientes(tenantSlug, { search: searchTerm })
      .then(setClientes)
      .catch(() => {})
      .finally(() => setInitialLoading(false));
  }

  useEffect(() => {
    carregarClientes();
  }, [tenantSlug]); // eslint-disable-line react-hooks/exhaustive-deps

  /* O catálogo de tipos alimenta o seletor do perfil de busca. Uma vez por
     tela, e não por perfil aberto — ele não muda no meio do atendimento. */
  useEffect(() => {
    if (!tenantSlug) return;
    api.getTiposImovel(tenantSlug)
      .then((r) => setTiposImovel(Array.isArray(r) ? r : r?.tipos || []))
      .catch(() => {});
  }, [tenantSlug]);

  function handleSearchChange(e) {
    const val = e.target.value;
    setSearch(val);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => carregarClientes(val), 350);
  }

  function abrirCriar() {
    navigate("/clientes/novo");
  }

  /* Preenche o formulário a partir de um cliente já em mãos. Separado de
     `abrirEditar` porque o efeito abaixo precisa da mesma coisa quando ninguém
     clicou em nada — F5 ou link colado. */
  function preencherCom(c) {
    setEditando(c);
    lastCepRef.current = "";
    setForm({
      nome: c.nome || "", cpf: formatCpf(c.cpf || ""), rg: formatRg(c.rg || ""),
      nascimento: c.nascimento ? c.nascimento.slice(0, 10) : "",
      email: c.email || "", telefone: formatPhone(c.telefone || ""), whatsapp: formatPhone(c.whatsapp || ""),
      cep: formatCep(c.cep || ""), endereco: c.endereco || "", bairro: c.bairro || "",
      cidade: c.cidade || "", estado: c.estado || "", observacoes: c.observacoes || "",
      ativo: c.ativo,
      aceitaDivulgacao: Boolean(c.aceitaDivulgacao),
    });
    setError("");
  }

  function abrirEditar(c) {
    /* Preenche ANTES de navegar: quem veio da lista já tem o objeto, e assim o
       formulário nasce pronto sem uma segunda ida ao servidor. A marca diz ao
       efeito que este id já está preenchido — sem ela ele refaria o trabalho no
       render seguinte. */
    preencherCom(c);
    preenchidoPara.current = c.id;
    navigate(`/clientes/${c.id}`);
  }

  /* ── O FORMULÁRIO PRECISA SE PREENCHER A PARTIR DA URL ───────────────────
     Quando a rota vira endereço de verdade, ela pode ser aberta sem passar pela
     lista: F5, favorito, link no WhatsApp. Aí não há objeto em memória e o
     formulário apareceria vazio, com aparência de cliente sem dados.

     `preenchidoPara` existe para o efeito NÃO reescrever o que a pessoa está
     digitando. Sem ele, qualquer recarga da lista (a busca tem debounce de
     350ms e roda enquanto se digita no filtro) devolveria o formulário ao
     estado do servidor no meio da edição — e o campo mexido perderia o valor
     sem nada na tela explicando por quê. */
  const preenchidoPara = useRef(null);
  useEffect(() => {
    if (criando) {
      if (preenchidoPara.current === "novo") return;
      preenchidoPara.current = "novo";
      setEditando(null);
      setForm(FORM_EMPTY);
      lastCepRef.current = "";
      setError("");
      return;
    }
    if (!clienteId) { preenchidoPara.current = null; setEditando(null); return; }
    if (preenchidoPara.current === clienteId) return;

    const daLista = clientes.find((c) => mesmoId(c.id, clienteId));
    if (daLista) { preenchidoPara.current = clienteId; preencherCom(daLista); return; }
    if (!tenantSlug) return;

    /* A lista ainda não chegou (ou o cliente está fora do filtro atual): busca
       o registro sozinho. Falhar aqui é um id que não existe — a mensagem vale
       mais que um formulário em branco. */
    preenchidoPara.current = clienteId;
    api.obterCliente(tenantSlug, clienteId)
      .then(preencherCom)
      .catch((err) => {
        preenchidoPara.current = null;
        showToast?.(err.message || "Não encontrei este cliente.", "error");
        navigate("/clientes", { replace: true });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clienteId, criando, clientes, tenantSlug]);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const payload = { ...form };
      if (!payload.nascimento) payload.nascimento = null;
      if (editando) {
        const updated = await api.updateCliente(tenantSlug, editando.id, payload);
        setClientes((prev) => prev.map((c) => c.id === updated.id ? updated : c));
        showToast?.(`${updated.nome} atualizado.`);
      } else {
        const created = await api.createCliente(tenantSlug, payload);
        setClientes((prev) => [...prev, created].sort((a, b) => a.nome.localeCompare(b.nome)));
        showToast?.(`${created.nome} cadastrado.`);
      }
      navigate("/clientes");
    } catch (err) {
      setError(err.message);
      showToast?.(err.message, "error");
    } finally {
      setLoading(false);
    }
  }

  async function toggleAtivo(c) {
    try {
      if (c.ativo) {
        await naHora(setClientes, c.id, { ativo: false }, () => api.desativarCliente(tenantSlug, c.id));
        showToast?.(`${c.nome} foi desativado.`);
      } else {
        const updated = await naHora(setClientes, c.id, { ativo: true }, () => api.updateCliente(tenantSlug, c.id, { ativo: true }));
        setClientes((prev) => prev.map((x) => x.id === updated.id ? updated : x));
        showToast?.(`${updated.nome} foi reativado.`);
      }
    } catch (err) {
      showToast?.(err.message, "error");
    }
  }

  /* Excluir apaga a linha e não tem desfazer. A confirmação nomeia quem vai
     sumir e lembra que parar aqui já resolve: quem chega neste botão acabou de
     desativar a pessoa, então "deixar inativa" é a saída que ele ainda tem. */
  async function excluir(c) {
    const ok = await confirm(
      `Excluir ${c.nome} definitivamente? O cadastro é apagado, com contato, endereço e histórico de divulgação, sem como recuperar. ` +
      "Deixá-lo inativo já tira o cliente das listagens e preserva os dados.",
      "Excluir definitivamente",
    );
    if (!ok) return;
    try {
      await naHora(setClientes, c.id, null, () => api.excluirCliente(tenantSlug, c.id));
      showToast?.(`${c.nome} foi excluído.`);
    } catch (err) {
      // Recusa por histórico de vendas volta explicada pela API.
      showToast?.(err.message, "error");
    }
  }

  function setField(k, v) { setForm((p) => ({ ...p, [k]: v })); }

  // Autopreenche UF, logradouro, bairro e cidade a partir do CEP (mesma API do
  // cadastro de imóveis — ViaCEP).
  async function handleCepBlur() {
    const cleanCep = onlyDigits(form.cep);
    if (cleanCep.length !== 8 || cleanCep === lastCepRef.current) return;
    setCepLoading(true);
    setError("");
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
      if (!response.ok) throw new Error("Falha ao consultar CEP.");
      const data = await response.json();
      if (data.erro) throw new Error("CEP não encontrado.");
      lastCepRef.current = cleanCep;
      setForm((prev) => ({
        ...prev,
        cep: formatCep(cleanCep),
        endereco: data.logradouro || prev.endereco,
        bairro: data.bairro || prev.bairro,
        cidade: data.localidade || prev.cidade,
        estado: data.uf || prev.estado,
      }));
    } catch (err) {
      setError(err.message || "Não foi possível buscar o CEP.");
    } finally {
      setCepLoading(false);
    }
  }

  const stats = useMemo(() => {
    return {
      total: clientes.length,
      ativos: clientes.filter((c) => c.ativo).length,
      inativos: clientes.filter((c) => !c.ativo).length,
      divulgacao: clientes.filter((c) => c.aceitaDivulgacao).length,
      aniversariantes: clientes.filter(fazAnosNesteMes).length,
    };
  }, [clientes]);

  const visiveis = useMemo(() => clientes.filter((c) => {
    const passaStatus = statusFilter === "all" || (statusFilter === "active" ? c.ativo : !c.ativo);
    const passaDivulgacao = !soDivulgacao || c.aceitaDivulgacao;
    return passaStatus && passaDivulgacao && (!cidade || c.cidade === cidade) && (!aniversario || fazAnosNesteMes(c));
  }), [clientes, statusFilter, soDivulgacao, cidade, aniversario]);

  /* Vazio por falta de cadastro ou por filtro? Só o primeiro caso merece o
     convite a cadastrar — com a busca preenchida, "o primeiro cliente" pode ser
     o quadragésimo. A busca conta aqui apesar de ser feita no servidor: para
     quem olha a tela, ela filtra igual. */
  const filtrando = Boolean(search) || statusFilter !== "all" || soDivulgacao || Boolean(cidade) || aniversario;
  /* Vazio de verdade: não há cliente nenhum, e não é filtro escondendo. É ele
     que troca a tela inteira pelo convite — ver `ConviteDeCriacao`. */
  const semNenhum = !initialLoading && clientes.length === 0 && !filtrando;

  /* O nome da tela sobe para a faixa do painel. A rota já saberia o título
     sozinha (`trilhaDoPainel`), mas o SUBTÍTULO só esta tela conhece — e sem
     declará-lo aqui ele se perderia na mudança. Ver `contextoDeCabecalho`. */
  /* ── O TÍTULO ACOMPANHA A SUB-TELA ───────────────────────────────────────
     A faixa dizia "Clientes — sua base de clientes e contatos" mesmo com um
     formulário de cadastro na tela, e a página compensava desenhando uma
     segunda trilha logo abaixo. Duas trilhas empilhadas, e a de cima falando
     da tela que a pessoa já tinha deixado.

     A trilha vai junto porque a rota não consegue montá-la: `/clientes/:id` tem
     id dinâmico, e o rótulo do último degrau depende de estar criando ou
     editando. Ver `useTituloDaTela`. */
  useTituloDaTela({
    titulo: view === "form" ? (criando ? "Novo Cliente" : "Editar Cliente") : "Clientes",
    subtitulo: view === "form"
      ? (criando ? "Preencha os dados do novo cliente." : abrindo ? "Carregando…" : editando.nome)
      : "Sua base de clientes e contatos.",
    trilha: view === "form" ? [
      ...degrausAte("/clientes", navigate),
      {
        chave: "form",
        rotulo: criando ? "Novo Cliente" : "Editar Cliente",
        Icone: criando ? PlusCircle : PencilSimple,
        aoIr: () => {},
      },
    ] : undefined,
  });

  /* Esc fecha o cadastro e volta à lista — o mesmo que o "Cancelar".
     Continua necessário mesmo agora que o cadastro tem rota própria: o Esc
     global recusa agir quando o foco está num campo de texto (e num formulário
     ele quase sempre está), então sem isto a tecla não responderia justamente
     onde mais se espera que responda. Ver `useSaidaDaTela`. */
  useSaidaDaTela(() => navigate("/clientes"), view === "form");

  if (abrindo) return <SkeletonFormulario />;

  if (view === "form") {
    return (
      <section className="glass-panel" style={{ animation: "fadeIn 0.3s ease-in-out" }}>
        {error ? <div className="error">{error}</div> : null}
        <form className="form-linhas" onSubmit={handleSubmit}>
          <strong>Dados pessoais</strong>
          <label>Nome completo *<input data-tour="cliente-nome" value={form.nome} onChange={(e) => setField("nome", e.target.value)} required disabled={loading} /></label>
          <div className="form-dupla">
            <label>CPF<input data-tour="cliente-cpf" placeholder="000.000.000-00" inputMode="numeric" value={form.cpf} onChange={(e) => setField("cpf", formatCpf(e.target.value))} disabled={loading} /></label>
            <label>RG<input value={form.rg} onChange={(e) => setField("rg", formatRg(e.target.value))} disabled={loading} /></label>
          </div>
          <div className="form-dupla">
            <label>Data de nascimento<input type="date" value={form.nascimento} onChange={(e) => setField("nascimento", e.target.value)} disabled={loading} /></label>
          </div>

          <strong>Contato</strong>
          <label>E-mail<input data-tour="cliente-email" type="email" value={form.email} onChange={(e) => setField("email", e.target.value)} disabled={loading} /></label>
          <div className="form-dupla">
            <label>Telefone<input placeholder="(00) 0000-0000" inputMode="tel" value={form.telefone} onChange={(e) => setField("telefone", formatPhone(e.target.value))} disabled={loading} /></label>
            <label>WhatsApp<input data-tour="cliente-whatsapp" placeholder="(00) 00000-0000" inputMode="tel" value={form.whatsapp} onChange={(e) => setField("whatsapp", formatPhone(e.target.value))} disabled={loading} /></label>
          </div>

          <label className="form-marca" style={{ opacity: form.whatsapp ? 1 : 0.8 }}>
            <input type="checkbox" checked={form.aceitaDivulgacao} onChange={(e) => setField("aceitaDivulgacao", e.target.checked)} disabled={loading || !form.whatsapp} />
            <span>
              Recebe divulgações de imóveis pelo WhatsApp
              <small style={{ display: "block", marginTop: "3px" }}>
                {form.whatsapp
                  ? "O contato entra na lista que recebe novos imóveis por WhatsApp. Marque apenas com o consentimento dele."
                  : "Preencha o WhatsApp acima para habilitar esta opção."}
              </small>
            </span>
          </label>

          <strong>Endereço</strong>
          <div className="form-dupla">
            <label>
              CEP
              <input
                placeholder="00000-000"
                inputMode="numeric"
                value={form.cep}
                onChange={(e) => setField("cep", formatCep(e.target.value))}
                onBlur={handleCepBlur}
                disabled={loading || cepLoading}
              />
              {cepLoading ? <small>Buscando endereço…</small> : null}
            </label>
            <label>Estado (UF)<input value={form.estado} onChange={(e) => setField("estado", e.target.value.toUpperCase())} maxLength={2} disabled={loading} /></label>
          </div>
          <label>Rua e número<input value={form.endereco} onChange={(e) => setField("endereco", e.target.value)} disabled={loading} /></label>
          <div className="form-dupla">
            <label>Bairro<input value={form.bairro} onChange={(e) => setField("bairro", e.target.value)} disabled={loading} /></label>
            <label>Cidade<input value={form.cidade} onChange={(e) => setField("cidade", e.target.value)} disabled={loading} /></label>
          </div>

          <label>
            Observações
            <textarea
              placeholder="Anotações internas sobre o cliente"
              value={form.observacoes}
              onChange={(e) => setField("observacoes", e.target.value)}
              disabled={loading}
              rows={3}
              style={{ resize: "vertical" }}
            />
          </label>

          <label className="form-marca">
            <input type="checkbox" checked={form.ativo} onChange={(e) => setField("ativo", e.target.checked)} disabled={loading} />
            Cliente ativo
          </label>

          <div className="actions" style={{ marginTop: "24px" }}>
            <button type="submit" disabled={loading} style={{ width: "auto", padding: "10px 20px" }}>
              {loading ? "Salvando…" : editando ? "Salvar Alterações" : "Criar Cliente"}
            </button>
            <button type="button" className="button-secondary" onClick={() => navigate("/clientes")} disabled={loading} style={{ width: "auto", padding: "10px 20px" }}>
              Cancelar
            </button>
          </div>
        </form>
      </section>
    );
  }

  return (
    <div style={{ animation: "fadeIn 0.3s ease-in-out" }}>
      {confirmModal}
      {/* Título, subtítulo e trilha moram na faixa do painel; a âncora do tour fica. */}
      <header data-tour="clientes-cabecalho" />

      {semNenhum ? (
        <ConviteDeCriacao
          plena
          accent="#06b6d4"
          icone={<UserCirclePlus size={34} weight="duotone" />}
          titulo="Pronto para cadastrar seu primeiro cliente?"
          texto="Aqui ficam as pessoas que procuram imóvel com você — com o que cada uma quer, o histórico de contato e o cruzamento automático com o seu acervo."
          acaoLabel="Cadastrar cliente"
          onAcao={abrirCriar}
          tourId="clientes-novo"
        />
      ) : (
      <>
      {initialLoading ? <SkeletonStats count={4} /> : (
      <StatGrid>
        <StatCard label="Total" value={stats.total} accent="var(--accent)" icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /></svg>} />
        <StatCard label="Ativos" value={stats.ativos} accent="#10b981" icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>} />
        <StatCard label="Inativos" value={stats.inativos} accent="#94a3b8" icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><line x1="4.93" y1="4.93" x2="19.07" y2="19.07" /></svg>} />
        <StatCard label="Recebem divulgação" value={stats.divulgacao} accent="#25d366" icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 11 18-5v12L3 14v-3z" /><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" /></svg>} />
        <StatCard label="Aniversários no mês" value={stats.aniversariantes} accent="#f59e0b" icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8" /><path d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1" /><path d="M2 21h20" /><path d="M7 8v3M12 8v3M17 8v3M7 4h.01M12 4h.01M17 4h.01" /></svg>} />
      </StatGrid>
      )}

      <div className="lst-barra is-dupla">
        <SearchInput value={search} onChange={handleSearchChange} placeholder="Buscar por nome, CPF, e-mail ou telefone…" />
        <FilterTabs value={statusFilter} onChange={setStatusFilter} options={[
          { key: "all", label: "Todos" },
          { key: "active", label: "Ativos" },
          { key: "inactive", label: "Inativos" },
        ]} />
        <FiltrosDaLista ativos={[cidade, soDivulgacao, aniversario].filter(Boolean).length}>
        <SelectCustom size="sm" style={{ width: 170 }} value={cidade} onChange={setCidade} ariaLabel="Cidade"
          options={[{ value: "", label: "Todas as cidades" }, ...[...new Set([...clientes.map((c) => c.cidade), cidade].filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")).map((c) => ({ value: c, label: c }))]} />
        <button
          type="button"
          className={`btn-secundario${soDivulgacao ? " is-ativo" : ""}`}
          aria-pressed={soDivulgacao}
          onClick={() => setSoDivulgacao((v) => !v)}
          title="Mostrar apenas contatos que recebem divulgação"
        >
          <IconMegafone /> Recebem divulgação
        </button>
        <button type="button" className={`btn-secundario${aniversario ? " is-ativo" : ""}`} aria-pressed={aniversario} onClick={() => setAniversario((v) => !v)}>
          <Cake size={14} /> Aniversário no mês
        </button>
        </FiltrosDaLista>
        <div className="lst-barra__fim">
          <AcoesDoRelatorio session={session} chave="clientes" filtros={{
            busca: search, ativo: { active: "true", inactive: "false" }[statusFilter], divulgacao: soDivulgacao,
            cidade, aniversario: aniversario ? new Date().getMonth() + 1 : "",
          }} />
          <span data-tour="clientes-novo"><BtnNovo onClick={abrirCriar} label="Novo Cliente" /></span>
        </div>
      </div>

      {initialLoading ? (
        <SkeletonListRows count={5} />
      ) : visiveis.length === 0 ? (
        /* Aqui só resta o filtro que não achou: a coleção vazia já saiu por
           cima, trocando a tela inteira pelo convite. Ali EXISTE cadastro, e um
           convite a criar responderia outra pergunta. */
        <EmptyState mensagem="Nenhum cliente encontrado com estes filtros." />
      ) : (
        <TabelaDaLista
          colunas={[
            { key: "nome", titulo: "Cliente", valor: (c) => c.nome, celula: (c) => (
              <span className="lst-nome"><Avatar name={c.nome} size={34} /><span>{c.nome}{c.cpf ? <small>CPF {c.cpf}</small> : null}</span></span>
            ) },
            { key: "contato", titulo: "Contato", celula: (c) => {
              const whats = numeroDoWhatsApp(c.whatsapp || c.telefone);
              return (
                <span className="lst-chips">
                  {whats ? <Chip color="#25d366" href={`https://wa.me/${whats}`}><IconWhats /> {c.whatsapp || c.telefone}</Chip> : null}
                  {c.email ? <Chip color="#0ea5e9" href={`mailto:${c.email}`}><IconMail /> {c.email}</Chip> : null}
                  {!whats && !c.email ? "Sem contato" : null}
                </span>
              );
            } },
            { key: "cidade", titulo: "Cidade", valor: (c) => c.cidade, celula: (c) => [c.cidade, c.estado].filter(Boolean).join("/") || "—" },
            { key: "divulgacao", titulo: "Divulgação", valor: (c) => (c.aceitaDivulgacao ? 0 : 1), celula: (c) => (c.aceitaDivulgacao ? "Recebe" : "—") },
            { key: "ativo", titulo: "Situação", valor: (c) => (c.ativo ? 0 : 1), celula: (c) => <StatusPill active={c.ativo} /> },
            /* Fora do "⋮" de propósito: é o que liga o cliente ao acervo. */
            { key: "procura", titulo: "Procura", celula: (c) => (
              <button type="button" className="pfb__abrir" aria-expanded={perfisDe === c.id} onClick={() => setPerfisDe((atual) => (atual === c.id ? null : c.id))}>
                <IconAlvo /> {perfisDe === c.id ? "Fechar busca" : "O que procura"}
              </button>
            ) },
          ]}
          linhas={visiveis}
          nomeDaLinha={(c) => c.nome}
          inativa={(c) => !c.ativo}
          aoAbrir={abrirEditar}
          acoes={(c) => [
            { key: "editar", rotulo: "Editar", Icone: PencilSimple, aoClicar: () => abrirEditar(c) },
            { key: "agendar", rotulo: "Agendar visita", Icone: CalendarPlus, aoClicar: () => navigate("/agenda", { state: { novo: { clienteId: c.id, titulo: `Visita: ${c.nome}` } } }) },
            c.ativo
              ? { key: "desativar", rotulo: "Desativar", Icone: Prohibit, perigo: true, aoClicar: () => toggleAtivo(c) }
              : { key: "ativar", rotulo: "Reativar", Icone: CheckCircle, aoClicar: () => toggleAtivo(c) },
            /* Excluir só existe para quem já está inativo: desativar vira degrau
               obrigatório, e as duas ações nunca ficam lado a lado. */
            !c.ativo && podeExcluir() ? { key: "excluir", rotulo: "Excluir", Icone: Trash, perigo: true, aoClicar: () => excluir(c) } : null,
          ]}
          detalhe={(c) => (perfisDe === c.id ? <PerfisDeBusca cliente={c} tenantSlug={tenantSlug} tiposImovel={tiposImovel} showToast={showToast} /> : null)}
          porPagina={CLIENTES_POR_PAGINA}
          nome={["cliente", "clientes"]}
          volta={`${search}|${statusFilter}|${soDivulgacao}`}
        />
      )}
      </>
      )}
    </div>
  );
}
