/* Só avisa de lead novo. Não guarda página nem arquivo: um deploy nunca fica
   preso numa cópia velha. O texto mora aqui porque o aviso chega vazio, para
   nome e telefone de cliente não passarem pelo servidor do navegador. */
const LEADS = "/relatorios?ver=leads";

self.addEventListener("push", (e) => {
  e.waitUntil(self.registration.showNotification("Lead novo", {
    body: "Um cliente entrou em contato. Toque para atender.",
    icon: "/icone-192.png", tag: "lead-novo", renotify: true,
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  // Outra aba do painel pode estar com um cadastro pela metade: não é ela que navega.
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((abas) => {
    const aberta = abas.find((a) => a.url.endsWith(LEADS));
    return aberta ? aberta.focus() : self.clients.openWindow(LEADS);
  }));
});
