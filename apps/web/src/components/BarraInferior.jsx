import { List } from "@phosphor-icons/react";
import { itensDaBarraInferior } from "../utils/barraInferior.js";

/* No celular a barra lateral vira gaveta, e estes são os atalhos de polegar. */
export function BarraInferior({ grupos, menuAberto, aoAbrirMenu }) {
  return (
    <nav className="ds-inferior" aria-label="Atalhos">
      {itensDaBarraInferior(grupos).map(({ key, Icon, label, active, onClick, badge }) => (
        <button key={key} type="button" className={active ? "is-active" : ""} aria-current={active ? "page" : undefined} onClick={onClick}>
          <Icon size={21} weight={active ? "fill" : "regular"} />
          <span>{label}</span>
          {badge > 0 ? <i aria-hidden="true" /> : null}
        </button>
      ))}
      <button type="button" onClick={aoAbrirMenu} aria-expanded={menuAberto} aria-controls="ds-navegacao"><List size={21} /><span>Menu</span></button>
    </nav>
  );
}
