import { useEffect, useState } from "react";
import { adminApi } from "../../api";
import { Alert, Eyebrow, Reveal } from "../../styles/omnimobKit";
import { SkeletonStats, SkeletonTabela } from "../../components/Skeleton";

/* Quanto cada rota da API demora e falha (`api/services/telemetria.js`). A
   primeira da lista é a que mais tempo toma no total: é por onde começar. */

const ms = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(".", ",")} s` : `${n} ms`);
const PERIODOS = [1, 7, 30];

export function AdminTelemetriaPage() {
  const [dias, setDias] = useState(7);
  const [so, setSo] = useState(""); // "" | "erros" | "lentas"
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState("");
  useEffect(() => {
    let vivo = true;
    adminApi.telemetria(dias).then((r) => { if (vivo) { setDados(r); setErro(""); } }).catch((e) => vivo && setErro(e.message));
    return () => { vivo = false; };
  }, [dias]);

  const soma = (campo) => (dados?.rotas || []).reduce((t, r) => t + r[campo], 0);
  const chamadas = soma("chamadas");
  const media = chamadas ? Math.round((dados.rotas.reduce((t, r) => t + r.mediaMs * r.chamadas, 0)) / chamadas) : 0;
  const rotas = (dados?.rotas || []).filter((r) => !so || r[so]);
  const tabela = (linhas, primeira) => (
    <div className="us-tabela">
      <table>
        <thead><tr><th>{primeira}</th><th>Chamadas</th><th>Tempo médio</th><th>Pior caso</th><th>Lentas</th><th>Erros</th></tr></thead>
        <tbody>{linhas.map((r) => (
          <tr key={r.chave}><td><strong>{primeira === "Dia" ? r.chave.split("-").reverse().join("/") : r.chave}</strong></td><td>{r.chamadas.toLocaleString("pt-BR")}</td><td>{ms(r.mediaMs)}</td><td>{ms(r.maximoMs)}</td>
            <td style={r.lentas ? { color: "#fcd34d" } : undefined}>{r.lentas}</td><td style={r.erros ? { color: "#fda4af" } : undefined}>{r.erros}</td></tr>
        ))}</tbody>
      </table>
    </div>
  );
  return (
    <>
      <Reveal className="sa-head">
        <Eyebrow>TELEMETRIA</Eyebrow>
        <h1 className="dl-h2 sa-title">
          <span className="dl-h2__strong">O que está lento</span>
          <span className="dl-h2__soft">e o que está falhando.</span>
        </h1>
      </Reveal>
      <p className="dl-mono dl-note sa-note">// tempo medido no servidor, sem a internet do cliente; lenta = mais de {ms(dados?.lentaMs || 2000)}</p>
      <div className="sa-bar" role="group" aria-label="Período">
        {PERIODOS.map((d) => <button key={d} type="button" className="av-lida" aria-pressed={dias === d} style={dias === d ? { color: "var(--strong)", borderColor: "var(--strong)" } : undefined} onClick={() => setDias(d)}>{d === 1 ? "Hoje" : `${d} dias`}</button>)}
      </div>
      {erro ? <Alert tone="danger">{erro}</Alert> : null}
      {!dados && !erro ? <><SkeletonStats /><SkeletonTabela /></> : null}
      {dados ? (
        <div className="us-resumo">
          <div className="us-cartao"><strong>{chamadas.toLocaleString("pt-BR")}</strong><span>Chamadas</span></div>
          <div className="us-cartao"><strong>{ms(media)}</strong><span>Tempo médio</span></div>
          <button type="button" className={`us-cartao${so === "lentas" ? " is-on" : ""}`} aria-pressed={so === "lentas"} onClick={() => setSo(so === "lentas" ? "" : "lentas")}><strong style={{ color: "#fcd34d" }}>{soma("lentas")}</strong><span>Lentas</span></button>
          <button type="button" className={`us-cartao${so === "erros" ? " is-on" : ""}`} aria-pressed={so === "erros"} onClick={() => setSo(so === "erros" ? "" : "erros")}><strong style={{ color: "#fda4af" }}>{soma("erros")}</strong><span>Erros do servidor</span></button>
        </div>
      ) : null}
      {rotas.length ? tabela(rotas, "Rota") : dados ? <div className="sa-empty"><p className="sa-empty__title">{so ? "Nenhuma rota nesta situação" : "Ainda sem medições"}</p><p className="sa-empty__desc">{so ? "" : "A medição começa no primeiro uso depois desta versão."}</p></div> : null}
      {dados?.dias.length > 1 ? <><h3 className="ac-titulo">Dia a dia</h3>{tabela([...dados.dias].reverse(), "Dia")}</> : null}
    </>
  );
}
