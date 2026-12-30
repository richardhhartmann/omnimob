import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { List, X } from "@phosphor-icons/react";
import { comEscrita } from "./Escrita.jsx";
import "./base.css";

/** O cabeçalho da landing e das páginas públicas. `marca` é para onde o logo leva; quem usa põe o botão do teste em `children`. */
export function Topo({ marca, rotulo, links, children }) {
  const { pathname } = useLocation();
  return (
    <header className="lp-topo">
      <Destino className="lp-topo__marca" para={marca} aria-label="Omnimob, início">
        <img src="/tipo_header_alt_credito.webp" alt="" />
        <img src="/tipo_header_alt_dark_credito.webp" alt="" />
      </Destino>
      {/* No celular os links moram num painel (`popover`), que o `base.css` abre em coluna; no computador o atributo não muda nada. */}
      <nav id="lp-menu" popover="auto" aria-label={rotulo} onClick={(ev) => { if (ev.target.closest("a")) ev.currentTarget.hidePopover?.(); }}>
        {links.map(([nome, para]) => <Destino key={para} para={para} aria-current={para === pathname ? "page" : undefined}>{comEscrita(nome, true)}</Destino>)}
        <Link className="lp-topo__entrar" to="/login">Entrar</Link>
      </nav>
      <Link className="lp-topo__entrar" to="/login">Entrar</Link>
      {children}
      <button type="button" className="lp-topo__menu" popovertarget="lp-menu" aria-label="Menu"><List size={26} weight="bold" /><X size={24} weight="bold" /></button>
    </header>
  );
}

/** Âncora da própria página ou rota do site: `#planos` rola, `/sobre` navega. */
export const Destino = ({ para, ...resto }) => (para.startsWith("#") ? <a href={para} {...resto} /> : <Link to={para} {...resto} />);

/** O trecho que está debaixo do topo diz a cor dele (`data-topo`). Um pode estar dentro do outro: vale o último na ordem da página. */
export function useCorDoTopo(raiz, muda) {
  useEffect(() => {
    const trechos = [...raiz.current.querySelectorAll("[data-topo]")];
    const embaixo = new Set();
    const io = new IntersectionObserver((entradas) => {
      for (const e of entradas) embaixo[e.isIntersecting ? "add" : "delete"](e.target);
      const atual = trechos.findLast((t) => embaixo.has(t));
      if (atual) raiz.current.dataset.topo = atual.dataset.topo;
    }, { rootMargin: "-4% 0px -95% 0px" });
    trechos.forEach((t) => io.observe(t));
    return () => io.disconnect();
  }, [muda]);
}
