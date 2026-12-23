import { useSyncExternalStore } from "react";
import { VitrineProvider } from "../components/showcase/contexto.jsx";
import { assinarPecaArmada, pecaArmada } from "./pecaArmada.js";

/* ────────────────────────────────────────────────────────────────────────────
   A PEÇA DA GAVETA, MONTADA ANTES DE EXISTIR.

   A prévia do arrasto mostra uma CÓPIA da peça no lugar onde ela vai cair. Para
   uma peça que já está na página, a cópia sai dela mesma; vinda da gaveta não
   havia de onde copiar, e a prévia mostrava só uma faixa com o nome.

   Aqui a peça é desenhada de verdade, escondida dentro da própria prancheta:
   o MESMO `render` e os mesmos valores de estreia que o Puck usa ao soltar, com
   o tema, a imobiliária e o acervo da página em volta. Nada entra no documento,
   então o autosave e o desfazer não enxergam.

   `modo="public"`: a prévia é a peça pronta, sem os botões de edição.
   ──────────────────────────────────────────────────────────────────────────── */

let tipoNaMao = null;
const ouvintes = new Set();

/** O cartão da gaveta que a pessoa apertou; `null` quando o gesto acaba. */
export function ensaiarPeca(tipo) {
  if (tipoNaMao === tipo) return;
  tipoNaMao = tipo;
  for (const ouvinte of ouvintes) ouvinte();
}

/* A peça arrastada ou a que está armada para o clique. */
const tipoAgora = () => tipoNaMao || pecaArmada()?.tipo || null;

function assinar(ouvinte) {
  ouvintes.add(ouvinte);
  const cancelar = assinarPecaArmada(ouvinte);
  return () => { ouvintes.delete(ouvinte); cancelar(); };
}

export function EnsaioDaPeca({ componentes, tenantSlug, dados }) {
  const tipo = useSyncExternalStore(assinar, tipoAgora);
  const peca = tipo ? componentes[tipo] : null;
  if (!peca) return null;
  const Peca = peca.render;
  return (
    <div className="puck-ensaio" aria-hidden="true">
      <div>
        <VitrineProvider modo="public" tenantSlug={tenantSlug} dados={dados}>
          <Peca key={tipo} {...peca.defaultProps} id="ensaio" />
        </VitrineProvider>
      </div>
    </div>
  );
}

/** A peça montada na largura em que vai entrar: `{ copia, altura }`. Nulo quando
 *  ela não tem o que mostrar (Destaques nasce vazio) — aí vale a faixa com o nome. */
export function pecaMontada(doc, largura) {
  const caixa = doc.querySelector(".puck-ensaio > div");
  if (!caixa?.firstElementChild) return null;
  caixa.style.width = `${largura}px`;
  const altura = caixa.offsetHeight;
  return altura > 8 ? { copia: caixa.firstElementChild, altura } : null;
}
