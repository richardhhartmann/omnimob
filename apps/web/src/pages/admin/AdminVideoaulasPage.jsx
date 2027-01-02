import { useEffect, useState } from "react";
import { adminApi } from "../../api";
import { useConfirm } from "../../components/ConfirmModal";
import { Alert, Button, Eyebrow, Field, Reveal } from "../../styles/omnimobKit";
import { SkeletonTabela } from "../../components/Skeleton";

/* Os vídeos que aparecem em Ajuda › Videoaulas. O arquivo mora no YouTube; aqui
   ficam o título, a ordem e quem vê. */

const VAZIA = { id: null, titulo: "", endereco: "", descricao: "", modulo: "HUB", ordem: 0, publicada: false };

export function AdminVideoaulasPage() {
  const { confirm, modal } = useConfirm();
  const [lista, setLista] = useState(null);
  const [erro, setErro] = useState("");
  const [f, setF] = useState(null);
  const [erroForm, setErroForm] = useState("");
  const [salvando, setSalvando] = useState(false);
  const carregar = () => adminApi.listVideoaulas().then((r) => { setLista(r.videoaulas); setErro(""); }).catch((e) => setErro(e.message));
  useEffect(() => { carregar(); }, []);
  const set = (campo) => (e) => setF((v) => ({ ...v, [campo]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const abrir = (v) => { setErroForm(""); setF(v ? { ...v, endereco: `https://youtu.be/${v.youtubeId}` } : { ...VAZIA, ordem: (lista?.at(-1)?.ordem ?? 0) + 1 }); };

  async function salvar(e) {
    e.preventDefault();
    setSalvando(true);
    try { await adminApi.salvarVideoaula(f.id, f); setF(null); await carregar(); } catch (err) { setErroForm(err.message); } finally { setSalvando(false); }
  }
  async function excluir(v) {
    if (!await confirm(`Tirar "${v.titulo}" das videoaulas? O vídeo continua no YouTube.`, "Excluir")) return;
    try { await adminApi.excluirVideoaula(v.id); await carregar(); } catch (err) { setErro(err.message); }
  }
  return (
    <>
      <Reveal className="sa-head">
        <Eyebrow>VIDEOAULAS</Eyebrow>
        <h1 className="dl-h2 sa-title">
          <span className="dl-h2__strong">O que o cliente aprende</span>
          <span className="dl-h2__soft">assistindo, na Ajuda do painel.</span>
        </h1>
      </Reveal>
      <div className="sa-bar"><Button as="button" type="button" variant="accent" arrow={false} onClick={() => abrir(null)}>Nova videoaula</Button></div>
      {erro ? <Alert tone="danger">{erro}</Alert> : null}
      {!lista && !erro ? <SkeletonTabela linhas={4} /> : null}
      {lista?.length ? (
        <div className="us-tabela"><table>
          <thead><tr><th>Ordem</th><th>Título</th><th>Módulo</th><th>Situação</th><th /></tr></thead>
          <tbody>{lista.map((v) => (
            <tr key={v.id}><td>{v.ordem}</td><td><strong>{v.titulo}</strong><a className="dl-mono" href={`https://youtu.be/${v.youtubeId}`} target="_blank" rel="noopener noreferrer">youtu.be/{v.youtubeId}</a></td>
              <td>{v.modulo === "FLOW" ? "Omniflow" : "Omnimob"}</td><td>{v.publicada ? "Publicada" : "Rascunho"}</td>
              <td><button type="button" className="av-lida" onClick={() => abrir(v)}>Editar</button> <button type="button" className="av-lida" onClick={() => excluir(v)}>Excluir</button></td></tr>
          ))}</tbody>
        </table></div>
      ) : lista ? <div className="sa-empty"><p className="sa-empty__title">Nenhuma videoaula</p><p className="sa-empty__desc">Enquanto não houver uma publicada, a opção não aparece na Ajuda dos clientes.</p></div> : null}

      {f ? (
        <div className="sa-modal">
          <form className="sa-modal__card" onSubmit={salvar} role="dialog" aria-modal="true" aria-label={f.id ? "Editar videoaula" : "Nova videoaula"}>
            <div className="sa-modal__head"><Eyebrow>{f.id ? "EDITAR" : "NOVA"}</Eyebrow><h2 className="sa-modal__title">Videoaula</h2></div>
            {erroForm ? <Alert tone="danger">{erroForm}</Alert> : null}
            <Field label="Título"><input className="dl-input" required maxLength={160} autoFocus value={f.titulo} onChange={set("titulo")} /></Field>
            <Field label="Endereço no YouTube" hint="Pode ser um vídeo não listado."><input className="dl-input" required value={f.endereco} onChange={set("endereco")} placeholder="https://youtu.be/…" /></Field>
            <Field label="Descrição"><textarea className="dl-input" rows={3} maxLength={500} value={f.descricao} onChange={set("descricao")} /></Field>
            <div className="sa-form-grid">
              <Field label="Quem vê"><select className="dl-input" value={f.modulo} onChange={set("modulo")}><option value="HUB">Quem tem o Omnimob</option><option value="FLOW">Quem tem o Omniflow</option></select></Field>
              <Field label="Ordem"><input className="dl-input" type="number" min={0} max={9999} value={f.ordem} onChange={set("ordem")} /></Field>
            </div>
            <label style={{ display: "flex", gap: 10, alignItems: "center" }}><input type="checkbox" checked={f.publicada} onChange={set("publicada")} /> Publicada: aparece para os clientes</label>
            <div className="sa-modal__foot">
              <Button as="button" type="button" variant="ghost" arrow={false} onClick={() => setF(null)} disabled={salvando}>Cancelar</Button>
              <Button as="button" type="submit" variant="accent" arrow={false} disabled={salvando}>Salvar</Button>
            </div>
          </form>
        </div>
      ) : null}
      {modal}
    </>
  );
}
