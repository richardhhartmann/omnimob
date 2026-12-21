import { useEffect, useState } from "react";

/* O valor, só depois de a pessoa parar de mexer. É o que impede uma busca de
   virar uma ida ao servidor por tecla. */
export function useValorAtrasado(valor, espera = 350) {
  const [atrasado, setAtrasado] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setAtrasado(valor), espera);
    return () => clearTimeout(t);
  }, [valor, espera]);
  return atrasado;
}
