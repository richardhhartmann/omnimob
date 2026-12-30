import { useEffect, useRef, useState } from "react";
import { CaretDown, Check } from "@phosphor-icons/react";
import { api } from "../../api";
import { PLANOS, RECURSOS_FLOW_PLANOS, RECURSOS_PLANOS, planoInfo } from "../../utils/planos";
import { ToggleDoFlow } from "../ToggleDoFlow.jsx";
import { Omniflow } from "./Escrita.jsx";
import { Ondas } from "./Ondas.jsx";

/* ────────────────────────────────────────────────────────────────────────────
   Os planos, numa folha só: três colunas e uma linha por recurso. Dez ficam à vista
   e o resto abre em deslize.

   Não existe preço escrito aqui, nem de reserva. O número só aparece depois que
   /public/planos responde; até lá há um esqueleto, e sem preço cadastrado a
   coluna diz "Sob consulta". Anunciar por um instante um valor que não é o
   cobrado seria o pior erro possível nesta página.
   ──────────────────────────────────────────────────────────────────────────── */

export const formatarBRL = (valor) =>
  Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency", currency: "BRL", minimumFractionDigits: Number.isInteger(Number(valor)) ? 0 : 2,
  });

// `plans` é o primeiro plano que tem o recurso: texto quando é o Básico, lista nos outros.
const exigido = (r) => [r.plans].flat()[0];
const incluiRecurso = (planKey, r) => planoInfo(planKey).nivel >= planoInfo(exigido(r)).nivel;

// "Tudo do Plano X" só faz sentido em cartão resumido, não lado a lado.
const LINHAS = RECURSOS_PLANOS.filter((r) => !r.label.startsWith("Tudo do Plano"));
const A_VISTA = 10;

const SEM_PRECO = { carregando: false, price: "Sob consulta", per: "", nota: "Fale com a gente para fechar este plano." };

/** O que a coluna de um plano mostra, dado o que o servidor respondeu (`null` = ainda não respondeu). */
export function colunaDoPlano(plano, precos, periodo, comFlow) {
  const base = { key: plano.key, name: plano.nome, desc: plano.descricao, comFlow, destaque: plano.key === "PROFISSIONAL" };
  if (!precos) return { ...base, carregando: true, price: "", per: "", nota: "" };

  // O Omnimob sozinho mora na raiz do plano; com o Omniflow, em `flow`.
  const hub = precos[plano.key];
  const pacote = comFlow ? hub?.flow : hub;
  // Plano sem preço anual cadastrado continua mostrando o mensal: some a vantagem, não o plano.
  const anual = periodo === "anual" && pacote?.anual?.valor > 0;
  const cobrado = anual ? pacote.anual : pacote?.mensal;
  if (!cobrado) return { ...base, ...SEM_PRECO };

  // No anual a coluna mostra a média por mês, para comparar com o mensal; a nota diz o total cobrado.
  const porMes = (p) => (anual ? p?.anual?.valor / 12 : p?.mensal?.valor);
  const soma = porMes(hub?.flow) - porMes(hub);
  return {
    ...base,
    carregando: false,
    price: formatarBRL(porMes(pacote)),
    per: "/mês",
    nota: anual ? `Média do plano anual: ${formatarBRL(cobrado.valor)}, cobrados uma vez por ano.` : "Cobrado todo mês.",
    economia: anual && pacote.economia?.valor > 0 ? `Você economiza ${formatarBRL(pacote.economia.valor)} no ano.` : "",
    extra: soma > 0 ? `+ ${formatarBRL(soma)}/mês` : "",
  };
}

/** "3 meses grátis": o desconto do anual do jeito que dá para conferir de cabeça. */
export function seloDaEconomia(precos) {
  const melhor = Object.values(precos || {}).map((p) => p?.economia).filter(Boolean)
    .sort((a, b) => (b.mesesGratis || 0) - (a.mesesGratis || 0))[0];
  if (!melhor) return "";
  const meses = melhor.mesesGratis;
  if (meses >= 0.5) return `${String(meses).replace(".", ",")} ${meses >= 2 ? "meses" : "mês"} grátis`;
  return melhor.percentual > 0 ? `${melhor.percentual}% de desconto` : "";
}

/** Preços, período e pacote escolhidos. Mora na página porque o modal do teste repete o preço que está na tela. */
export function usePlanos() {
  const [precos, setPrecos] = useState(null); // nulo até responder; falha de rede vira {} ("Sob consulta")
  const [periodo, setPeriodo] = useState("mensal"); // o menor número da página, de propósito
  // Um interruptor por plano: a pergunta real é "o Profissional com Omniflow ou o Premium sem?".
  const [comFlow, setComFlow] = useState({});
  useEffect(() => {
    let vivo = true;
    api.getPlanosPublicos().then((r) => vivo && setPrecos(r?.precos || {})).catch(() => vivo && setPrecos({}));
    return () => { vivo = false; };
  }, []);

  const valores = Object.values(precos || {});
  return {
    colunas: PLANOS.map((p) => colunaDoPlano(p, precos, periodo, Boolean(comFlow[p.key]))),
    periodo,
    setPeriodo,
    alternarFlow: (plano, ligado) => setComFlow((a) => ({ ...a, [plano]: ligado })),
    // Só se oferece o que a cobrança aceita: sem preço no provedor, a escolha some.
    temAnual: !precos || valores.some((p) => p?.anual || p?.flow?.anual),
    temFlow: valores.some((p) => p?.flow?.mensal),
    selo: seloDaEconomia(precos),
  };
}

const Tem = ({ sim, talvez }) => {
  if (sim) return <><Check size={18} weight="bold" aria-hidden="true" /><span className="lp-so-leitor">Incluso</span></>;
  return <><span className="lp-planos__nao" aria-hidden="true">{talvez ? "+" : ""}</span><span className="lp-so-leitor">{talvez ? "Com o Omniflow" : "Não incluso"}</span></>;
};

const destacar = (c) => (c.destaque ? "is-destaque" : undefined);
const Medidas = () => <colgroup><col /><col /><col /><col /></colgroup>;

/** Uma linha por recurso. Os do Omniflow (`flow`) só valem na coluna que o ligou. */
const Linhas = ({ recursos, colunas, flow = false }) => recursos.map((r) => (
  <tr key={r.label}>
    <th scope="row">{r.label}</th>
    {colunas.map((c) => {
      const cabe = incluiRecurso(c.key, r);
      return <td key={c.key} className={destacar(c)}><Tem sim={cabe && (c.comFlow || !flow)} talvez={cabe} /></td>;
    })}
  </tr>
));

export function Planos({ colunas, periodo, setPeriodo, alternarFlow, temAnual, temFlow, selo, aoTestar }) {
  const [aberto, setAberto] = useState(false);
  const [vista, setVista] = useState("PROFISSIONAL"); // no celular cabe uma coluna por vez
  const resto = useRef(null);
  const quantos = LINHAS.length - A_VISTA + (temFlow ? RECURSOS_FLOW_PLANOS.length : 0);

  // Ao abrir, as linhas descem e o que já estava na tela não anda. Ao fechar, quem não anda é o botão, debaixo do ponteiro.
  const alternar = (ev) => {
    const parado = aberto ? ev.currentTarget : resto.current;
    const y = parado.getBoundingClientRect().top;
    const segurar = () => {
      window.scrollBy({ top: parado.getBoundingClientRect().top - y, behavior: "instant" });
      if (resto.current?.getAnimations().length) requestAnimationFrame(segurar);
    };
    setAberto(!aberto);
    requestAnimationFrame(segurar);
  };

  return (
    <section className="lp-secao lp-planos" id="planos" data-topo="folha">
      <Ondas de="latao" />
      <div className="lp-planos__abre">
        <h2>Três planos, e o <Omniflow /> quando você quiser.</h2>
        <p>Você testa por 14 dias o plano que escolher, com ou sem o <Omniflow />, e sem cartão. Pode sair quando quiser: não há fidelidade.</p>
      </div>

      <div className="lp-planos__folha" data-vista={colunas.findIndex((c) => c.key === vista)}>
        <fieldset className="lp-planos__abas">
          <legend className="lp-so-leitor">Qual plano mostrar</legend>
          {colunas.map((c) => (
            <label key={c.key}><input type="radio" name="plano-visto" checked={c.key === vista} onChange={() => setVista(c.key)} /><span>{c.name}</span></label>
          ))}
        </fieldset>
        <table>
          <Medidas />
          <thead>
            <tr>
              <td className="lp-planos__canto">
                {temAnual ? (
                  <fieldset className="lp-periodo">
                    <legend>Como você prefere pagar?</legend>
                    {[["mensal", "Mês a mês"], ["anual", "Uma vez por ano"]].map(([valor, rotulo]) => (
                      <label key={valor}>
                        <input type="radio" name="periodo" checked={periodo === valor} onChange={() => setPeriodo(valor)} />
                        <span>{rotulo}{valor === "anual" && selo ? <em>{selo}</em> : null}</span>
                      </label>
                    ))}
                  </fieldset>
                ) : null}
              </td>
              {colunas.map((c) => (
                <th key={c.key} scope="col" className={destacar(c)} aria-busy={c.carregando || undefined}><div className="lp-planos__coluna">
                  <h3>{c.name}</h3>
                  <p className="lp-planos__desc">{c.desc}</p>
                  {c.carregando ? (
                    <div className="lp-planos__preco is-vazio"><span className="lp-so-leitor">Carregando o preço</span></div>
                  ) : (
                    <div className={`lp-planos__preco${c.per ? "" : " is-texto"}`}><strong>{c.price}</strong>{c.per}</div>
                  )}
                  <p className="lp-planos__nota">{c.nota} {c.economia ? <b>{c.economia}</b> : null}</p>
                  {temFlow ? (
                    <ToggleDoFlow
                      compacto
                      nome={<Omniflow />}
                      id={`pkg-${c.key.toLowerCase()}`}
                      ligado={c.comFlow}
                      extra={c.extra}
                      aoAlternar={(on) => alternarFlow(c.key, on)}
                    />
                  ) : null}
                  <button type="button" className={`lp-botao${c.destaque ? "" : " lp-botao--vazado"}`} onClick={() => aoTestar(c.key)}>
                    Testar com este plano
                  </button>
                </div></th>
              ))}
            </tr>
          </thead>
          <tbody><Linhas recursos={LINHAS.slice(0, A_VISTA)} colunas={colunas} /></tbody>
        </table>

        {/* Outra tabela, com as mesmas colunas: linha de tabela não desliza. */}
        <div className={`lp-planos__resto${aberto ? " is-aberto" : ""}`} id="planos-resto" ref={resto}>
          <div>
            <table>
              <Medidas />
              <thead><tr><td />{colunas.map((c) => <th key={c.key} scope="col" className={destacar(c)}><span className="lp-so-leitor">{c.name}</span></th>)}</tr></thead>
              <tbody><Linhas recursos={LINHAS.slice(A_VISTA)} colunas={colunas} /></tbody>
              {temFlow ? (
                <tbody className="lp-planos__flow">
                  <tr className="lp-planos__grupo"><th scope="colgroup">Com o <Omniflow /></th>{colunas.map((c) => <td key={c.key} className={destacar(c)} />)}</tr>
                  <Linhas recursos={RECURSOS_FLOW_PLANOS} colunas={colunas} flow />
                </tbody>
              ) : null}
            </table>
          </div>
        </div>
        <button type="button" className="lp-planos__mais" aria-expanded={aberto} aria-controls="planos-resto" onClick={alternar}>
          {aberto ? "Mostrar menos" : `Ver os outros ${quantos} recursos`}<CaretDown size={17} weight="bold" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
