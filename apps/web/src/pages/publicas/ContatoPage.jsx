import { useState } from "react";
import { Link } from "react-router-dom";
import { PaginaPublica } from "../../components/PaginaPublica.jsx";
import { Interfone, Parede } from "../../components/publicas/Portaria.jsx";
import { api } from "../../api";
import { formatPhone } from "../../utils/masks";

/* ────────────────────────────────────────────────────────────────────────────
   Contato: a portaria do prédio. O interfone são os canais diretos, e o bilhete
   na parede é o formulário.

   Reaproveita o endpoint que a landing já usa (`POST /public/interesse`) em vez
   de criar outro: é o mesmo pedido, alguém querendo falar com a Omnimob, e
   dois destinos para a mesma mensagem significaria dois lugares para checar a
   caixa de entrada.

   A página começa dizendo que NÃO é preciso falar com ninguém para começar.
   Formulário de contato em SaaS costuma ser um pedágio: a pessoa quer ver o
   produto e é obrigada a marcar reunião. Aqui o teste é imediato e sem cartão,
   então o honesto é dizer isso antes de pedir o telefone dela.

   O campo `website` é armadilha para robô: fica fora da vista e fora da ordem
   de tabulação. Robô preenche tudo que encontra; gente não vê. A API descarta
   silenciosamente quem o preenche: responder com erro ensinaria o robô a
   deixá-lo vazio na próxima.
   ──────────────────────────────────────────────────────────────────────────── */

const VAZIO = { imobiliaria: "", email: "", telefone: "", temWhatsapp: true, website: "" };

export function ContatoPage() {
  const [form, setForm] = useState(VAZIO);
  const [enviando, setEnviando] = useState(false);
  const [recebido, setRecebido] = useState(""); // a hora do carimbo
  const [erro, setErro] = useState("");

  const campo = (k) => (e) => setForm((f) => ({ ...f, [k]: k === "telefone" ? formatPhone(e.target.value) : e.target.value }));

  async function enviar(e) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    try {
      await api.enviarInteresseOmnimob(form);
      setRecebido(new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }).replace(":", "h"));
      setForm(VAZIO);
    } catch (erroDoEnvio) {
      setErro(erroDoEnvio.message || "Não consegui enviar. Tente pelo WhatsApp.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <PaginaPublica
      titulo="Contato"
      descricao="Canais de contato da Omnimob: WhatsApp, e-mail comercial, privacidade de dados e formulário para retorno."
    >
      <section className="pp-portaria" data-topo="noite">
        <Parede />
        <div className="pp-portaria__abre">
          <h1>Tem gente na portaria.</h1>
          <p>Toque o interfone ou deixe um recado. Para testar, não precisa falar com ninguém: são 14 dias, sem cartão.</p>
          <Link className="lp-botao lp-botao--vazado" to="/?teste=1">Testar grátis por 14 dias</Link>
        </div>

        <Interfone acena={Boolean(recebido)} />

        <div className="pp-recado">
          {recebido ? (
            <div className="pp-recado__recebido" role="status" tabIndex={-1} ref={(el) => el?.focus()}>
              <h2>Recebemos.</h2>
              <p>Entramos em contato pelo telefone ou e-mail informados, normalmente no mesmo dia útil. Se for urgente, chame no WhatsApp: é mais rápido.</p>
              <span className="pp-recado__carimbo">Recebido<b>{recebido}</b></span>
            </div>
          ) : (
            <form onSubmit={enviar}>
              <h2>Prefere que a gente ligue?</h2>
              <label>
                <span>Nome da imobiliária ou seu nome</span>
                <input value={form.imobiliaria} onChange={campo("imobiliaria")} required minLength={2} maxLength={120} autoComplete="organization" />
              </label>
              <label>
                <span>E-mail</span>
                <input type="email" value={form.email} onChange={campo("email")} required maxLength={160} autoComplete="email" />
              </label>
              <label>
                <span>Telefone com DDD</span>
                <input value={form.telefone} onChange={campo("telefone")} required inputMode="tel" autoComplete="tel" placeholder="(11) 99999-9999" />
              </label>
              <label className="pp-recado__caixa">
                <input type="checkbox" checked={form.temWhatsapp} onChange={(e) => setForm((f) => ({ ...f, temWhatsapp: e.target.checked }))} />
                <span>Este número tem WhatsApp</span>
              </label>
              {/* Fora da vista sem `display: none`: parte dos robôs ignora campo escondido assim. */}
              <label className="pp-isca" aria-hidden="true">
                Não preencha
                <input tabIndex={-1} autoComplete="off" value={form.website} onChange={campo("website")} />
              </label>

              {erro ? <p className="pp-recado__erro" role="alert">{erro}</p> : null}

              <button type="submit" className="lp-botao" disabled={enviando}>{enviando ? "Enviando…" : "Quero que entrem em contato"}</button>
              <small>Usamos seus dados só para responder este contato. Veja a <Link to="/privacidade">Política de Privacidade</Link>.</small>
            </form>
          )}
        </div>
      </section>

      <section className="pp-ja-cliente">
        <h2>Já é cliente?</h2>
        <p>Suporte e dúvidas de uso são atendidos de dentro do painel, no botão de ajuda da barra lateral. De lá, o chamado já chega com a sua imobiliária identificada, sem você precisar explicar quem é.</p>
        <Link className="lp-botao" to="/login">Entrar no painel</Link>
      </section>
    </PaginaPublica>
  );
}
