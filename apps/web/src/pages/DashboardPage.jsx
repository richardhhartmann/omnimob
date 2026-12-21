import { useEffect, useRef, useState } from "react";
import { baseDaVitrine } from "../utils/enderecoVitrine";
import { useLocation, useNavigate, useOutletContext, useSearchParams } from "react-router-dom";
import {
  Buildings,
  SquaresFour,
  Users,
  UserCircle,
  UserSquare,
  Shield,
  GearSix,
  PencilSimple,
  ArrowSquareOut,
  ClockCounterClockwise, CalendarDots, Wallet,
} from "@phosphor-icons/react";
import { podeVerAgenda } from "../utils/agenda.js";
import { api } from "../api";
import { naHora } from "../utils/naHora.js";
import { PropertyManagement } from "../components/PropertyForm";
import { PropertyList } from "../components/PropertyList";
import { Paginacao } from "../components/Paginacao.jsx";
import { useValorAtrasado } from "../utils/useValorAtrasado.js";
import { uploadToCloudinary } from "../utils/uploadToCloudinary";
import { comMarcaDagua } from "../utils/marcaDagua";
import { GradeDeMenu } from "../components/GradeDeMenu.jsx";
import { ReescritaEmMassa } from "../components/ReescritaEmMassa";
import { IconeRelatorios } from "../utils/iconesRelatorios";

// ─── Landing page ─────────────────────────────────────────────────────────────

function KpiCard({ label, value, accent, icon, loading }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "18px 20px", borderRadius: "14px", border: "1px solid var(--linha-08, rgba(255,255,255,0.08))", background: "var(--sup-03, rgba(255,255,255,0.03))" }}>
      <div style={{ width: "40px", height: "40px", borderRadius: "10px", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: `color-mix(in srgb, ${accent} 13%, transparent)`, color: accent }}>
        {icon}
      </div>
      <div>
        <div style={{ fontSize: "22px", fontWeight: 700, lineHeight: 1, color: loading ? "var(--text-muted)" : "inherit" }}>
          {loading ? "—" : value}
        </div>
        <div style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "4px" }}>{label}</div>
      </div>
    </div>
  );
}

function HomePage({ session }) {
  const navigate = useNavigate();
  /* O menu dos três pontinhos do cartão "Gerenciar Imóveis" vem do
     `AdminLayout` pelo contexto do `<Outlet>` — é o mesmo que a barra lateral
     desenha no item de igual nome. */
  const menuDeImoveis = useOutletContext()?.menuDeImoveis;
  const cargo = session?.usuario?.cargo;
  const tenantSlug = session?.tenant?.slug;
  const primeiroNome = session?.usuario?.nome?.split(" ")[0] || "Usuário";

  const [kpis, setKpis] = useState(null);
  useEffect(() => {
    if (!tenantSlug) return;
    /* Só os contadores, que o servidor faz sobre a base inteira. Contar aqui
       somava apenas a página que tinha vindo. */
    Promise.all([
      cargo?.gerenciarImoveis
        ? api.listProperties(tenantSlug, { limit: 1, status: "ACTIVE" }).catch(() => null)
        : Promise.resolve(null),
      cargo?.verRelatorios
        ? api.listLeads(tenantSlug, { page: 1, limit: 1 }).catch(() => null)
        : Promise.resolve(null),
    ]).then(([imoveis, leads]) => {
      setKpis({
        activeProps: imoveis?.total ?? 0,
        totalLeads: leads?.total ?? 0,
        recentLeads: leads?.recentes ?? 0,
      });
    });
  }, [tenantSlug]);

  const showKpis = cargo?.gerenciarImoveis || cargo?.verRelatorios;

  const cards = [
    cargo?.gerenciarImoveis && {
      icon: <Buildings size={32} weight="duotone" />,
      title: "Gerenciar Imóveis",
      acao: "dashboard.imoveis",
      description: "Adicione um novo ativo ao portfólio da imobiliária.",
      onClick: () => navigate("/imoveis"),
      accent: "var(--accent)",
      /* Os três pontinhos no canto do cartão — os cadastros que ficaram pela
         metade. É o MESMO objeto que a barra lateral usa no item de igual nome:
         ele é montado no `AdminLayout` e desce pelo contexto do `<Outlet>`.
         Remontá-lo aqui daria duas listas de opções para o mesmo item, e elas
         divergiriam na primeira opção nova. */
      menu: menuDeImoveis,
    },
    cargo?.gerenciarImoveis && {
      icon: <SquaresFour size={32} weight="duotone" />,
      title: "Portfólio Ativo",
      acao: "dashboard.portfolio",
      description: "Visualize e gerencie os imóveis cadastrados.",
      onClick: () => navigate("/imoveis/portfolio"),
      accent: "var(--accent)",
    },
    /* Um atalho só para tudo que é acompanhamento — leads, relatório mensal,
       funil e comissões. Segue "Ver Relatórios": quem tem a permissão alcança a
       página inteira, e quem não tem não vê o atalho. */
    cargo?.verRelatorios && {
      icon: <IconeRelatorios size={32} weight="duotone" />,
      title: "Relatórios",
      acao: "dashboard.relatorios",
      description: "Leads, relatório mensal, funil de vendas e comissões.",
      onClick: () => navigate("/relatorios"),
      accent: "#10b981",
    },
    cargo?.gerenciarClientes && {
      icon: <UserCircle size={32} weight="duotone" />,
      title: "Clientes",
      acao: "dashboard.clientes",
      description: "Gerencie os clientes cadastrados na imobiliária.",
      onClick: () => navigate("/clientes"),
      accent: "#06b6d4",
    },
    podeVerAgenda(cargo) && {
      icon: <CalendarDots size={32} weight="duotone" />,
      title: "Agenda",
      description: "Visitas, reuniões e vistorias da equipe.",
      onClick: () => navigate("/agenda"),
      accent: "#0ea5e9",
    },
    cargo?.gerenciarFinanceiro && {
      icon: <Wallet size={32} weight="duotone" />,
      title: "Financeiro",
      description: "Contas a pagar e a receber, mês a mês.",
      onClick: () => navigate("/financeiro"),
      accent: "#22c55e",
    },
    cargo?.gerenciarUsuarios && {
      icon: <UserSquare size={32} weight="duotone" />,
      title: "Usuários",
      acao: "dashboard.usuarios",
      description: "Gerencie os membros e acessos da equipe.",
      onClick: () => navigate("/usuarios"),
      accent: "#f59e0b",
    },
    cargo?.gerenciarCargos && {
      icon: <Shield size={32} weight="duotone" />,
      title: "Cargos",
      acao: "dashboard.cargos",
      description: "Gerencie os cargos e permissões da equipe.",
      onClick: () => navigate("/cargos"),
      accent: "#e04212",
    },
    cargo?.verAuditoria && {
      icon: <ClockCounterClockwise size={32} weight="duotone" />,
      title: "Registro de atividade",
      acao: "dashboard.auditoria",
      description: "Quem criou, alterou ou excluiu o quê, e quando.",
      onClick: () => navigate("/auditoria"),
      accent: "#a78bfa",
    },
    cargo?.verConfiguracoes && {
      icon: <GearSix size={32} weight="duotone" />,
      title: "Configurações",
      acao: "dashboard.config",
      description: "Dados legais, contato, endereço e identidade visual.",
      onClick: () => navigate("/configuracoes"),
      accent: "#64748b",
    },
    cargo?.editarPagina && {
      icon: <PencilSimple size={32} weight="duotone" />,
      title: "Editar Página",
      description: "Personalize a página pública da imobiliária.",
      onClick: () => navigate(`/vitrine/${tenantSlug}/editar`),
      accent: "#8b5cf6",
    },
    {
      icon: <ArrowSquareOut size={32} weight="duotone" />,
      title: "Ver Página",
      description: "Veja sua página pública como um cliente veria.",
      // Endereço público de verdade: domínio da imobiliária quando existe.
      onClick: () => window.open(baseDaVitrine(session?.tenant), "_blank"),
      accent: "#475569",
    },
  ].filter(Boolean);

  return (
    <div style={{ animation: "fadeIn 0.4s ease-out" }}>
      <GradeDeMenu
        cards={cards}
        tourId="inicio-atalhos"
        tourCabecalho="inicio-saudacao"
        titulo="Dashboard"
        subtitulo={`Acesse as opções liberadas para o seu cargo, ${primeiroNome}.`}
      />
    </div>
  );
}

// ─── Lista de imóveis ─────────────────────────────────────────────────────────

const FILTROS_DE_IMOVEL = { busca: "", tipo: "", cidade: "", precoMin: "", precoMax: "", quartos: "" };
const IMOVEIS_POR_PAGINA = 24;

export function ImovelListPage({ session }) {
  const navigate = useNavigate();
  const ctx = useOutletContext();
  const showToast = ctx?.showToast;
  const tenantSlug = session?.tenant?.slug || "";
  const [properties, setProperties] = useState([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [filtros, setFiltros] = useState(FILTROS_DE_IMOVEL);
  const [opcoes, setOpcoes] = useState({ cidades: [], tipos: [] });
  const filtrosAplicados = useValorAtrasado(filtros);
  const filtrando = Object.values(filtros).some(Boolean);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  /* A última consulta feita. Digitar rápido põe duas no ar, e sem esta marca a
     mais lenta — a mais velha — podia chegar por último e vencer. */
  const consulta = useRef(0);
  /* Só a PRIMEIRA carga avisa quantos imóveis vieram. `loadProperties` também
     roda depois de excluir, ativar e reescrever em massa — e essas ações já têm
     o toast delas. Sem esta trava, cada exclusão daria dois avisos seguidos: o
     da exclusão e um "12 imóveis carregados" logo atrás. */
  const jaContou = useRef(false);

  async function loadProperties(emSilencio = false) {
    if (!tenantSlug) { setProperties([]); setLoading(false); return; }
    const minha = (consulta.current += 1);
    if (!emSilencio) setLoading(true);
    setError("");
    try {
      const result = await api.listProperties(tenantSlug, { page: pagina, limit: IMOVEIS_POR_PAGINA, ...filtrosAplicados });
      if (minha !== consulta.current) return;
      /* Excluir o único imóvel da última página deixaria a tela vazia num
         número de página que não existe mais. */
      if (result.properties.length === 0 && pagina > 1) { setPagina(Math.max(1, Math.ceil(result.total / IMOVEIS_POR_PAGINA))); return; }
      setProperties(result.properties);
      setTotal(result.total);
      if (!jaContou.current) {
        jaContou.current = true;
        const n = result.total;
        showToast?.(
          n === 0 ? "Nenhum imóvel cadastrado ainda."
          : n === 1 ? "1 imóvel carregado."
          : `${n} imóveis no acervo.`,
        );
      }
    } catch (err) {
      if (minha !== consulta.current) return;
      setError(err.message);
      showToast?.(err.message, "error");
    } finally {
      if (minha === consulta.current) setLoading(false);
    }
  }

  useEffect(() => { loadProperties(); }, [tenantSlug, pagina, filtrosAplicados]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!tenantSlug) return;
    api.filtrosDeImovel(tenantSlug).then(setOpcoes).catch(() => {});
  }, [tenantSlug]);

  function mudarFiltro(campo, valor) {
    setFiltros((f) => ({ ...f, [campo]: valor }));
    setPagina(1);
  }

  async function handleDelete(propertyId, canais = []) {
    setError("");
    try {
      const r = await naHora(setProperties, propertyId, null, () => api.deleteProperty(tenantSlug, propertyId, canais));
      loadProperties(true);

      /* O imóvel foi apagado mesmo que algum canal tenha falhado — a mensagem
         precisa dizer as duas coisas. Um "excluído com sucesso" seco esconderia
         que ficou anúncio no ar em algum lugar. */
      const falhou = (r?.canais || []).filter((c) => !c.ok);
      if (falhou.length) {
        showToast?.(`Imóvel excluído, mas não consegui remover em: ${falhou.map((c) => c.canal).join(", ")}. ${falhou[0].erro || ""}`, "error");
      } else {
        showToast?.("Imóvel excluído com sucesso.");
      }
    } catch (err) {
      setError(err.message);
      showToast?.(err.message, "error");
    }
  }

  async function handleToggleStatus(propertyId, nextStatus) {
    setError("");
    try {
      await naHora(setProperties, propertyId, { status: nextStatus }, () => api.updateProperty(tenantSlug, propertyId, { status: nextStatus }));
      loadProperties(true);
      showToast?.(nextStatus === "ACTIVE" ? "Imóvel ativado." : "Imóvel desativado.");
    } catch (err) {
      setError(err.message);
      showToast?.(err.message, "error");
    }
  }

  function handleStartEdit(property) {
    navigate("/imoveis/editar", { state: { editingProperty: property } });
  }

  return (
    <>
      {error ? <div className="error">{error}</div> : null}

      {/* Só no Premium — o componente devolve null nos outros planos. Fica
          acima da lista porque age sobre ela, e não sobre um imóvel. */}
      {properties.length > 0 ? (
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "14px" }}>
          <ReescritaEmMassa
            session={session}
            properties={properties}
            aoConcluir={(salvos) => {
              loadProperties();
              showToast?.(
                salvos === 1 ? "1 descrição reescrita." : `${salvos} descrições reescritas.`,
              );
            }}
          />
        </div>
      ) : null}

      <PropertyList
        properties={properties}
        onDelete={handleDelete}
        onToggleStatus={handleToggleStatus}
        onEdit={handleStartEdit}
        onPublishSuccess={loadProperties}
        disabled={!tenantSlug || loading}
        loading={loading && properties.length === 0}
        total={total}
        filtros={filtros}
        filtrando={filtrando}
        opcoes={opcoes}
        onFiltrar={mudarFiltro}
      />
      <Paginacao pagina={pagina} porPagina={IMOVEIS_POR_PAGINA} total={total} aoMudar={setPagina} nome="imóveis" disabled={loading} />
    </>
  );
}

// ─── Formulário de imóvel (criar / editar) ────────────────────────────────────

export function ImovelFormPage({ session }) {
  const { state, pathname } = useLocation();
  const navigate = useNavigate();
  const ctx = useOutletContext();
  const showToast = ctx?.showToast;
  const tenantSlug = session?.tenant?.slug || "";
  const editingProperty = state?.editingProperty || null;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // /imoveis/editar exige um imóvel no state. Sem ele (ex.: refresh da página),
  // volta para o portfólio em vez de mostrar o menu de "novo imóvel".
  useEffect(() => {
    if (pathname === "/imoveis/editar" && !editingProperty) {
      navigate("/imoveis/portfolio", { replace: true });
    }
  }, [pathname, editingProperty, navigate]);

  /* `relatar` é o repórter de progresso da tela cheia de publicação. As etapas
     aqui são as de VERDADE — nada de temporizador fingindo avanço. Ele chega
     opcional para esta função continuar servindo a quem não desenha nada. */
  async function handleSubmit(payload, relatar = () => {}) {
    if (!tenantSlug) return null;
    setLoading(true);
    setError("");
    try {
      const { imageFiles = [], imageIs360 = [], ...propertyPayload } = payload;
      let targetPropertyId = null;

      relatar({ etapa: "salvando" });
      if (editingProperty?.id) {
        const updated = await api.updateProperty(tenantSlug, editingProperty.id, propertyPayload);
        targetPropertyId = updated.id;
        showToast?.("Imóvel atualizado com sucesso!");
        navigate("/imoveis/portfolio");
      } else {
        const created = await api.createProperty(tenantSlug, propertyPayload);
        targetPropertyId = created.id;
        showToast?.("Imóvel criado com sucesso!");
      }

      if (targetPropertyId && imageFiles.length > 0) {
        /* A marca d'água entra AQUI, entre escolher a foto e enviá-la — e não
           no formulário, nem na entrega.

           No formulário seria cedo: a marcação de 360° pode ser trocada à mão
           depois de a foto entrar na lista, e uma panorâmica já marcada teria
           de ser desmarcada. Na entrega seria tarde: a foto ficaria limpa no
           Cloudinary e a marca valeria só enquanto a URL carregasse a
           transformação.

           Aqui o `imageIs360` já é definitivo e o arquivo que sobe é o final —
           o mesmo que a vitrine, a página do imóvel e as redes sociais vão
           servir, porque as três leem a mesma URL guardada. */
        const logoUrl = session?.tenant?.logoUrl || "";
        // Preferências da imobiliária, definidas em Configurações › Aparência.
        const marcaAtiva = session?.tenant?.marcaDaguaAtiva !== false;
        const marcaOpacidade = session?.tenant?.marcaDaguaOpacidade;
        relatar({ etapa: "fotos", feito: 0, total: imageFiles.length });
        for (let i = 0; i < imageFiles.length; i++) {
          const arquivo = await comMarcaDagua(imageFiles[i], logoUrl, {
            ehPanoramica: Boolean(imageIs360[i]),
            ativa: marcaAtiva,
            opacidade: marcaOpacidade,
          });
          const uploaded = await uploadToCloudinary(arquivo);
          await api.addPropertyImage(tenantSlug, targetPropertyId, { ...uploaded, is360: Boolean(imageIs360[i]) });
          /* Contado DEPOIS de registrar a imagem, não depois de subir: é o
             registro que a torna visível no imóvel. */
          relatar({ etapa: "fotos", feito: i + 1, total: imageFiles.length });
        }
      }

      /* ── O cadastro terminou: o que for automático sai agora ────────────
         Depois das fotos, e não na criação. O servidor disparava no
         `create` e o imóvel ainda não tinha imagem nenhuma — o Facebook
         publicava só texto e o Instagram recusava.

         Falha em silêncio: o imóvel está salvo e as fotos subiram. Publicação
         que não saiu vira registro para a tela de divulgação mostrar; não
         pode virar erro de cadastro. */
      if (targetPropertyId) {
        relatar({ etapa: "divulgando" });
        await api.publicarAutomatico(tenantSlug, targetPropertyId).catch(() => {});
      }

      return targetPropertyId ? { id: targetPropertyId } : null;
    } catch (err) {
      setError(err.message);
      showToast?.(err.message, "error");
      return null;
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {error ? <div className="error">{error}</div> : null}
      <PropertyManagement
        onSubmitProperty={handleSubmit}
        disabled={!tenantSlug || loading}
        initialData={editingProperty}
        logoUrl={session?.tenant?.logoUrl || ""}
      />
    </>
  );
}

// ─── Dashboard principal ──────────────────────────────────────────────────────

export function DashboardPage({ session }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Redireciona URLs legadas com ?tab= para as rotas novas
  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab === "create") navigate("/imoveis/novo", { replace: true });
    else if (tab === "list") navigate("/imoveis/portfolio", { replace: true });
  }, []);

  return <HomePage session={session} />;
}
