import { useEffect, useRef, useState } from "react";

/* Sai do painel depois de tanto tempo sem ninguém mexer (`Tenant.inatividadeMin`).
   O servidor também encerra (`sessaoParada`); aqui é o que tira a TELA da frente
   de quem passa pelo computador.

   No último minuto a tela pergunta antes (`AvisoDeInatividade`): sair sem avisar
   levava junto o cadastro de quem só tinha parado para atender o telefone.

   O último uso fica no navegador, para uma aba em uso não derrubar a outra. */

const CHAVE = "omnimob_ultimo_uso";
const EVENTOS = ["pointerdown", "keydown", "wheel", "touchstart"];
export const AVISO_S = 60;

/** Quantos segundos faltam para encerrar; zero ou menos é "já venceu". */
export const segundosAte = (ultimoMs, minutos, agora = Date.now()) => Math.ceil((ultimoMs + minutos * 60_000 - agora) / 1000);

/** `restam` é nulo até o último minuto; depois, os segundos que faltam. */
export function useInatividade(minutos, { aoSair, aoContinuar }) {
  const [restam, setRestam] = useState(null);
  const de = useRef({});
  useEffect(() => { Object.assign(de.current, { aoSair, aoContinuar }); });
  useEffect(() => {
    if (!minutos) return undefined;
    let ultimo = Date.now(), gravado = 0, avisando = false;
    const outraAba = () => { try { return Number(localStorage.getItem(CHAVE)) || 0; } catch { return 0; } };
    const marcar = (agora = Date.now()) => {
      ultimo = agora;
      if (agora - gravado > 5000) { gravado = agora; try { localStorage.setItem(CHAVE, String(agora)); } catch { /* sem espaço: vale só nesta aba */ } }
    };
    const conferir = () => {
      const falta = segundosAte(Math.max(ultimo, outraAba()), minutos);
      if (falta <= 0) { de.current.aoSair(); return true; }
      avisando = falta <= AVISO_S;
      setRestam(avisando ? falta : null);
      return false;
    };
    /* Confere ANTES de marcar: o primeiro clique de quem voltou horas depois não
       pode renovar a sessão que já devia ter acabado. Com o aviso na tela, só a
       resposta a ele renova. */
    const usar = () => { if (!conferir() && !avisando) marcar(); };
    de.current.continuar = () => {
      if (conferir()) return;
      gravado = 0; marcar(); conferir();
      de.current.aoContinuar();
    };
    for (const e of EVENTOS) window.addEventListener(e, usar, { passive: true, capture: true });
    const t = setInterval(conferir, 1000);
    return () => { clearInterval(t); setRestam(null); for (const e of EVENTOS) window.removeEventListener(e, usar, { capture: true }); };
  }, [minutos]);
  return { restam, continuar: () => de.current.continuar?.() };
}
