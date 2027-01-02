import { useEffect, useState } from "react";
import { adminApi } from "../../api";
import { Alert, Button, Eyebrow, Reveal } from "../../styles/omnimobKit";
import { useValorAtrasado } from "../../utils/useValorAtrasado.js";
import { ACOES, nomeDaEntidade } from "../AuditoriaPage.jsx";
import { useConfirm } from "../../components/ConfirmModal";
import { SkeletonTabela } from "../../components/Skeleton";

/* Uma pessoa de qualquer imobiliária, numa ficha: se consegue entrar, de onde
   entra, o que fez, o que pediu ao suporte e que nota deu. É a primeira
   pergunta de quem atende um chamado. */

const quando = (iso) => (iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "nunca");

export function AdminPessoasPage({ foco = "", podeEncerrar = false }) {
  const { confirm, modal } = useConfirm();
  const [busca, setBusca] = useState("");
  const termo = useValorAtrasado(busca).trim() || foco;
  const [pessoas, setPessoas] = useState(null);
  const [ficha, setFicha] = useState(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let vivo = true;
    adminApi.pessoas(termo).then((r) => { if (vivo) { setPessoas(r.pessoas); setErro(""); } }).catch((e) => vivo && setErro(e.message));
    return () => { vivo = false; };
  }, [termo]);

  const abrir = (id) => adminApi.pessoa(id).then((r) => { setFicha(r); setErro(""); }).catch((e) => setErro(e.message));
  async function encerrar(s) {
    if (!(await confirm(`${ficha.nome} (${s.dispositivo}) vai precisar entrar de novo.`, "Encerrar sessão"))) return;
    try { await adminApi.encerrarSessao(s.jti); await abrir(ficha.id); } catch (e) { setErro(e.message); }
  }

  if (ficha) return <>{modal}<Ficha p={ficha} erro={erro} aoVoltar={() => setFicha(null)} aoEncerrar={podeEncerrar ? encerrar : null} /></>;
  return (
    <>
      <Reveal className="sa-head">
        <Eyebrow>PESSOAS</Eyebrow>
        <h1 className="dl-h2 sa-title">
          <span className="dl-h2__strong">Quem está do outro lado</span>
          <span className="dl-h2__soft">do chamado.</span>
        </h1>
      </Reveal>
      <div className="sa-bar">
        <input className="dl-input sa-search" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome, login, e-mail ou imobiliária" aria-label="Buscar pessoa" />
      </div>
      {erro ? <Alert tone="danger">{erro}</Alert> : null}
      {!pessoas && !erro ? <SkeletonTabela /> : null}
      {pessoas?.length ? (
        <div className="us-tabela">
          <table>
            <thead><tr><th>Pessoa</th><th>Imobiliária</th><th>Cargo</th><th>Último uso</th><th /></tr></thead>
            <tbody>
              {pessoas.map((p) => (
                <tr key={p.id} className={p.ativo ? "" : "is-inativa"}>
                  <td><strong>{p.nome}</strong><span className="dl-mono">@{p.login}{p.email ? ` · ${p.email}` : ""}</span></td>
                  <td>{p.tenant.name}</td><td>{p.cargo?.descricao || "—"}</td><td>{quando(p.ultimoUsoEm)}</td>
                  <td><button type="button" className="av-lida" onClick={() => abrir(p.id)} aria-label={`Abrir a ficha de ${p.nome}`}>Abrir</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : pessoas ? <div className="sa-empty"><p className="sa-empty__title">Ninguém com esse nome</p></div> : null}
      {pessoas?.length === 50 ? <p className="dl-mono dl-note">// mostrando as 50 primeiras; busque para achar outra</p> : null}
    </>
  );
}

function Ficha({ p, erro, aoVoltar, aoEncerrar }) {
  const bloqueada = p.bloqueadoAte && new Date(p.bloqueadoAte) > new Date();
  const situacao = !p.ativo ? "Usuário desativado pela imobiliária" : p.precisaAtivar ? "Ainda não definiu a senha pelo convite" : bloqueada ? `Bloqueada por erros de senha até ${quando(p.bloqueadoAte)}` : "Entra normalmente";
  const numeros = [["Alterações em 30 dias", p.numeros.escritas30d], ["Usos da IA em 30 dias", p.numeros.ia30d], ["Leads sob seu cuidado", p.numeros.leads], ["Fechamentos", p.numeros.vendas]];
  return (
    <>
      <div className="sa-bar"><Button as="button" type="button" variant="ghost" className="dl-btn--sm" arrow={false} onClick={aoVoltar}>Voltar à lista</Button></div>
      {erro ? <Alert tone="danger">{erro}</Alert> : null}
      <h1 className="dl-h2 sa-title"><span className="dl-h2__strong">{p.nome}</span></h1>
      <p className="dl-mono dl-note sa-note">@{p.login} · {p.email || "sem e-mail"} · {p.cargo?.descricao || "sem cargo"} · {p.tenant.name} ({p.tenant.plano})</p>
      <Alert tone={p.ativo && !p.precisaAtivar && !bloqueada ? "info" : "danger"}>{situacao}{p.googleEmail ? `. Também entra com o Google (${p.googleEmail})` : ""}.</Alert>
      <div className="us-resumo" style={{ marginTop: 14 }}>{numeros.map(([rotulo, n]) => <div key={rotulo} className="us-cartao"><strong>{n}</strong><span>{rotulo}</span></div>)}</div>

      <h3 className="ac-titulo">Sessões</h3>
      {p.sessoes.length ? (
        <div className="us-tabela"><table>
          <thead><tr><th>Aparelho</th><th>Último uso</th><th>Desde</th><th /></tr></thead>
          <tbody>{p.sessoes.map((s) => (
            <tr key={s.jti}><td>{s.dispositivo}<span className="dl-mono">{s.ip || ""}</span></td><td>{quando(s.ultimoUsoEm)}</td><td>{quando(s.criadaEm)}</td>
              <td>{aoEncerrar && new Date(s.expiraEm) > new Date() ? <button type="button" className="av-lida" onClick={() => aoEncerrar(s)}>Encerrar</button> : null}</td></tr>
          ))}</tbody>
        </table></div>
      ) : <p className="dl-mono dl-note">// nenhuma sessão registrada</p>}

      <h3 className="ac-titulo">Últimas alterações</h3>
      {p.atividade.length ? (
        <div className="us-tabela"><table><tbody>{p.atividade.map((a) => <tr key={a.id}><td>{quando(a.createdAt)}</td><td style={{ whiteSpace: "normal" }}>{ACOES[a.acao]?.rotulo || a.acao} {nomeDaEntidade(a.entidade).toLowerCase()}{a.resumo ? `: ${a.resumo}` : ""}</td></tr>)}</tbody></table></div>
      ) : <p className="dl-mono dl-note">// nada cadastrado nem alterado</p>}

      <h3 className="ac-titulo">Suporte e avaliação</h3>
      <p>{p.avaliacao ? `Deu ${p.avaliacao.nota} de 5${p.avaliacao.comentario ? `: "${p.avaliacao.comentario}"` : "."}` : "Ainda não avaliou o painel."}</p>
      {p.chamados.map((c) => <p key={c.numero}>#{c.numero} {c.titulo} <span className="dl-mono">{c.status.toLowerCase().replace(/_/g, " ")}</span></p>)}
    </>
  );
}
