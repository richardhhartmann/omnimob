import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { api } from "../api";

/* O relatório abre como a pessoa deixou, também em outro computador.

   Fica no navegador na hora e no servidor um instante depois. O texto da busca
   NÃO é lembrado: abrir a lista filtrada por "Maria" sem ter pedido parece
   defeito, e não memória. */

const DIA_MS = 864e5;
export const hojeISO = () => new Date().toLocaleDateString("en-CA");
const somar = (dia, n) => new Date(Date.parse(dia) + n * DIA_MS).toISOString().slice(0, 10);
export const diasAtras = (n) => somar(hojeISO(), -n);

/** Os filtros guardados por cima do padrão. O período que terminava no dia em
 *  que foi salvo continua terminando hoje; o que começava num dia 1º ("desde o
 *  começo do ano") não anda. */
export function restaurar(padrao, guardado, hoje = hojeISO()) {
  if (!guardado?.filtros || typeof guardado.filtros !== "object") return padrao;
  const f = { ...padrao };
  // Só o que esta tela ainda tem, do mesmo tipo: filtro de versão antiga não entra.
  for (const k of Object.keys(padrao)) if (typeof guardado.filtros[k] === typeof padrao[k]) f[k] = guardado.filtros[k];
  if (f.ate && f.ate === guardado.dia) {
    f.ate = hoje;
    if (f.de && !f.de.endsWith("-01")) f.de = somar(f.de, Math.round((Date.parse(hoje) - Date.parse(guardado.dia)) / DIA_MS));
  }
  return f;
}

/**
 * Roda `aoChegar(parametros, state)` a cada chegada por um endereço novo, mesmo
 * com a tela já aberta: é por ele que a busca do painel (Ctrl+K) entrega o
 * termo, o dia ou a pergunta.
 */
export function useChegada(aoChegar) {
  const { search, state, key } = useLocation();
  const vista = useRef(null);
  useEffect(() => {
    if (vista.current === key) return;
    vista.current = key;
    aoChegar(new URLSearchParams(search), state);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** `[filtros, mudar({ campo: valor }, guardar)]`, lembrados por pessoa e por
 *  tela. Com `guardar` falso a mudança vale agora e não vira lembrança: é a de
 *  quem chegou por um link, e não a escolha da pessoa. */
export function useFiltrosLembrados(tela, session, padrao) {
  const chave = `omnimob_filtros_${session?.usuario?.id}_${tela}`;
  const [filtros, setFiltros] = useState(() => {
    let local = null;
    try { local = JSON.parse(localStorage.getItem(chave)); } catch { /* bloqueado ou estragado */ }
    const remoto = session?.usuario?.filtros?.[tela];
    // Os dois existem quando a pessoa usa dois computadores: vale o mais novo.
    return restaurar(padrao, remoto && (!local || remoto.dia > local.dia) ? remoto : local);
  });
  const primeira = useRef(true);
  const semGuardar = useRef(false);
  useEffect(() => {
    if (primeira.current || semGuardar.current) { primeira.current = semGuardar.current = false; return undefined; }
    const guardar = { filtros, dia: hojeISO() };
    try { localStorage.setItem(chave, JSON.stringify(guardar)); } catch { /* sem espaço: fica só no servidor */ }
    if (session?.demo) return undefined;
    const t = setTimeout(() => api.guardarFiltros(tela, guardar).catch(() => {}), 1500);
    return () => clearTimeout(t);
  }, [filtros]); // eslint-disable-line react-hooks/exhaustive-deps
  return [filtros, (mudanca, guardar = true) => { semGuardar.current = !guardar; setFiltros((f) => ({ ...f, ...mudanca })); }];
}
