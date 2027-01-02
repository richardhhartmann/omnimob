import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { CurrencyCircleDollar, Target, TrendUp } from "@phosphor-icons/react";
import { api } from "../api";
import { CascaDeRelatorio } from "./CascaDeRelatorio.jsx";
import { hojeISO } from "../utils/filtrosLembrados.js";
import { lerValor } from "../utils/dinheiro.js";
import { noCelular } from "../utils/noCelular.js";
import { SkeletonLinhas } from "./Skeleton";

/* A meta de cada corretor no mês, contra o que ele já fechou. Quem vê
   relatórios acompanha; quem gerencia a equipe (`verPainelGestor`) define. */

const brl = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const pct = (v) => (v === null || v === undefined ? "—" : `${Math.round(v * 100)}%`);

export function MetasDoMes({ session }) {
  const showToast = useOutletContext()?.showToast;
  const slug = session?.tenant?.slug;
  const define = Boolean(session?.usuario?.cargo?.verPainelGestor);
  const [mes, setMes] = useState(hojeISO().slice(0, 7));
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState("");
  const [gravando, setGravando] = useState("");

  useEffect(() => {
    if (!/^\d{4}-\d{2}$/.test(mes)) return undefined;
    let vivo = true;
    setErro(""); setDados(null);
    api.metas(slug, mes).then((r) => vivo && setDados(r)).catch((e) => vivo && setErro(e.message));
    return () => { vivo = false; };
  }, [slug, mes]);

  async function gravar(c, texto) {
    const valor = lerValor(texto);
    if (valor !== null && !Number.isFinite(valor)) { showToast?.("Digite só o valor, como 300.000.", "error"); return; }
    if ((valor || null) === (c.meta || null)) return;
    setGravando(c.usuarioId);
    try { setDados(await api.salvarMeta(slug, { usuarioId: c.usuarioId, mes, valor })); showToast?.(`Meta de ${c.nome} salva.`); }
    catch (e) { showToast?.(e.message, "error"); }
    finally { setGravando(""); }
  }

  const casa = dados?.casa;
  return (
    <CascaDeRelatorio
      titulo="Metas" subtitulo="O que cada corretor combinou para o mês e quanto já fechou." erro={erro} carregando={!dados && !erro}
      exportar={{ session, chave: "metas", filtros: { ate: `${mes}-01` } }}
      metricas={[
        { label: "Meta da casa", value: casa?.meta ? brl(casa.meta) : "—", accent: "var(--accent)", icon: <Target size={20} /> },
        { label: "Realizado", value: brl(casa?.realizado), accent: "#10b981", icon: <CurrencyCircleDollar size={20} /> },
        { label: "Atingido", value: pct(casa?.atingido), accent: "#f59e0b", icon: <TrendUp size={20} /> },
      ]}
      filtros={<label className="campo-periodo">Mês <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} /></label>}
    >
      <div className={`glass-panel tabela-painel${noCelular() ? " lst-tabela" : ""}`}>
        <table>
          <thead><tr><th>Corretor</th><th className="n">Meta</th><th className="n">Realizado</th><th>Atingido</th></tr></thead>
          <tbody>
            {(dados?.corretores || []).map((c) => (
              <tr key={c.usuarioId}>
                <td>{c.nome}</td>
                <td className="n" data-rotulo="Meta">
                  {define ? (
                    <input
                      key={`${mes}-${c.meta}`} className="campo-meta" inputMode="decimal" placeholder="Sem meta" aria-label={`Meta de ${c.nome}`} disabled={gravando === c.usuarioId}
                      defaultValue={c.meta ? c.meta.toLocaleString("pt-BR") : ""} onBlur={(e) => gravar(c, e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
                    />
                  ) : c.meta ? brl(c.meta) : "—"}
                </td>
                <td className="n" data-rotulo="Realizado">{brl(c.realizado)}</td>
                <td data-rotulo="Atingido">
                  <div className="barra-meta">
                    <span role="progressbar" aria-label={`Atingido por ${c.nome}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round((c.atingido || 0) * 100))}><i style={{ width: `${Math.min(100, (c.atingido || 0) * 100)}%`, background: c.atingido >= 1 ? "#10b981" : undefined }} /></span>
                    {pct(c.atingido)}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!dados && !erro ? <div style={{ padding: 16 }}><SkeletonLinhas count={4} height={30} /></div> : null}
        {dados && !dados.corretores.length ? <p className="aud-vazio">Nenhum corretor ativo neste mês.</p> : null}
      </div>
      {define ? <p className="nota-relatorio">A meta é o valor dos fechamentos do mês, venda e aluguel. Digite e saia do campo para salvar; vazio tira a meta.</p> : null}
    </CascaDeRelatorio>
  );
}
