import { useEffect, useRef } from "react";

/* Sai do painel depois de tanto tempo sem ninguém mexer (`Tenant.inatividadeMin`).
   O servidor também encerra (`sessaoParada`); aqui é o que tira a TELA da frente
   de quem passa pelo computador.

   O último uso fica no navegador, para uma aba em uso não derrubar a outra. */

const CHAVE = "omnimob_ultimo_uso";
const EVENTOS = ["pointerdown", "keydown", "wheel", "touchstart"];

export const venceu = (ultimoMs, minutos, agora = Date.now()) => agora - ultimoMs >= minutos * 60_000;

export function useInatividade(minutos, aoSair) {
  const sair = useRef(aoSair);
  useEffect(() => { sair.current = aoSair; });
  useEffect(() => {
    if (!minutos) return undefined;
    let ultimo = Date.now(), gravado = 0;
    const outraAba = () => { try { return Number(localStorage.getItem(CHAVE)) || 0; } catch { return 0; } };
    const conferir = () => { const passou = venceu(Math.max(ultimo, outraAba()), minutos); if (passou) sair.current(); return passou; };
    /* Confere ANTES de marcar: o primeiro clique de quem voltou horas depois não
       pode renovar a sessão que já devia ter acabado. */
    const usar = () => {
      if (conferir()) return;
      ultimo = Date.now();
      if (ultimo - gravado > 5000) { gravado = ultimo; try { localStorage.setItem(CHAVE, String(ultimo)); } catch { /* sem espaço: vale só nesta aba */ } }
    };
    for (const e of EVENTOS) window.addEventListener(e, usar, { passive: true, capture: true });
    const t = setInterval(conferir, 15_000);
    return () => { clearInterval(t); for (const e of EVENTOS) window.removeEventListener(e, usar, { capture: true }); };
  }, [minutos]);
}
