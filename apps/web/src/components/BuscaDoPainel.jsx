import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Buildings, CalendarDots, ChatCircleDots, FileText, Handshake, Lifebuoy, Lightning, MagnifyingGlass,
  Shield, Sparkle, UserCircle, UserSquare, Wallet, X,
} from "@phosphor-icons/react";
import { api } from "../api";
import { acoesDaBusca, agrupar, filtrar, pareceUmaPergunta } from "../utils/busca.js";
import { urlNaLargura } from "../utils/imagemResponsiva.js";

/* ────────────────────────────────────────────────────────────────────────────
   A BUSCA DO PAINEL — uma tela inteira, aberta pelo botão "Buscar" do topo ou
   por Ctrl+K (⌘K no Mac), em qualquer tela. Porte da busca do VYA: o campo no
   alto, a ilustração enquanto não há termo, e depois os resultados em grupos,
   com uma aba por assunto. O que casa com o quê mora em `utils/busca.js`; os
   registros vêm de `GET /api/busca`.

   ── O TECLADO ──

   ↑ ↓ escolhem, Enter abre, Esc fecha. O Enter CLICA o resultado, e não navega
   por fora: assim o Ctrl+clique abre em outra aba pelo mesmo caminho.

   ── FILHA DO `.ds-shell`, E NÃO PORTAL ──

   As cores são as da moldura (`--s-*`), que só existem lá dentro e já trazem o
   claro, o escuro e o acento do módulo. Ela é irmã da coluna, então não herda o
   `transform` residual que quebra `position: fixed` dentro do `<Outlet>`.
   ──────────────────────────────────────────────────────────────────────────── */

const SAIDA_MS = 150; // o tempo de `bscSai`, no CSS
const MINIMO = 2; // o servidor só responde a partir de 2 letras
const POR_GRUPO = 6; // em "Todos"; a aba do assunto mostra o resto

const ICONES = {
  imoveis: Buildings, clientes: UserCircle, leads: ChatCircleDots, negocios: Handshake, contratos: FileText, agenda: CalendarDots,
  financeiro: Wallet, usuarios: UserSquare, cargos: Shield, chamados: Lifebuoy, acoes: Lightning, ia: Sparkle, telas: MagnifyingGlass,
};

export function BuscaDoPainel({ aberta, ...resto }) {
  /* Montada enquanto aberta E durante a despedida. Cada abertura começa do zero. */
  const [montada, setMontada] = useState(aberta);
  if (aberta && !montada) setMontada(true);
  const saindo = montada && !aberta;
  useEffect(() => {
    if (!saindo) return undefined;
    const t = setTimeout(() => setMontada(false), SAIDA_MS);
    return () => clearTimeout(t);
  }, [saindo]);
  return montada ? <Painel saindo={saindo} {...resto} /> : null;
}

function Painel({ aoFechar, saindo, tenantSlug, telas, historico }) {
  const navigate = useNavigate();
  const [termo, setTermo] = useState("");
  const [abaPedida, setAba] = useState("todos");
  const [marcado, setMarcado] = useState(0);
  /* "Carregando" não é estado: é a resposta ainda não ser do termo atual. Assim
     não há como ele ficar preso ligado. */
  const [servidor, setServidor] = useState({ termo: "", itens: [], teto: Infinity });
  const [falhouEm, setFalhouEm] = useState(null);

  const raiz = useRef(null);
  const campo = useRef(null);
  const elementos = useRef([]);
  const fechar = useRef(aoFechar);
  fechar.current = aoFechar;

  const limpo = termo.trim();
  const consulta = limpo.length >= MINIMO;
  const falhou = consulta && falhouEm === limpo;
  const pendente = consulta && servidor.termo !== limpo && !falhou;
  /* Enquanto o próximo termo carrega, a resposta anterior fica só se o termo
     novo a CONTINUA ("casa" → "casa c"): resultado de outro termo é só errado. */
  const servidorVale = consulta && servidor.termo && limpo.startsWith(servidor.termo);

  useEffect(() => {
    if (!consulta) return undefined;
    const controle = new AbortController();
    const t = setTimeout(() => {
      api.buscar(tenantSlug, limpo, controle.signal)
        .then((r) => {
          setServidor({ termo: limpo, teto: r.teto, itens: r.itens.map((i) => ({ ...i, id: `${i.tipo}:${i.id}` })) });
          setFalhouEm(null);
        })
        .catch((e) => { if (e.name !== "AbortError") setFalhouEm(limpo); });
    }, 250);
    return () => { clearTimeout(t); controle.abort(); };
  }, [limpo, consulta, tenantSlug]);

  const acoes = useMemo(() => acoesDaBusca(telas), [telas]);
  const grupos = useMemo(
    () => agrupar([...filtrar(telas, limpo), ...(servidorVale ? servidor.itens : []), ...filtrar(acoes, limpo)]),
    [telas, acoes, limpo, servidorVale, servidor],
  );
  /* A aba que ficou vazia com o termo novo volta a "Todos". */
  const aba = grupos.some((g) => g.id === abaPedida) ? abaPedida : "todos";
  const total = (g) => (g.id !== "telas" && g.itens.length > servidor.teto ? `${servidor.teto}+` : String(g.itens.length));

  /* Os blocos na ordem da tela, com uma numeração corrida: é ela que ↑ ↓ percorrem. */
  const blocos = useMemo(() => {
    const lista = !limpo
      ? [{ id: "recentes", rotulo: "Telas recentes", itens: (historico || []).map((c) => telas.find((t) => t.chave === c)).filter(Boolean) }]
      : aba === "todos"
        ? grupos.map((g) => ({ ...g, itens: g.itens.slice(0, POR_GRUPO), sobra: g.itens.length > POR_GRUPO }))
        : grupos.filter((g) => g.id === aba).map((g) => ({ ...g, itens: g.itens.slice(0, g.id === "telas" ? undefined : servidor.teto) }));
    /* "Pergunte aos seus dados" entra se a pessoa tem essa tela: no topo quando
       o texto é uma pergunta, senão por último, para o Enter abrir o de sempre. */
    if (consulta && aba === "todos" && telas.some((t) => t.chave === "rel-assistente")) {
      const ia = { id: "ia", itens: [{ id: "ia", tipo: "ia", titulo: "Perguntar aos seus dados", descricao: `“${limpo}”`, href: "/relatorios?ver=assistente", state: { pergunta: limpo } }] };
      if (pareceUmaPergunta(limpo)) lista.unshift(ia); else lista.push(ia);
    }
    let i = 0;
    return lista.filter((b) => b.itens.length).map((b) => ({ ...b, itens: b.itens.map((item) => ({ item, i: i++ })) }));
  }, [grupos, aba, limpo, consulta, telas, historico, servidor.teto]);
  const quantos = blocos.reduce((n, b) => n + b.itens.length, 0);
  const ativo = Math.min(marcado, Math.max(0, quantos - 1));

  /* Foco no campo ao abrir e, ao fechar, de volta a quem abriu. A rolagem
     travada é o sinal de "há algo por cima" que o Esc do painel lê
     (`utils/caixaPorCima.js`). */
  useEffect(() => {
    const antes = document.activeElement;
    const rolagem = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    campo.current?.focus();
    const aoTeclar = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      fechar.current();
    };
    window.addEventListener("keydown", aoTeclar, true);
    return () => {
      document.body.style.overflow = rolagem;
      window.removeEventListener("keydown", aoTeclar, true);
      antes?.focus?.();
    };
  }, []);

  useEffect(() => { elementos.current[ativo]?.scrollIntoView({ block: "nearest" }); }, [ativo, blocos]);

  function abrir(e, item) {
    if (e.ctrlKey || e.metaKey || e.shiftKey) { if (!item.href) e.preventDefault(); return; }
    if (item.externo) { aoFechar(); return; }
    e.preventDefault();
    aoFechar();
    if (item.href) navigate(item.href, { state: item.state });
    else item.ir?.();
  }

  function aoTeclar(e) {
    if (saindo) { e.preventDefault(); return; }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!quantos) return;
      e.preventDefault();
      setMarcado((ativo + (e.key === "ArrowDown" ? 1 : -1) + quantos) % quantos);
    } else if (e.key === "Enter" && e.target === campo.current) {
      e.preventDefault();
      elementos.current[ativo]?.click();
    } else if (e.key === "Tab") {
      /* O Tab fica dentro da busca: ela cobre a tela, e o foco sumir atrás dela
         é perder-se. */
      const focaveis = [...raiz.current.querySelectorAll("input, button")];
      const i = focaveis.indexOf(document.activeElement);
      e.preventDefault();
      focaveis[(i + (e.shiftKey ? -1 : 1) + focaveis.length) % focaveis.length].focus();
    }
  }

  const escolherAba = (id) => { setAba(id); setMarcado(0); campo.current?.focus(); };
  const abas = [{ id: "todos", rotulo: "Todos" }, ...grupos];

  return (
    <div ref={raiz} className={`bsc${saindo ? " is-saindo" : ""}`} role="dialog" aria-modal="true" aria-label="Buscar no painel" onKeyDown={aoTeclar}>
      <header className="bsc__barra">
        <MagnifyingGlass size={18} weight="bold" className="bsc__lupa" aria-hidden="true" />
        <input
          ref={campo}
          className="bsc__campo"
          value={termo}
          maxLength={100}
          onChange={(e) => { setTermo(e.target.value); setMarcado(0); }}
          placeholder="Busque telas, imóveis, clientes, leads, negócios…"
          aria-label="Buscar no painel"
          autoComplete="off"
          spellCheck={false}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={quantos > 0}
          aria-controls="bsc-lista"
          aria-activedescendant={quantos ? `bsc-op-${ativo}` : undefined}
        />
        <button type="button" className="bsc__fechar" onClick={aoFechar}><X size={14} weight="bold" /> <span>Fechar busca</span> <kbd>Esc</kbd></button>
        {pendente ? <span className="bsc__carregando" aria-hidden="true" /> : null}
      </header>

      <div className="bsc__corpo">
        {!limpo ? <Ilustracao /> : null}
        {limpo && grupos.length ? (
          <div className="bsc__abas" role="tablist" aria-label="Tipos de resultado">
            {abas.map((a) => (
              <button key={a.id} type="button" role="tab" aria-selected={aba === a.id} className={`bsc__aba${aba === a.id ? " is-on" : ""}`} onClick={() => escolherAba(a.id)}>
                {a.rotulo}{a.itens ? <span>{total(a)}</span> : null}
              </button>
            ))}
          </div>
        ) : null}

        <div id="bsc-lista" role="listbox" aria-label="Resultados">
          {blocos.map((b) => (
            <section key={b.id} className={`bsc__grupo is-${b.id}`} role="group" aria-label={b.rotulo || "Inteligência artificial"}>
              {b.rotulo ? (
                <div className="bsc__grupo-cab">
                  <h3>{b.rotulo}</h3>
                  {b.sobra ? <button type="button" onClick={() => escolherAba(b.id)}>Ver todos ({total(grupos.find((g) => g.id === b.id))})</button> : null}
                </div>
              ) : null}
              {b.itens.map(({ item, i }) => {
                const Icone = item.Icone || ICONES[item.tipo];
                return (
                  <a
                    key={item.id}
                    id={`bsc-op-${i}`}
                    ref={(el) => { elementos.current[i] = el; }}
                    href={item.href || "#"}
                    target={item.externo ? "_blank" : undefined}
                    rel={item.externo ? "noreferrer" : undefined}
                    role="option"
                    aria-selected={i === ativo}
                    tabIndex={-1}
                    className={`bsc__item${i === ativo ? " is-ativo" : ""}`}
                    /* `onMouseMove` e não `onMouseEnter`: com a lista rolando sob um
                       ponteiro parado, o `enter` roubaria a escolha do teclado. */
                    onMouseMove={() => { if (i !== ativo) setMarcado(i); }}
                    onClick={(e) => abrir(e, item)}
                  >
                    <span className="bsc__icone" aria-hidden="true">
                      <Icone size={17} weight={item.tipo === "ia" ? "fill" : "regular"} />
                      {item.foto ? <img src={urlNaLargura(item.foto, 64)} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} /> : null}
                    </span>
                    <span className="bsc__titulo">{item.titulo}{item.bloqueado ? <em>{item.bloqueado}</em> : null}</span>
                    <span className="bsc__desc">{item.descricao}</span>
                  </a>
                );
              })}
            </section>
          ))}
        </div>

        {/* O que aconteceu, também para quem não vê a tela. */}
        <p className={`bsc__aviso${falhou ? " is-erro" : ""}`} role="status">
          {!limpo ? null
            : falhou ? `A busca nos cadastros não respondeu${grupos.length ? "; as telas acima continuam valendo" : ""}. Tente de novo em instantes.`
            : grupos.length ? null
            : pendente ? "Buscando…"
            : consulta ? <>Nada encontrado para <strong>“{limpo}”</strong>. Tente parte do nome, o bairro, o telefone ou o número do negócio.</>
            : "Continue digitando: a partir de 2 letras a busca procura também imóveis, clientes, leads e negócios."}
        </p>
      </div>

      <footer className="bsc__rodape" aria-hidden="true">
        <span><kbd>↑</kbd><kbd>↓</kbd> escolher</span>
        <span><kbd>Enter</kbd> abrir</span>
        <span><kbd>Esc</kbd> fechar</span>
      </footer>
    </div>
  );
}

/* A busca vazia: a lupa no centro de uma grade, rodeada pelo que dá para achar. */
const QUADROS = [
  [14, 12, Buildings], [27, 34, UserCircle], [8, 58, ChatCircleDots], [27, 82, CalendarDots],
  [86, 12, Handshake], [73, 34, Wallet], [92, 58, FileText], [73, 82, UserSquare],
];

function Ilustracao() {
  return (
    <div className="bsc__vazio">
      <div className="bsc__ilustracao" aria-hidden="true">
        {QUADROS.map(([x, y, Icone]) => <span key={`${x}-${y}`} className="bsc__quadro" style={{ left: `${x}%`, top: `${y}%` }}><Icone size={20} /></span>)}
        <span className="bsc__quadro is-centro"><MagnifyingGlass size={44} /></span>
      </div>
      <p>Telas, imóveis, clientes, leads, negócios, contratos, agenda, contas, equipe e chamados. Vale nome, bairro, telefone, CPF ou o número do negócio.</p>
    </div>
  );
}
