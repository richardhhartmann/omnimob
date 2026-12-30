import { SeletorDeEfeitos } from "../Efeitos.jsx";
import { comEscrita, Omnimob } from "./Escrita.jsx";
import { Destino } from "./Topo.jsx";

const SECOES = [["Divulgação", "#divulgacao"], ["Omniflow", "#omniflow"], ["Planos", "#planos"], ["Dúvidas", "#faq"]];
const LINKS = [
  ["A\u2002Omnimob", [["Vitrines publicadas", "/vitrines"], ["Sobre", "/sobre"], ["Contato", "/contato"]]],
  ["Documentos", [["Termos de uso", "/termos"], ["Privacidade", "/privacidade"]]],
];

/** O rodapé da landing e das páginas públicas. `naLanding` faz a primeira coluna rolar em vez de navegar. */
export function Rodape({ naLanding = false }) {
  const colunas = [naLanding ? ["Nesta página", SECOES] : ["Na página inicial", SECOES.map(([nome, para]) => [nome, `/${para}`])], ...LINKS];
  return (
    <footer className="lp-rodape" id="contato">
      <div className="lp-rodape__marca">
        <img src="/tipo_header_alt_credito.webp" alt="Omnimob" width="300" height="64" loading="lazy" />
        <p>O sistema da imobiliária, do cadastro à chave.</p>
        <a href="mailto:contato@omnimob.app">contato@omnimob.app</a>
      </div>
      {colunas.map(([titulo, itens]) => (
        <nav key={titulo} aria-label={titulo}>
          <strong>{comEscrita(titulo, true)}</strong>
          <ul>{itens.map(([nome, para]) => <li key={para}><Destino para={para}>{comEscrita(nome, true)}</Destino></li>)}</ul>
        </nav>
      ))}
      <div className="lp-rodape__pe"><span>© {new Date().getFullYear()}&ensp;<Omnimob aberta /></span><SeletorDeEfeitos /></div>
    </footer>
  );
}
