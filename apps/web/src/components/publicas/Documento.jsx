import { Children, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { slugify } from "../../utils/slug";
import { PaginaPublica } from "../PaginaPublica.jsx";

const ABAS = [["Termos de uso", "/termos"], ["Privacidade", "/privacidade"]];
const idDa = ({ id, titulo }) => id || slugify(titulo);

/** Uma seção do documento. O índice sai dos títulos; `id` só quando alguém de fora aponta para ela. */
export const Secao = (props) => <section id={idDa(props)}><h2>{props.titulo}</h2>{props.children}</section>;

/* A linha que decide "estou lendo esta" desce com a página: parada no alto da tela, as últimas
   seções, que são curtas, nunca chegariam nela. */
function useSecaoAtual(texto) {
  const [atual, setAtual] = useState(null);
  useEffect(() => {
    const secoes = [...texto.current.querySelectorAll("section")];
    const ver = () => {
      const lido = window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const linha = window.innerHeight * (0.25 + 0.6 * lido);
      setAtual((secoes.findLast((s) => s.getBoundingClientRect().top < linha) ?? secoes[0]).id);
    };
    ver();
    window.addEventListener("scroll", ver, { passive: true });
    return () => window.removeEventListener("scroll", ver);
  }, []);
  return atual;
}

/** Termos e Privacidade: duas abas da mesma pasta, sobre a mesa. `cor` é a da mesa (`data-topo`). */
export function Documento({ titulo, subtitulo, descricao, cor, Desenho, atualizado, aviso, children }) {
  const { pathname } = useLocation();
  const texto = useRef(null);
  const indice = useRef(null);
  const atual = useSecaoAtual(texto);

  // O marcador de latão corre até a seção que está sendo lida.
  useEffect(() => {
    const item = indice.current.querySelector("[aria-current]")?.parentElement;
    if (!item) return;
    indice.current.style.setProperty("--y", `${item.offsetTop}px`);
    indice.current.style.setProperty("--h", `${item.offsetHeight}px`);
  }, [atual]);

  return (
    <PaginaPublica titulo={titulo} descricao={descricao}>
      <div className={`pp-mesa pp-mesa--${cor}`} data-topo={cor}>
        <header>
          <div>
            <h1>{titulo}</h1>
            <p>{subtitulo}</p>
          </div>
          <Desenho />
        </header>
        <nav className="pp-abas" aria-label="Documentos">
          {ABAS.map(([nome, para]) => <Link key={para} to={para} aria-current={para === pathname ? "page" : undefined}>{nome}</Link>)}
        </nav>
        <div className="pp-folha">
          <nav className="pp-indice" aria-label="Neste documento">
            <ol ref={indice}>
              {Children.toArray(children).map(({ props }) => (
                <li key={idDa(props)}><a href={`#${idDa(props)}`} aria-current={idDa(props) === atual || undefined}>{props.titulo}</a></li>
              ))}
            </ol>
          </nav>
          <article ref={texto}>
            <p className="pp-data">Última atualização: {atualizado}</p>
            <p className="pp-aviso"><strong>Antes de publicar:</strong> {aviso}</p>
            {children}
          </article>
        </div>
      </div>
    </PaginaPublica>
  );
}

const em = (x, y) => ({ transformOrigin: `${x}px ${y}px` });

/** O carimbo da casa. Com o ponteiro em cima, ele carimba de novo. */
export const Carimbo = () => (
  <svg className="pp-desenho" viewBox="0 0 360 300" aria-hidden="true">
    <g transform="rotate(5 200 190)">
      <path fill="#f1ecff" d="M58 62h264v260H58z" />
      <path fill="#c6bbf7" d="M84 94h132v11H84zM84 118h196v9H84zM84 138h170v9H84zM84 158h188v9H84z" />
      <g className="pp-marca" style={em(214, 224)}>
        <g transform="rotate(-11 214 224)" fill="none" stroke="#5f3bd2">
          <circle cx="214" cy="224" r="46" strokeWidth="5" /><circle cx="214" cy="224" r="36" strokeWidth="2" />
          <path fill="#5f3bd2" stroke="none" d="m214 200 24 20h-7v22h-34v-22h-7z" /><path fill="#f1ecff" stroke="none" d="M208 228h12v14h-12z" />
        </g>
      </g>
    </g>
    <g className="pp-carimbo" style={em(214, 224)}>
      <path fill="#0b0a12" d="M196 66q0-22 22-22t22 22q0 13-9 22-5 6-5 16v42h-16v-42q0-10-5-16-9-9-9-22z" />
      <path fill="#2b2350" d="M205 60q2-9 11-10-5 5-5 14 0 8 5 15-11-7-11-19z" />
      <path fill="#0b0a12" d="M176 146h84q8 0 8 8v20H168v-20q0-8 8-8z" /><path fill="#5f3bd2" d="M164 174h108v16H164z" />
    </g>
  </svg>
);

/** O cadeado e a chave dele. Com o ponteiro em cima, a chave entra e ele abre. */
export const Cadeado = () => (
  <svg className="pp-desenho" viewBox="0 0 360 300" aria-hidden="true">
    <path className="pp-arco" style={em(262, 150)} fill="none" stroke="#efeaff" strokeWidth="21" strokeLinecap="round" d="M150 168v-46q0-56 56-56t56 56v46" />
    <path fill="#b8942a" d="M116 160q0-16 16-16h148q16 0 16 16v140H116z" /><path fill="#d4af37" d="M116 160q0-16 16-16h140q16 0 16 16v140H116z" />
    <path fill="#0b0a12" d="M202 188a17 17 0 0 1 10 31l6 32h-32l6-32a17 17 0 0 1 10-31z" />
    <g className="pp-chave" style={em(202, 205)}>
      <path fill="#fff" fillRule="evenodd" d="M34 171a34 34 0 0 1 33 26h89v16h-10v14h-13v-14h-12v10h-13v-10H67a34 34 0 1 1-33-42zm0 20a14 14 0 1 0 0 28 14 14 0 0 0 0-28z" />
    </g>
  </svg>
);
