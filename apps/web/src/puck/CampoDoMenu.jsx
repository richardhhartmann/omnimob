import { X } from "@phosphor-icons/react";
import { DESTINOS_DO_MENU, MENU_PADRAO } from "../components/showcase/menuDoCabecalho.js";

/* Os itens do menu do cabeçalho. Campo próprio, e não o `array` do Puck: a
   página de quem nunca mexeu mostra três itens, e o `array` abriria vazio. */
const TETO = 6;

function Menu({ value, onChange, readOnly }) {
  const itens = Array.isArray(value) ? value : MENU_PADRAO;
  const mudar = (i, parcial) => onChange(itens.map((item, j) => (j === i ? { ...item, ...parcial } : item)));
  return (
    <div className="editor-field puck-alternador">
      <span className="puck-alternador__rotulo">Menu</span>
      <ul className="puck-itens">
        {itens.map((item, i) => (
          <li key={i}>
            <input value={item.rotulo} maxLength={24} disabled={readOnly} aria-label={`Nome do item ${i + 1}`} onChange={(e) => mudar(i, { rotulo: e.target.value })} />
            <select value={item.destino} disabled={readOnly} aria-label={`Para onde o item ${i + 1} leva`} onChange={(e) => mudar(i, { destino: e.target.value })}>
              {Object.entries(DESTINOS_DO_MENU).map(([valor, d]) => <option key={valor} value={valor}>{d.rotulo}</option>)}
            </select>
            <button type="button" disabled={readOnly} aria-label={`Tirar ${item.rotulo || "o item"} do menu`} onClick={() => onChange(itens.filter((_, j) => j !== i))}>
              <X size={13} />
            </button>
          </li>
        ))}
      </ul>
      {itens.length < TETO && !readOnly ? (
        <span className="puck-campo-cor__acoes">
          <button type="button" className="puck-campo-cor__limpar" onClick={() => onChange([...itens, { rotulo: "Equipe", destino: "equipe" }])}>
            adicionar item
          </button>
        </span>
      ) : null}
      <p className="puck-alternador__apoio">Cada item leva até uma peça desta página. No celular o menu não aparece, só o botão.</p>
    </div>
  );
}

export const campoMenu = { type: "custom", label: "Menu", render: (props) => <Menu {...props} /> };
