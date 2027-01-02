import { useCallback, useEffect, useState } from "react";
import { PencilSimple, Plus, Trash } from "@phosphor-icons/react";
import { api } from "../api";
import { podeExcluir } from "../session";
import { naHora } from "../utils/naHora.js";
import { TIPOS_CONTRATO } from "../utils/tiposContrato.js";
import { FilterTabs } from "./adminUi.jsx";
import { MenuDeCanto } from "./MenuDeCanto.jsx";
import { Modal } from "./Modal.jsx";
import { SelectCustom } from "./SelectCustom.jsx";

/* Os catálogos do cadastro de imóvel que a imobiliária edita: tipos de contrato,
   campos de área e grupos de atributos. Criar, editar e excluir moram em
   `useItensDoCatalogo`, porque a mesma janela abre daqui, da grade de áreas do
   tipo de imóvel e do cabeçalho do grupo na lista de atributos. */

const CATALOGOS = {
  CONTRATO: {
    lista: "contratos", aba: "Tipos de contrato", novo: "Novo tipo de contrato", editar: "Editar tipo de contrato", exemplo: "Temporada, Lançamento…",
    texto: "Os marcados aparecem no cadastro do imóvel. Cada um entra nos portais como venda, locação, permuta ou built to suit.",
    uso: (n) => `${n} ${n === 1 ? "imóvel" : "imóveis"}`,
    excluir: (i) => `Excluir o tipo de contrato "${i.nome}"?`,
  },
  AREA: {
    lista: "areas", aba: "Campos de área", novo: "Novo campo de área", editar: "Editar campo de área", exemplo: "Área da varanda, Área do lote…",
    texto: "As metragens que o cadastro pode pedir. Quais delas cada imóvel usa, você escolhe no tipo de imóvel.",
    uso: (n) => `${n} ${n === 1 ? "tipo de imóvel" : "tipos de imóvel"}`,
    excluir: (i) => `Excluir o campo "${i.nome}"?\n\nEle sai dos tipos de imóvel que o usam, e a metragem já preenchida deixa de aparecer na página do imóvel.`,
  },
  GRUPO: {
    lista: "grupos", aba: "Grupos de atributos", novo: "Novo grupo", editar: "Editar grupo", exemplo: "Lazer, Segurança…",
    texto: "Juntam os atributos parecidos no cadastro e na página do imóvel.",
    uso: (n) => `${n} ${n === 1 ? "atributo" : "atributos"}`,
    excluir: (i) => `Excluir o grupo "${i.nome}"?\n\n${i.emUso ? "Os atributos dele continuam, sem grupo." : "Nenhum atributo está nele."}`,
  },
};

const CORES = ["#10b981", "#6366f1", "#d4af37", "#f472b6", "#0ea5e9", "#f97316", "#ef4444", "#94a3b8"];
const BASES = TIPOS_CONTRATO.map((t) => ({ value: t.key, label: t.label, description: t.descricao }));

/**
 * Os três catálogos e as ações sobre eles.
 *
 * @param {Function} [aoMudar] o que mais recarregar: renomear um grupo ou excluir uma
 *   área mexe nos tipos de imóvel também.
 */
export function useItensDoCatalogo({ tenantSlug, confirm, showToast, aoMudar }) {
  const [catalogos, setCatalogos] = useState(null); // null = carregando
  const [erro, setErro] = useState("");
  const [aberto, setAberto] = useState(null); // { tipo, item }

  const carregar = useCallback(
    () => api.catalogosDoImovel(tenantSlug).then((c) => { setCatalogos(c); setErro(""); }).catch((e) => setErro(e.message)),
    [tenantSlug],
  );
  useEffect(() => { if (tenantSlug) carregar(); }, [tenantSlug, carregar]);
  const recarregar = () => Promise.all([carregar(), aoMudar?.()]);

  async function excluir(tipo, item) {
    if (!await confirm(CATALOGOS[tipo].excluir(item), "Excluir")) return;
    try {
      await api.excluirDoCatalogo(tenantSlug, item.id);
      showToast?.(`"${item.nome}" excluído.`);
      await recarregar();
    } catch (e) { showToast?.(e.message, "error"); }
  }

  const marcar = (item, ativo) => naHora(
    (mudar) => setCatalogos((c) => ({ ...c, contratos: mudar(c.contratos) })),
    item.id, { ativo }, () => api.salvarNoCatalogo(tenantSlug, item.id, { ativo }),
  ).catch((e) => showToast?.(e.message, "error"));

  const abrir = (tipo, item = null) => setAberto({ tipo, item });
  return {
    catalogos, erro, abrir, marcar, recarregar,
    acoes: (tipo, item) => [
      { key: "editar", rotulo: "Editar", Icone: PencilSimple, aoClicar: () => abrir(tipo, item) },
      podeExcluir() ? { key: "excluir", rotulo: "Excluir", Icone: Trash, perigo: true, aoClicar: () => excluir(tipo, item) } : null,
    ],
    modal: aberto ? (
      <EditorDoItem {...aberto} tenantSlug={tenantSlug} aoFechar={() => setAberto(null)}
        aoSalvar={async (nome) => {
          showToast?.(aberto.item ? `"${nome}" atualizado.` : `"${nome}" criado.`);
          setAberto(null);
          await recarregar();
        }} />
    ) : null,
  };
}

function EditorDoItem({ tipo, item, tenantSlug, aoFechar, aoSalvar }) {
  const c = CATALOGOS[tipo];
  const [f, setF] = useState({ nome: "", descricao: "", cor: CORES[4], base: "VENDA", ...item, ...(item && !item.cor ? { cor: CORES[7] } : {}) });
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const mudar = (campo, valor) => setF((v) => ({ ...v, [campo]: valor }));

  async function enviar(e) {
    e.preventDefault();
    setOcupado(true);
    setErro("");
    const corpo = { nome: f.nome, ...(tipo === "CONTRATO" ? { descricao: f.descricao, cor: f.cor, base: f.base } : {}) };
    try {
      if (item) await api.salvarNoCatalogo(tenantSlug, item.id, corpo);
      else await api.criarNoCatalogo(tenantSlug, { tipo, ...corpo });
      await aoSalvar(f.nome.trim());
    } catch (e2) {
      setErro(e2.message);
      setOcupado(false);
    }
  }

  return (
    <Modal aoFechar={aoFechar} ocupado={ocupado} largura={460} titulo={item ? c.editar : c.novo}
      acoes={<button type="submit" form="form-catalogo" className="btn-principal" disabled={ocupado || !f.nome.trim()}>{item ? "Salvar" : "Criar"}</button>}>
      <form id="form-catalogo" className="form-linhas" onSubmit={enviar}>
        {erro ? <div className="error" role="alert">{erro}</div> : null}
        <label>Nome
          <input autoFocus required maxLength={60} placeholder={c.exemplo} value={f.nome} onChange={(e) => mudar("nome", e.target.value)} />
          {tipo === "AREA" ? <small>{item?.nosPortais ? "Os portais continuam recebendo esta metragem, com o nome que eles usam." : "Em m². Aparece na página do imóvel; os portais não recebem campos criados aqui."}</small> : null}
        </label>
        {tipo === "CONTRATO" ? (
          <>
            <label>Como os portais enxergam
              <SelectCustom value={f.base} options={BASES} onChange={(v) => mudar("base", v)} ariaLabel="Como os portais enxergam" />
              <small>ZAP, VivaReal, OLX, a busca da sua página e o "por mês" do preço seguem esta escolha.</small>
            </label>
            <label>Descrição
              <input maxLength={160} placeholder="Opcional" value={f.descricao} onChange={(e) => mudar("descricao", e.target.value)} />
            </label>
            <div role="radiogroup" aria-label="Cor do selo" className="lcad-cores">
              {[...new Set([...CORES, f.cor])].map((cor) => (
                <button key={cor} type="button" role="radio" aria-checked={f.cor === cor} aria-label={`Cor ${cor}`} style={{ "--cor": cor }} onClick={() => mudar("cor", cor)} />
              ))}
            </div>
          </>
        ) : null}
      </form>
    </Modal>
  );
}

export function CatalogosDoImovel({ itens }) {
  const [tipo, setTipo] = useState("CONTRATO");
  const c = CATALOGOS[tipo];
  const lista = itens.catalogos?.[c.lista];

  return (
    <section className="lcad glass-panel" aria-label="Listas do cadastro de imóvel">
      <div className="lcad-topo">
        <FilterTabs value={tipo} onChange={setTipo} options={Object.entries(CATALOGOS).map(([key, { aba }]) => ({ key, label: aba }))} />
        <button type="button" className="btn-secundario" onClick={() => itens.abrir(tipo)}><Plus size={14} weight="bold" />{c.novo}</button>
      </div>
      <p>{c.texto}</p>
      {itens.erro ? <div className="error" role="alert">{itens.erro}</div> : null}
      <div className="lcad-grade">
        {lista?.map((item) => <ItemDoCatalogo key={item.id} tipo={tipo} item={item} itens={itens} />)}
        {lista?.length === 0 ? <p>Nenhum grupo ainda.</p> : null}
      </div>
    </section>
  );
}

function ItemDoCatalogo({ tipo, item, itens }) {
  const texto = <span><strong>{item.nome}</strong><small>{[item.descricao, CATALOGOS[tipo].uso(item.emUso)].filter(Boolean).join(" · ")}</small></span>;
  return (
    <div className="lcad-item" data-linha style={item.cor ? { "--cor": item.cor } : undefined}>
      {tipo === "CONTRATO" ? (
        <label><input type="checkbox" checked={item.ativo} onChange={(e) => itens.marcar(item, e.target.checked)} />{texto}</label>
      ) : texto}
      <MenuDeCanto naLinha itens={itens.acoes(tipo, item)} rotulo={`Ações de ${item.nome}`} />
    </div>
  );
}

/** As metragens que um tipo de imóvel pede, na ordem em que foram marcadas. */
export function CamposDeArea({ valor, aoMudar, itens }) {
  const areas = itens.catalogos?.areas || [];
  const principal = valor.find((k) => areas.some((a) => a.chave === k));
  return (
    <section className="lcad" aria-label="Campos de área">
      <div className="lcad-topo">
        <strong>Campos de área exibidos no formulário</strong>
        <button type="button" className="btn-secundario" onClick={() => itens.abrir("AREA")}><Plus size={14} weight="bold" />Novo campo</button>
      </div>
      <p>O primeiro campo marcado será obrigatório. Se nenhum for marcado, todos os campos aparecem.</p>
      <div className="lcad-grade">
        {areas.map((a) => (
          <div key={a.id} className="lcad-item" data-linha>
            <label>
              <input type="checkbox" checked={valor.includes(a.chave)}
                onChange={(e) => aoMudar(e.target.checked ? [...valor, a.chave] : valor.filter((k) => k !== a.chave))} />
              <span><strong>{a.nome}</strong>{principal === a.chave ? <small>Principal, obrigatório</small> : null}</span>
            </label>
            <MenuDeCanto naLinha itens={itens.acoes("AREA", a)} rotulo={`Ações de ${a.nome}`} />
          </div>
        ))}
      </div>
    </section>
  );
}

/** As opções do campo "Grupo" de um atributo. */
export const opcoesDeGrupo = (catalogos, atual) => [
  { value: "", label: "Sem grupo" },
  ...[...new Set([...(catalogos?.grupos || []).map((g) => g.nome), atual].filter(Boolean))].map((g) => ({ value: g, label: g })),
];
