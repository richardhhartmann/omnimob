import { startTransition, useEffect, useState } from "react";
import { MINIMO, nivelManual } from "./capacidadeDaMaquina";

/* ────────────────────────────────────────────────────────────────────────────
   A troca entre as páginas do site: um elevador. Cada página é um andar, o topo é
   a cabine, parada, e a laje passa entre as duas. O desenho está no `base.css`
   (`data-andar`), sobre a View Transitions API: quem anda são duas fotos da tela.

   O endereço muda no clique, e a página, só quando a próxima já desceu da rede e
   se montou. Por isso o App desenha a página MOSTRADA, e não a do endereço. Vale
   para o link, para o "voltar" do navegador e para o `navigate`.
   ──────────────────────────────────────────────────────────────────────────── */

/** "sobe", "desce" ou nulo, quando não há viagem. A ordem de `telas` é a dos andares. */
export function sentido(de, para, telas) {
  const andares = Object.keys(telas);
  const [a, b] = [andares.indexOf(de), andares.indexOf(para)];
  if (a < 0 || b < 0 || a === b) return null;
  return b > a ? "sobe" : "desce";
}

const podeAnimar = () =>
  Boolean(document.startViewTransition) && nivelManual() !== MINIMO && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let ultima = null; // a viagem em curso: só ela limpa o `data-andar`
let chegou = null; // avisa o navegador que a página nova está pronta para a foto

/** A página antiga está saindo do documento neste instante. */
export const trocando = () => chegou !== null;

/** O endereço cuja página deve estar na tela agora. `telas` é `{ caminho: telaTardia }`. */
export function usePaginaMostrada(endereco, telas) {
  const [mostrada, setMostrada] = useState(endereco);
  const andar = podeAnimar() ? sentido(mostrada.pathname, endereco.pathname, telas) : null;
  if (!andar && mostrada !== endereco) setMostrada(endereco);

  useEffect(() => {
    if (!andar) return undefined;
    let vivo = true;
    const raiz = document.documentElement;
    // O pedaço que não desce segue adiante: quem mostra a falha é o `LimiteDeErro`.
    telas[endereco.pathname].baixar().catch(() => {}).then(() => {
      if (!vivo) return;
      raiz.dataset.andar = andar;
      raiz.dataset.partindo = ""; // só na foto da página que sai
      const viagem = document.startViewTransition(() => {
        delete raiz.dataset.partindo;
        return vivo && new Promise((ok) => {
          chegou = ok;
          window.scrollTo({ top: 0, behavior: "instant" }); // a página que chega se mede ao montar
          startTransition(() => setMostrada(endereco));
        });
      });
      const fim = () => { if (viagem === ultima) delete raiz.dataset.andar; };
      ultima = viagem;
      viagem.ready.catch(() => {}); // outro clique no meio do caminho cancela esta
      viagem.finished.then(fim, fim);
    });
    return () => { vivo = false; };
  }, [endereco, andar]); // eslint-disable-line react-hooks/exhaustive-deps

  // Efeito do pai roda depois dos efeitos da página: ela já se montou e já rolou até o lugar.
  useEffect(() => { chegou?.(); chegou = null; }, [mostrada]);

  return andar ? mostrada : endereco;
}
