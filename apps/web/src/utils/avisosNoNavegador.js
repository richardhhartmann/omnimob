import { api } from "../api";

/* O aviso de lead novo com o painel fechado. O service worker (`public/sw.js`)
   só é instalado por quem liga: ele não guarda nem intercepta página nenhuma. */
export const suportaAvisos = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

async function inscricaoAtual() {
  const registro = await navigator.serviceWorker.getRegistration("/");
  return (await registro?.pushManager.getSubscription()) || null;
}
export const avisosLigados = async () => suportaAvisos() && Boolean(await inscricaoAtual());

export async function ligarAvisos(chave) {
  if (await Notification.requestPermission() !== "granted") {
    throw new Error("O navegador está bloqueando os avisos deste site. Libere nas permissões do site e tente de novo.");
  }
  await navigator.serviceWorker.register("/sw.js");
  const { pushManager } = await navigator.serviceWorker.ready;
  // Inscrição feita com uma chave antiga impede a nova.
  await (await pushManager.getSubscription())?.unsubscribe();
  const inscricao = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave });
  try { await api.ligarAvisos(inscricao.endpoint); }
  catch (erro) { await inscricao.unsubscribe(); throw erro; }
}

/** Também roda ao sair da conta. Basta desfazer aqui: o serviço do navegador
 *  responde 410 no próximo envio e a API apaga o endereço sozinha. */
export async function desligarAvisos() {
  if (!suportaAvisos()) return;
  await (await inscricaoAtual())?.unsubscribe();
}
