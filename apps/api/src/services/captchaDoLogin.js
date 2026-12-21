/* O desafio do login (Cloudflare Turnstile), só para quem está errando.

   Pedir sempre puniria todo mundo; a partir da terceira senha errada do mesmo
   IP ou do mesmo login, a próxima tentativa precisa dele. Conta pelo login
   DIGITADO, exista ou não: se só a conta real pedisse, o desafio denunciaria
   quem tem cadastro. Sem as duas chaves no ambiente, nada disto existe.

   shortcut: contagem na memória do processo, levar para o banco com mais de uma
   instância da API. */
const LIMITE = 3;
const JANELA_MS = 15 * 60_000;
const erros = new Map(); // chave → { n, ate }

export const chaveDoSite = () => (process.env.TURNSTILE_SECRET_KEY && process.env.TURNSTILE_SITE_KEY) || null;
const chaves = (req, login) => [`ip:${req.ip}`, `login:${String(login || "").trim().toLowerCase().slice(0, 120)}`];

export function precisaDeCaptcha(req, login, agora = Date.now()) {
  if (!chaveDoSite()) return false;
  return chaves(req, login).some((c) => { const e = erros.get(c); return e && e.ate > agora && e.n >= LIMITE; });
}

export function anotarErroDeLogin(req, login, agora = Date.now()) {
  if (!chaveDoSite()) return;
  if (erros.size > 10_000) for (const [c, e] of erros) if (e.ate <= agora) erros.delete(c);
  for (const c of chaves(req, login)) {
    const e = erros.get(c);
    erros.set(c, { n: e && e.ate > agora ? e.n + 1 : 1, ate: agora + JANELA_MS });
  }
}

export const esquecerErrosDeLogin = (req, login) => { for (const c of chaves(req, login)) erros.delete(c); };

export async function captchaValido(token, ip) {
  if (!token || typeof token !== "string") return false;
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST", signal: AbortSignal.timeout(5000),
      body: new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY, response: token, remoteip: ip || "" }),
    });
    return (await r.json()).success === true;
  } catch (erro) {
    /* Cloudflare fora do ar não pode trancar a equipe inteira: a trava por
       conta (`bloqueadoAte`) continua valendo sozinha. */
    console.warn("[captcha] não consegui conferir:", erro.message);
    return true;
  }
}
