import { List } from "@phosphor-icons/react";
import { itensDaBarraInferior } from "../utils/barraInferior.js";

/* No celular a barra lateral vira esta: os atalhos de polegar e o Menu, que sobe com o resto das telas. */
export function BarraInferior({ grupos, menuAberto, aoAbrirMenu }) {
  return (
    <nav className="ds-inferior" aria-label="Atalhos">
      {itensDaBarraInferior(grupos).map(({ key, Icon, label, active, onClick, badge }) => (
        <button key={key} type="button" className={active ? "is-active" : ""} aria-current={active ? "page" : undefined} onClick={onClick}>
          <i><Icon size={23} weight={active ? "fill" : "regular"} />{badge > 0 ? <b>{badge > 99 ? "99+" : badge}</b> : null}</i>
          <span>{label}</span>
        </button>
      ))}
      <button type="button" onClick={aoAbrirMenu} aria-expanded={menuAberto} aria-controls="ds-navegacao"><i><List size={23} /></i><span>Menu</span></button>
    </nav>
  );
}
