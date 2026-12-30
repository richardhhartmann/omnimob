import { useEffect, useRef, useState } from "react";
import { X } from "@phosphor-icons/react";
import { Foto } from "./landing/Abertura.jsx";
import { useDialogo } from "./landing/dialogo.js";
import "./landing/modais.css";

/* Última oportunidade sem virar perseguição:
   - uma aparição por sessão;
   - desktop: saída real do ponteiro pelo topo, depois de tempo + leitura;
   - mobile: profundidade + tempo + inatividade, sem interceptar o botão Voltar;
   - se o TrialModal já foi aberto, este componente se aposenta na sessão. */

const CHAVE_VISTO = "omnimob:exit-intent:v1:visto";
const CHAVE_TRIAL = "omnimob:exit-intent:v1:trial";
const TEMPO_DESKTOP = 10_000;
const TEMPO_MOBILE = 15_000;
const OCIOSO_MOBILE = 9_000;
const LEITURA_DESKTOP = 0.25;
const LEITURA_MOBILE = 0.58;

function lerSessao(chave) {
  try {
    return window.sessionStorage.getItem(chave);
  } catch {
    return null;
  }
}

function gravarSessao(chave, valor = "1") {
  try {
    window.sessionStorage.setItem(chave, valor);
  } catch {
    // Navegação privada / storage bloqueado: o modal continua funcional.
  }
}

function progressoDaPagina() {
  const doc = document.documentElement;
  const rolavel = Math.max(1, doc.scrollHeight - window.innerHeight);
  return Math.min(1, Math.max(0, window.scrollY / rolavel));
}

export function ExitIntentModal({ trialAberto = false, onTeste }) {
  const [aberto, setAberto] = useState(false);
  const [luz, setLuz] = useState(false); // a foto da sala acesa já chegou
  const [ehMobile, setEhMobile] = useState(false);
  const caixa = useDialogo(aberto && !trialAberto);

  const nasceuEm = useRef(Date.now());
  const maiorProgresso = useRef(0);
  const trialJaAbriu = useRef(false);
  const bloqueado = useRef(false);

  const debug =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("exitdebug") === "1";

  /* Descobre o tipo de interação, não só a largura. Notebook estreito ainda tem
     mouse; tablet largo ainda pode ser toque. */
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 760px), (pointer: coarse)");
    const atualizar = () => setEhMobile(mq.matches);
    atualizar();
    mq.addEventListener?.("change", atualizar);
    return () => mq.removeEventListener?.("change", atualizar);
  }, []);

  /* Se o usuário já viu o convite nesta sessão ou já abriu o teste, não há
     motivo para insistir. O ?exitdebug=1 ignora isso só para desenvolvimento. */
  useEffect(() => {
    if (debug) {
      bloqueado.current = false;
      return;
    }
    bloqueado.current = Boolean(lerSessao(CHAVE_VISTO) || lerSessao(CHAVE_TRIAL));
  }, [debug]);

  /* O TrialModal é a conversão real. Uma vez que ele abriu, o exit intent perde
     permanentemente o direito de aparecer durante a sessão. */
  useEffect(() => {
    if (!trialAberto) return;
    trialJaAbriu.current = true;
    bloqueado.current = true;
    gravarSessao(CHAVE_TRIAL);
    setAberto(false);
  }, [trialAberto]);

  function podeAbrir({ mobile }) {
    if (aberto || bloqueado.current || trialAberto || trialJaAbriu.current) return false;
    if (document.visibilityState !== "visible") return false;

    const ativo = document.activeElement;
    if (ativo && (ativo.matches("input, textarea, select, [contenteditable='true']") || ativo.closest("dialog"))) {
      return false;
    }

    const decorrido = Date.now() - nasceuEm.current;
    if (mobile) {
      return decorrido >= TEMPO_MOBILE && maiorProgresso.current >= LEITURA_MOBILE;
    }
    return decorrido >= TEMPO_DESKTOP && maiorProgresso.current >= LEITURA_DESKTOP;
  }

  function mostrar() {
    if (aberto || trialAberto || trialJaAbriu.current) return;
    if (!debug && bloqueado.current) return;

    bloqueado.current = true;
    if (!debug) gravarSessao(CHAVE_VISTO);
    setAberto(true);
  }

  /* Desktop: exit intent de verdade. relatedTarget nulo significa que o ponteiro
     deixou o documento; clientY próximo de zero filtra a saída pela barra/aba,
     em vez de disparar quando a pessoa cruza uma lateral. */
  useEffect(() => {
    if (ehMobile) return undefined;

    const atualizarLeitura = () => {
      maiorProgresso.current = Math.max(maiorProgresso.current, progressoDaPagina());
    };

    const aoSair = (evento) => {
      atualizarLeitura();
      if (evento.relatedTarget !== null) return;
      if (evento.clientY > 10) return;
      if (!podeAbrir({ mobile: false })) return;
      mostrar();
    };

    atualizarLeitura();
    window.addEventListener("scroll", atualizarLeitura, { passive: true });
    document.addEventListener("mouseout", aoSair);

    return () => {
      window.removeEventListener("scroll", atualizarLeitura);
      document.removeEventListener("mouseout", aoSair);
    };
  }, [ehMobile, aberto, trialAberto, debug]);

  /* Mobile não tem "mouse saindo da janela". Em vez de sequestrar o botão
     Voltar, espera a pessoa realmente consumir a página e parar de interagir.
     Qualquer novo scroll/toque reinicia o relógio de inatividade. */
  useEffect(() => {
    if (!ehMobile) return undefined;

    let timer = 0;
    let ultimoMovimento = Date.now();

    const cancelar = () => {
      if (timer) window.clearTimeout(timer);
      timer = 0;
    };

    const agendar = () => {
      cancelar();
      maiorProgresso.current = Math.max(maiorProgresso.current, progressoDaPagina());

      if (aberto || bloqueado.current || trialAberto || trialJaAbriu.current) return;
      if (maiorProgresso.current < LEITURA_MOBILE) return;

      const faltaTempo = Math.max(0, TEMPO_MOBILE - (Date.now() - nasceuEm.current));
      const espera = Math.max(OCIOSO_MOBILE, faltaTempo);

      timer = window.setTimeout(() => {
        const ociosoHa = Date.now() - ultimoMovimento;
        if (ociosoHa < OCIOSO_MOBILE) {
          agendar();
          return;
        }
        if (podeAbrir({ mobile: true })) mostrar();
      }, espera);
    };

    const atividade = () => {
      ultimoMovimento = Date.now();
      agendar();
    };

    maiorProgresso.current = Math.max(maiorProgresso.current, progressoDaPagina());
    agendar();

    window.addEventListener("scroll", atividade, { passive: true });
    window.addEventListener("pointerdown", atividade, { passive: true });
    window.addEventListener("keydown", atividade);

    return () => {
      cancelar();
      window.removeEventListener("scroll", atividade);
      window.removeEventListener("pointerdown", atividade);
      window.removeEventListener("keydown", atividade);
    };
  }, [ehMobile, aberto, trialAberto, debug]);

  /* Atalho de teste: /?exitdebug=1 abre em ~700 ms, mesmo que a sessão já tenha
     visto o modal. Isso não altera storage e facilita comparar desktop/mobile. */
  useEffect(() => {
    if (!debug || trialAberto) return undefined;
    const id = window.setTimeout(() => setAberto(true), 700);
    return () => window.clearTimeout(id);
  }, [debug, trialAberto]);

  const fechar = () => setAberto(false);

  const testar = () => {
    fechar();
    onTeste?.(); // o teste abrindo é o que aposenta este convite na sessão
  };

  return (
    <dialog
      ref={caixa}
      className="lm lm--saida"
      aria-labelledby="ei-titulo"
      onClose={fechar}
      onClick={(e) => { if (e.target === e.currentTarget) fechar(); }}
    >
      <Foto nome="sala-apagada" loading="lazy" />
      <div className={`lm-acesa${luz ? " is-pronta" : ""}`}><Foto nome="sala-noite" loading="lazy" onLoad={() => setLuz(true)} /></div>
      <div className="lm-saida__texto">
        <h2 id="ei-titulo">Deixe a luz acesa.</h2>
        <p>Crie agora o ambiente da sua imobiliária e volte a ele quando quiser, por 14 dias. Sem cartão.</p>
        <div className="lp-botoes">
          <button type="button" className="lp-botao" onClick={testar}>Testar grátis</button>
          <button type="button" className="lp-botao lp-botao--vazado" onClick={fechar}>Continuar na página</button>
        </div>
      </div>
      <button type="button" className="lm-fechar" onClick={fechar} aria-label="Fechar"><X size="1.4em" weight="bold" /></button>
    </dialog>
  );
}
