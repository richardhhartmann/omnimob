import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useOutletContext, useSearchParams } from "react-router-dom";
import { ArrowSquareOut, WarningCircle, Handshake } from "@phosphor-icons/react";
import { api } from "../../api";
import { PageHeader, SearchInput, FilterTabs, FiltrosDaLista, EmptyState, Chip } from "../../components/adminUi";
import { BtnNovo } from "../../components/ActionIcons";
import { ConviteDeCriacao } from "../../components/ConviteDeCriacao";
import { TabelaDaLista } from "../../components/Lista.jsx";
import { SelectCustom } from "../../components/SelectCustom.jsx";
import { CANAIS_FLOW, ESTAGIOS_FLOW, ESTAGIO_PERDIDO, donoDoNegocio, estagioInfo, opcoesDeResponsavel, reais, desdeQuando, canalRotulo } from "../../utils/flow";
import { contemBusca } from "../../utils/mencoes.js";
import { SkeletonTabela } from "../../components/Skeleton";

/* ────────────────────────────────────────────────────────────────────────────
   TODOS OS NEGÓCIOS — a lista, quando o funil não serve.

   O funil responde "como está o pipeline"; esta tela responde "cadê aquele
   negócio". São perguntas diferentes e por isso são duas telas: uma lista
   ordenável com filtros dentro de um kanban seria as duas coisas pela metade.

   Ela é também o destino de `?parados=1`, o link do alerta da tela inicial —
   e é por isso que os filtros vêm da URL e não de estado local: o alerta
   precisa poder apontar para um recorte específico, e a pessoa precisa poder
   compartilhar esse link com o colega.
   ──────────────────────────────────────────────────────────────────────────── */

const ultimoContato = (n) => n.ultimoContatoEm || n.createdAt;
const ordemDoEstagio = (chave) => [...ESTAGIOS_FLOW, ESTAGIO_PERDIDO].findIndex((e) => e.key === chave);

export function NegociosPage({ session }) {
  const tenantSlug = session?.tenant?.slug;
  const navigate = useNavigate();
  const showToast = useOutletContext()?.showToast;
  const [params, setParams] = useSearchParams();

  const estagio = params.get("estagio") || "";
  const parados = params.get("parados") === "1";
  const escopo = params.get("responsavel") || "";

  const [negocios, setNegocios] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [falhou, setFalhou] = useState(false); // sem resposta não dá para dizer que está vazio
  const [busca, setBusca] = useState("");
  const [dono, setDono] = useState("");
  const [canal, setCanal] = useState("");

  const carregar = useCallback(() => {
    if (!tenantSlug) return;
    setCarregando(true);
    api.listarNegocios(tenantSlug, { estagio, parados: parados ? "1" : "", responsavel: escopo })
      .then((r) => { setNegocios(r.negocios || []); setFalhou(false); })
      .catch((e) => { setFalhou(true); showToast?.(e.message || "Não consegui carregar.", "error"); })
      .finally(() => setCarregando(false));
  }, [tenantSlug, estagio, parados, escopo]);

  useEffect(() => { carregar(); }, [carregar]);

  function trocarParam(chave, valor) {
    const p = new URLSearchParams(params);
    if (valor) p.set(chave, valor); else p.delete(chave);
    setParams(p, { replace: true });
  }

  const visiveis = useMemo(() => negocios.filter((n) =>
    (!dono || donoDoNegocio(n) === dono) && (!canal || n.canal === canal)
    && contemBusca(busca, [n.titulo, n.comprador?.nome, n.property?.title, n.codigo])), [negocios, busca, dono, canal]);

  /* ── A COLEÇÃO VAZIA É OUTRA CONVERSA QUE O FILTRO VAZIO ──────────────────
     Só o primeiro merece um convite a criar; o segundo é uma pergunta que a
     pessoa fez e que não teve resposta, e oferecer "crie o primeiro" ali seria
     responder outra coisa. Mesma distinção de Clientes e Usuários.

     `estagio`, `parados` e `escopo` vêm da URL, então o recorte pode chegar
     pronto de um link — e um negócio existente escondido por ele NÃO é uma
     carteira vazia. */
  const temRecorte = Boolean(busca || estagio || parados || escopo || dono || canal);
  const semNenhum = !carregando && !falhou && negocios.length === 0 && !temRecorte;

  const opcoesEstagio = [
    { key: "", label: "Todos" },
    ...[...ESTAGIOS_FLOW, ESTAGIO_PERDIDO].map((e) => ({ key: e.key, label: e.rotulo })),
  ];

  return (
    <div data-tour="flow-negocios">
      <PageHeader
        title={parados ? "Negócios parados" : "Todos os negócios"}
        subtitle={
          parados
            ? "Sem nenhum registro de contato nos últimos dias. Um deles ainda pode ser salvo com uma ligação."
            : "A carteira inteira, com busca e filtro. Para trabalhar por etapa, use o funil."
        }
      />

      {semNenhum ? (
        <ConviteDeCriacao
          plena
          accent="#ec0b5b"
          icone={<Handshake size={34} weight="duotone" />}
          titulo="Pronto para abrir seu primeiro negócio?"
          texto="Aqui fica a carteira inteira, com busca e filtro. Os negócios chegam sozinhos pelas fontes de captação — e você abre à mão o que vem por indicação, telefone ou conversa de corredor."
          acaoLabel="Abrir negócio"
          onAcao={() => navigate("/flow/negocios/novo")}
          tourId="flow-negocios-novo"
        />
      ) : (
      <>

      <div className="lst-barra">
        <SearchInput value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por código, título, cliente ou imóvel…" />
        <FilterTabs value={escopo} onChange={(v) => trocarParam("responsavel", v)}
          options={[{ key: "", label: "Da casa" }, { key: "meus", label: "Meus" }]} />
        <FiltrosDaLista ativos={[dono, canal].filter(Boolean).length}>
          <SelectCustom size="sm" style={{ width: 180 }} value={dono} options={opcoesDeResponsavel(negocios)} onChange={setDono} ariaLabel="Responsável" />
          <SelectCustom size="sm" style={{ width: 160 }} value={canal} options={[{ value: "", label: "Toda origem" }, ...CANAIS_FLOW.map((c) => ({ value: c.key, label: c.rotulo }))]} onChange={setCanal} ariaLabel="Origem" />
        </FiltrosDaLista>
        <button
          type="button"
          className={`flow-chip-filtro${parados ? " is-on" : ""}`}
          onClick={() => trocarParam("parados", parados ? "" : "1")}
        >
          <WarningCircle size={13} weight="fill" /> Só os parados
        </button>
        <div className="lst-barra__fim"><BtnNovo onClick={() => navigate("/flow/negocios/novo")} label="Novo negócio" /></div>
      </div>

      <div className="flow-filtro-estagios">
        {opcoesEstagio.map((o) => (
          <button
            key={o.key || "todos"}
            type="button"
            className={`flow-chip-estagio${estagio === o.key ? " is-on" : ""}`}
            style={o.key ? { "--cor": estagioInfo(o.key).cor } : undefined}
            onClick={() => trocarParam("estagio", o.key)}
          >
            {o.label}
          </button>
        ))}
      </div>

      {carregando ? (
        <SkeletonTabela />
      ) : falhou ? (
        <EmptyState mensagem="Os negócios não carregaram." acaoLabel="Tentar de novo" onAcao={carregar} />
      ) : visiveis.length === 0 ? (
        /* Só o recorte que não achou: a carteira vazia já saiu por cima. */
        <EmptyState
          mensagem="Nenhum negócio bate com este recorte."
        />
      ) : (
        <TabelaDaLista
          colunas={[
            { key: "negocio", titulo: "Negócio", valor: (n) => n.codigo, celula: (n) => <span><strong>#{n.codigo}</strong><small>{n.titulo}</small></span> },
            { key: "etapa", titulo: "Etapa", valor: (n) => ordemDoEstagio(n.estagio), celula: (n) => <Chip color={estagioInfo(n.estagio).cor}>{estagioInfo(n.estagio).rotulo}</Chip> },
            { key: "imovel", titulo: "Imóvel", valor: (n) => n.property?.title, celula: (n) => <span>{n.property?.title || "—"}{n.property?.city ? <small>{n.property.city}</small> : null}</span> },
            { key: "valor", titulo: "Valor", n: true, valor: (n) => Number(n.valorFechado ?? n.valorProposta) || null, celula: (n) => reais(n.valorFechado ?? n.valorProposta) },
            { key: "responsavel", titulo: "Responsável", valor: (n) => n.responsavel?.nome, celula: (n) => n.responsavel?.nome || "sem dono" },
            { key: "contato", titulo: "Último contato", valor: (n) => new Date(ultimoContato(n)).getTime(), celula: (n) => {
              const dias = Math.floor((Date.now() - new Date(ultimoContato(n)).getTime()) / 86400000);
              const parado = dias >= 5 && !["GANHO", "PERDIDO"].includes(n.estagio);
              return <span className={parado ? "lst-alerta" : undefined}>{desdeQuando(ultimoContato(n))}<small>{canalRotulo(n.canal)}</small></span>;
            } },
          ]}
          linhas={visiveis}
          nomeDaLinha={(n) => `#${n.codigo}`}
          aoAbrir={(n) => navigate(`/flow/negocios/${n.id}`)}
          acoes={(n) => [{ key: "abrir", rotulo: "Abrir negócio", Icone: ArrowSquareOut, aoClicar: () => navigate(`/flow/negocios/${n.id}`) }]}
          porPagina={50}
          nome={["negócio", "negócios"]}
          volta={`${busca}|${dono}|${canal}|${params}`}
        />
      )}
      </>
      )}
    </div>
  );
}
