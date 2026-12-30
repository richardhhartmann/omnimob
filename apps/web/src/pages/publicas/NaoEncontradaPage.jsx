import { Link } from "react-router-dom";
import { PaginaPublica } from "../../components/PaginaPublica.jsx";
import { Cabeca, CREME, em, peleDe, PRETO, T } from "../../components/landing/Pessoas.jsx";
import "../../components/publicas/corredor.css";

/* ────────────────────────────────────────────────────────────────────────────
   404: o endereço que não existe.

   ── POR QUE ELA PASSOU A EXISTIR ──

   O catch-all do roteador mandava tudo para `/` com um `<Navigate replace>`.
   Isso não é um 404: é um desaparecimento. Quem clicou num link velho de
   e-mail, num resultado de busca que envelheceu ou num endereço com um
   caractere errado caía na home sem nenhuma explicação, e a leitura natural é
   "o site perdeu a minha página", ou pior, "cliquei errado e nem percebi".

   O `replace` agravava: apagava o endereço torto do histórico, então o botão
   voltar também não levava de volta ao ponto de partida.

   ── O QUE ELA FAZ ──

   Diz o que houve, mostra o endereço tentado (é o que a pessoa vai colar ao
   pedir ajuda) e oferece as saídas que existem: as três portas do corredor. Sem
   humor no texto: quem chega aqui já está frustrado, e piada em tela de erro
   custa mais do que rende.
   ──────────────────────────────────────────────────────────────────────────── */

const PORTAS = [["Início", "Voltar ao começo do site", "/"], ["Vitrines", "Ver as que estão no ar", "/vitrines"], ["Contato", "Avisar do link quebrado", "/contato"]];

export function NaoEncontradaPage() {
  /* Lido na hora, e não por hook de rota: esta página é o fim da linha do
     roteador e não vai remontar com outro endereço. */
  const endereco = window.location.pathname;

  return (
    <PaginaPublica titulo="Página não encontrada" descricao="A página que você procura não foi encontrada no site da Omnimob.">
      <section className="pp-corredor" data-topo="lilas">
        <div className="pp-corredor__texto">
          <h1>Esta página não existe.</h1>
          <p>O endereço mudou de lugar, ou o link que trouxe você até aqui está incompleto.</p>
          <p>Você tentou abrir <code>{endereco}</code></p>
        </div>
        <div className="pp-portas">
          <div className="pp-falta" aria-hidden="true">
            <span>404</span>
            <Perdido />
          </div>
          {PORTAS.map(([nome, texto, para]) => (
            <Link key={para} to={para}>
              <strong>{nome}</strong>
              <i className="pp-vao"><i /></i>
              <small>{texto}</small>
            </Link>
          ))}
        </div>
      </section>
    </PaginaPublica>
  );
}

/** Quem procura a porta, com o endereço no papel. */
const Perdido = () => (
  <svg className="pp-perdido" viewBox="0 0 170 312">
    <ellipse cx="86" cy="303" rx="62" ry="7" fill="#14102a" opacity="0.2" />
    <T w="22" cor="#4a35a8" d="M70 206v84" /><T w="22" cor="#3f2ba0" d="M99 206v84" />
    <path fill={PRETO} d="M44 303v-4q1-11 14-11h24v15zM88 303v-15h24q13 0 14 11v4z" />
    <path fill={CREME} d="M46 122q0-26 26-26h25q26 0 26 26v92H46z" /><path fill="#e8d8ae" d="M46 160h77v9H46zM46 180h77v9H46z" />
    <g className="pp-perdido__cabeca" style={em(84, 74)}><g transform="translate(84 66) scale(2)"><Cabeca quem="cliente" /></g></g>
    <g className="pp-perdido__coca" style={em(116, 116)}><T w="15" cor={peleDe("cliente")} d="m146 96-32-46" /><circle cx="111" cy="46" r="8.500" fill={peleDe("cliente")} /><T w="17" cor="#efe3bf" d="m115 118 32-20" /></g>
    <g className="pp-perdido__papel" style={em(54, 122)}>
      <T w="17" cor="#efe3bf" d="m55 119-22 34" /><path fill="#fff" d="m18 122 44-8 10 54-44 8z" /><path fill="#b7a4f4" d="m26 131 26-5 1 5-26 5zM28 142l32-6 1 5-32 6zM30 153l20-4 1 5-20 4z" />
      <T w="14" cor={peleDe("cliente")} d="m34 158 9 6" />
    </g>
  </svg>
);
