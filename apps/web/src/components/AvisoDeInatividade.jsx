import { Modal } from "./Modal.jsx";

/* O último minuto antes de a sessão cair por falta de uso (`useInatividade`). */
export function AvisoDeInatividade({ restam, aoContinuar, aoSair }) {
  return (
    <Modal
      papel="alertdialog" largura={420} titulo="Você ainda está aí?" aoFechar={aoContinuar}
      acoes={<>
        <button type="button" className="btn-secundario" onClick={aoSair}>Sair agora</button>
        <button type="button" className="btn-principal" autoFocus onClick={aoContinuar}>Continuar conectado</button>
      </>}
    >
      <p className="mdl-pergunta">
        Por segurança, a sessão se encerra em <strong>{restam} {restam === 1 ? "segundo" : "segundos"}</strong> por falta de uso. O que não foi salvo se perde.
      </p>
    </Modal>
  );
}
