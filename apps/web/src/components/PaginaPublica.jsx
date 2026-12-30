import { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { useEsquemaDaOmnimob } from "../utils/esquemaDaOmnimob";
import { useSeo } from "../utils/seo";
import { EfeitosProvider } from "./Efeitos.jsx";
import { Rodape } from "./landing/Rodape.jsx";
import { Topo, useCorDoTopo } from "./landing/Topo.jsx";
import "./publicas/publicas.css";

/* ────────────────────────────────────────────────────────────────────────────
   Casca das páginas públicas que não são a landing: Vitrines, Sobre, Contato,
   Termos, Privacidade e o 404.

   Topo, rodapé, cores e botões são os da landing (`landing/base.css`); as cenas
   dela, não: quem abre a Política de Privacidade não baixa a página de vendas.

   ── POR QUE ESTAS PÁGINAS EXISTEM ──

   Uma landing de página única com âncoras é o formato que toda ferramenta
   gera. O que ela não tem é endereço: não dá para mandar "leia os termos" por
   e-mail, o buscador indexa um documento só, e não há onde publicar a política
   de privacidade, que a LGPD exige de quem trata dado de terceiro, e a
   Omnimob trata (os leads e clientes das imobiliárias).
   ──────────────────────────────────────────────────────────────────────────── */

const PAGINAS = [["Vitrines", "/vitrines"], ["Sobre", "/sobre"], ["Contato", "/contato"], ["Termos", "/termos"], ["Privacidade", "/privacidade"]];

export function PaginaPublica({ titulo, descricao, children }) {
  const raiz = useRef(null);
  const { pathname, hash } = useLocation();

  useEsquemaDaOmnimob();
  useSeo({ titulo: `${titulo} · Omnimob`, descricao, caminho: pathname });
  useCorDoTopo(raiz);

  /* A página é montada depois de o navegador procurar a âncora: quem chega por
     `/privacidade#exclusao-de-dados` (o endereço que a Meta manda) desce até ela
     aqui; quem chega sem âncora começa no topo, e não onde a página anterior parou. */
  useEffect(() => {
    const alvo = hash && document.getElementById(hash.slice(1));
    if (alvo) alvo.scrollIntoView({ behavior: "instant" });
    else window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, hash]);

  return (
    <EfeitosProvider>
      <div className="lp pp" ref={raiz}>
        <Topo marca="/" rotulo="Páginas da Omnimob" links={PAGINAS}>
          <Link className="lp-botao lp-botao--menor" to="/?teste=1">Testar grátis</Link>
        </Topo>
        <main>{children}</main>
        <Rodape />
      </div>
    </EfeitosProvider>
  );
}
