/* A medição da landing: gtag/dataLayer quando existem, mais um CustomEvent sempre, e nenhum dado pessoal. */

export function trackLandingEvent(nome, dados = {}) {
  if (typeof window === "undefined") return;

  const payload = {
    event: `omnimob_${nome}`,
    ...dados,
  };

  try {
    window.dispatchEvent(new CustomEvent("omnimob:landing-event", { detail: payload }));
  } catch {
    // Navegador antigo: analytics nunca pode quebrar a landing.
  }

  try {
    if (typeof window.gtag === "function") {
      window.gtag("event", payload.event, dados);
    } else if (Array.isArray(window.dataLayer)) {
      window.dataLayer.push(payload);
    }
  } catch {
    // Medição é complementar, não parte do fluxo principal.
  }
}
