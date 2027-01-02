import { useCallback, useEffect, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { ArrowSquareOut, ArrowsClockwise } from "@phosphor-icons/react";
import { api } from "../../api";
import { PageHeader, EmptyState, Chip, SearchInput } from "../../components/adminUi";
import { TabelaDaLista } from "../../components/Lista.jsx";
import { STATUS_CONTRATO, dataCurta, desdeQuando } from "../../utils/flow";
import { contemBusca } from "../../utils/mencoes.js";
import { AvisoDePlanoFlow } from "../../components/flow/AvisoDePlanoFlow.jsx";
import { SkeletonTabela } from "../../components/Skeleton";

/* ────────────────────────────────────────────────────────────────────────────
   TODOS OS CONTRATOS — a visão de quem cobra assinatura.

   O contrato é editado DENTRO do negócio (ver `PainelDeContrato`), porque lá
   ele tem contexto: as partes, o imóvel, o que falta validar. Esta tela existe
   para a pergunta oposta, que é feita uma vez por dia e não por negócio: "o que
   está esperando alguém assinar?".

   Por isso ela abre filtrada em ENVIADO e PARCIAL. Abrir em "todos" faria os
   contratos assinados — que são a maioria com o tempo — empurrarem para baixo
   os três que precisam de um telefonema hoje.
   ──────────────────────────────────────────────────────────────────────────── */

const FILTROS = [
  { key: "abertos", rotulo: "Aguardando" },
  { key: "ASSINADO", rotulo: "Assinados" },
  { key: "RASCUNHO", rotulo: "Rascunhos" },
  { key: "", rotulo: "Todos" },
];

const situacao = (c) => STATUS_CONTRATO[c.status] || { rotulo: c.status, cor: "#64748b" };

export function ContratosPage({ session }) {
  const tenantSlug = session?.tenant?.slug;
  const navigate = useNavigate();
  const showToast = useOutletContext()?.showToast;

  const [contratos, setContratos] = useState([]);
  const [configurado, setConfigurado] = useState(true);
  const [carregando, setCarregando] = useState(true);
  const [filtro, setFiltro] = useState("abertos");
  const [busca, setBusca] = useState("");

  const carregar = useCallback(() => {
    if (!tenantSlug) return;
    setCarregando(true);
    /* "abertos" é dois status, e a API filtra por um. Buscar tudo e filtrar
       aqui é o certo enquanto a lista cabe numa página — e ela cabe: o teto do
       servidor é 300. Um parâmetro `status=ENVIADO,PARCIAL` seria uma sintaxe
       nova na API por causa de um filtro de tela. */
    api.listarContratos(tenantSlug, { status: filtro === "abertos" ? "" : filtro })
      .then((r) => {
        const lista = r.contratos || [];
        setContratos(filtro === "abertos"
          ? lista.filter((c) => c.status === "ENVIADO" || c.status === "PARCIAL")
          : lista);
        setConfigurado(r.configurado);
      })
      .catch((e) => showToast?.(e.message || "Não consegui carregar.", "error"))
      .finally(() => setCarregando(false));
  }, [tenantSlug, filtro]);

  useEffect(() => { carregar(); }, [carregar]);

  async function sincronizar(c) {
    try {
      await api.sincronizarContrato(tenantSlug, c.id);
      showToast?.("Situação atualizada na fonte.");
      carregar();
    } catch (e) {
      showToast?.(e.message || "Não consegui falar com o provedor.", "error");
    }
  }

  const visiveis = contratos.filter((c) => contemBusca(busca, [c.titulo, c.negocio?.codigo, c.negocio?.titulo, c.negocio?.property?.title, ...(c.signatarios || []).map((s) => s.nome)]));

  return (
    <div data-tour="flow-contratos">
      <PageHeader
        title="Contratos"
        subtitle="O que está esperando assinatura. Para gerar ou editar, abra o negócio — é lá que o contrato tem contexto."
      />

      <AvisoDePlanoFlow
        recursos={{ assinaturaDigital: true, captacaoWebhook: true, assinaturaPronta: configurado }}
        plano={session?.tenant?.plano}
        compacto
      />

      <div className="lst-barra">
        <SearchInput value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por contrato, negócio, imóvel ou quem assina…" />
      </div>
      <div className="flow-filtro-estagios" style={{ marginBottom: 16 }}>
        {FILTROS.map((f) => (
          <button
            key={f.key || "todos"}
            type="button"
            className={`flow-chip-estagio${filtro === f.key ? " is-on" : ""}`}
            onClick={() => setFiltro(f.key)}
          >
            {f.rotulo}
          </button>
        ))}
      </div>

      {carregando ? (
        <SkeletonTabela />
      ) : visiveis.length === 0 ? (
        <EmptyState
          mensagem={
            busca ? "Nenhum contrato encontrado com esta busca." : filtro === "abertos"
              ? "Nenhum contrato esperando assinatura no momento."
              : "Nenhum contrato neste recorte."
          }
        />
      ) : (
        <TabelaDaLista
          colunas={[
            { key: "titulo", titulo: "Contrato", valor: (c) => c.titulo, celula: (c) => <span><strong>{c.titulo}</strong>{c.ultimoErro ? <small className="lst-alerta">{c.ultimoErro}</small> : null}</span> },
            { key: "negocio", titulo: "Negócio", valor: (c) => c.negocio?.codigo, celula: (c) => <span>#{c.negocio?.codigo}<small>{c.negocio?.property?.title || c.negocio?.titulo}</small></span> },
            { key: "status", titulo: "Situação", valor: (c) => situacao(c).rotulo, celula: (c) => <Chip color={situacao(c).cor}>{situacao(c).rotulo}</Chip> },
            { key: "assinaturas", titulo: "Assinaturas", celula: (c) => {
              const quem = c.signatarios || [];
              return quem.length ? `${quem.filter((x) => x.status === "ASSINADO").length} de ${quem.length}` : "—";
            } },
            { key: "enviado", titulo: "Enviado", valor: (c) => (c.enviadoEm ? new Date(c.enviadoEm).getTime() : null), celula: (c) => (
              c.enviadoEm ? <span>{dataCurta(c.enviadoEm)}{c.status !== "ASSINADO" ? <small>{desdeQuando(c.enviadoEm)}</small> : null}</span> : "—"
            ) },
          ]}
          linhas={visiveis}
          nomeDaLinha={(c) => c.titulo}
          aoAbrir={(c) => navigate(`/flow/negocios/${c.negocioId}`)}
          acoes={(c) => [
            { key: "abrir", rotulo: "Abrir negócio", Icone: ArrowSquareOut, aoClicar: () => navigate(`/flow/negocios/${c.negocioId}`) },
            c.documentoExterno ? { key: "situacao", rotulo: "Atualizar situação", detalhe: "Pergunta ao provedor como está agora", Icone: ArrowsClockwise, aoClicar: () => sincronizar(c) } : null,
          ]}
          porPagina={50}
          nome={["contrato", "contratos"]}
          volta={`${filtro}|${busca}`}
        />
      )}
    </div>
  );
}
