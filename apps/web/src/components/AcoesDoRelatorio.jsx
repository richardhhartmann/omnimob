import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { DownloadSimple, EnvelopeSimple, FilePdf, FileXls } from "@phosphor-icons/react";
import { api } from "../api";
import { MenuDeCanto } from "./MenuDeCanto.jsx";
import { Modal } from "./Modal.jsx";
import { SelectCustom } from "./SelectCustom.jsx";
import { baixarExcel, imprimir } from "../utils/exportar.js";
import { noCelular } from "../utils/noCelular.js";
import { planoLiberaRelatorioMensal } from "../utils/planos.js";

/* Excel, PDF e "receber por e-mail", iguais em todo relatório.

   `filtros` são os da tela, com os nomes que o servidor entende: o arquivo traz
   TODAS as linhas do filtro, e não só a página que está à vista. Quem não pode
   exportar não vê os botões, e o servidor recusa do mesmo jeito. */

const FREQUENCIAS = [
  { value: "DIARIO", label: "Todo dia", description: "Com os dados do dia anterior" },
  { value: "SEMANAL", label: "Toda segunda", description: "Com os dados dos sete dias anteriores" },
  { value: "MENSAL", label: "Todo dia 1º", description: "Com os dados do mês anterior" },
];
const HORAS = Array.from({ length: 24 }, (_, h) => ({ value: String(h), label: `${String(h).padStart(2, "0")}:00` }));

const dia = (d) => d.split("-").reverse().join("/");
const periodoDe = ({ de, ate } = {}) => (de && ate ? `de ${dia(de)} a ${dia(ate)}` : de ? `desde ${dia(de)}` : ate ? `até ${dia(ate)}` : "");

export function AcoesDoRelatorio({ session, chave, filtros = {}, semEmail = false }) {
  const showToast = useOutletContext()?.showToast;
  const slug = session?.tenant?.slug;
  const [ocupado, setOcupado] = useState("");
  const [agenda, setAgenda] = useState(null); // { frequencia, hora, existe }
  if (session?.usuario?.cargo?.exportarDados === false) return null;

  async function com(nome, acao) {
    setOcupado(nome);
    try { await acao(); } catch (e) { showToast?.(e.message, "error"); } finally { setOcupado(""); }
  }
  const exportar = (formato) => com(formato, async () => {
    const r = await api.dadosDoRelatorio(slug, chave, filtros, formato);
    if (!r.linhas.length) { showToast?.("Não há nada para exportar com estes filtros.", "error"); return; }
    if (formato === "pdf") imprimir(r, { imobiliaria: session.tenant.name, periodo: periodoDe(filtros) });
    else await baixarExcel(r);
    if (r.cortado) showToast?.("O arquivo tem o limite de 20 mil linhas. Reduza o período para levar o resto.", "error");
  });
  const abrirAgenda = () => com("email", async () => {
    const { agendados } = await api.relatoriosAgendados(slug);
    const meu = agendados.find((a) => a.relatorio === chave);
    setAgenda({ frequencia: meu?.frequencia || "SEMANAL", hora: String(meu?.hora ?? 8), existe: Boolean(meu), erro: meu?.ultimoErro });
  });
  const agendar = () => com("agendar", async () => {
    const r = await api.agendarRelatorio(slug, chave, { frequencia: agenda.frequencia, hora: Number(agenda.hora) });
    setAgenda(null);
    showToast?.(`Combinado. O primeiro sai em ${new Date(r.proximoEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}, para ${r.email}.`);
  });
  const cancelar = () => com("agendar", async () => { await api.cancelarRelatorio(slug, chave); setAgenda(null); showToast?.("Envio cancelado."); });

  const acoes = [
    { key: "excel", Icone: FileXls, rotulo: "Baixar em Excel", aoClicar: () => exportar("excel") },
    { key: "pdf", Icone: FilePdf, rotulo: "Baixar em PDF", aoClicar: () => exportar("pdf") },
    semEmail || !planoLiberaRelatorioMensal(session?.tenant?.plano) ? null : { key: "email", Icone: EnvelopeSimple, rotulo: "Receber por e-mail", aoClicar: abrirAgenda },
  ].filter(Boolean);
  return (
    <div className="acoes-relatorio">
      {/* No celular três ícones viram um menu com os nomes: sem mouse não há dica que os explique. */}
      {noCelular() ? <MenuDeCanto itens={acoes} Icone={DownloadSimple} rotulo="Baixar ou receber esta lista" /> : acoes.map(({ key, Icone, rotulo, aoClicar }) => (
        <button key={key} type="button" className="btn-secundario is-icone" onClick={aoClicar} disabled={Boolean(ocupado)} title={rotulo} aria-label={rotulo} aria-busy={ocupado === key}><Icone size={19} /></button>
      ))}
      <Modal
        aberto={Boolean(agenda)} aoFechar={() => setAgenda(null)} ocupado={ocupado === "agendar"} largura={440}
        titulo="Receber este relatório por e-mail" subtitulo="Vai para o e-mail do seu usuário, no horário de Brasília."
        acoes={<>
          {agenda?.existe ? <button type="button" className="btn-secundario" onClick={cancelar} disabled={Boolean(ocupado)}>Parar de receber</button> : null}
          <button type="button" className="btn-principal" onClick={agendar} disabled={Boolean(ocupado)}>{agenda?.existe ? "Salvar" : "Quero receber"}</button>
        </>}
      >
        {agenda ? (
          <div className="form-linhas">
            {agenda.erro ? <div className="error">O último envio não saiu: {agenda.erro}</div> : null}
            <label>Quando<SelectCustom value={agenda.frequencia} options={FREQUENCIAS} onChange={(frequencia) => setAgenda((a) => ({ ...a, frequencia }))} ariaLabel="Frequência" /></label>
            <label>A que horas<SelectCustom value={agenda.hora} options={HORAS} onChange={(hora) => setAgenda((a) => ({ ...a, hora }))} ariaLabel="Hora" /></label>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
