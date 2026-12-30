import { useLayoutEffect, useRef } from "react";

/** Um `<dialog>` que segue o estado. Prender o Tab, fechar no Esc e devolver o foco a quem abriu são do navegador;
 *  quem usa liga o `onClose` ao próprio estado. */
export function useDialogo(aberto) {
  const caixa = useRef(null);
  useLayoutEffect(() => {
    if (!aberto) return undefined;
    const dialogo = caixa.current;
    dialogo.showModal();
    return () => dialogo.close();
  }, [aberto]);
  return caixa;
}
