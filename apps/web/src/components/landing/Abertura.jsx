import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowsOutLineVertical, Binoculars, CaretLeft, CaretRight, Check, CookingPot, Door, Plus, Rows, Sparkle, Sun } from "@phosphor-icons/react";
import { Omnimob } from "./Escrita.jsx";
import { mergulhar } from "./mergulho.js";
import { splashNaTela } from "./omnimobSplash.js";
import { useCena } from "./rolagem.js";

const MADRUGADA = { hora: 5.3, fachada: true, com142: true, mergulho: 0, afasta: 0, sobe: 0, luz: 1, acesas: 0.12, passeio: 0 };

const Campo = ({ rotulo, children, className = "" }) => (
  <div className={`lp-campo ${className}`}><span>{rotulo}</span><b>{children}</b></div>
);

/* As duas fotos do 142: `vazia` é a original (paul.wasneski, em domínio público no Flickr) e
   `sala` é a mesma foto com os móveis que uma IA pôs (FLUX.2 klein). Daqui para baixo, a página usa a `sala`.
   Nas miniaturas da ficha é o contrário: a mobiliada é a original, e a `-vazio` é a que a IA esvaziou.
   Elas enchem a tela: a `-g` é a do monitor grande. */
export const Foto = ({ nome, ...img }) => (
  <picture>
    <source srcSet={`/landing/${nome}.avif 1920w, /landing/${nome}-g.avif 2880w`} sizes="100vw" type="image/avif" />
    <img src={`/landing/${nome}-p.webp`} alt="" {...img} />
  </picture>
);

/* Retrato da ficha do painel (mesmos campos, mesmas etapas), já preenchida:
   quem a faz chegar até aqui é o `mergulho.js`. */
const Ficha = () => (
  <div className="lp-ficha">
    <div className="lp-ficha__sombra" />
    <div className="lp-ficha__folha">
      <div className="lp-ficha__topo">
        <strong>Novo imóvel</strong>
        <ol>
          {["Identificação", "Localização", "Detalhes", "Divulgar"].map((p) => (
            <li key={p}><i><Check size={10} weight="bold" /></i>{p}</li>
          ))}
        </ol>
      </div>
      <div className="lp-ficha__fotos">
        <div className="lp-ficha__foto">
          <img src="/landing/sala-p.webp" alt="" />
          <img className="lp-ficha__vazia" src="/landing/vazia-p.webp" alt="" />
          <span className="lp-ficha__mobiliar"><Sparkle size={13} weight="fill" /> Mobiliar com IA</span>
        </div>
        <div className="lp-ficha__mini">
          {["quarto", "banheiro", "varanda"].map((f) => (
            <div key={f}>
              <img src={`/landing/mini-${f}.webp`} alt="" />
              <i><Sparkle size={10} weight="fill" /></i>
              <img className="lp-ficha__vazia" src={`/landing/mini-${f}-vazio.webp`} alt="" />
            </div>
          ))}
          <span><Plus size={18} /></span>
        </div>
        <p className="lp-ficha__ia"><Sparkle size={16} weight="fill" /> Título, descrição e detalhes sugeridos pelas fotos</p>
      </div>
      <div className="lp-ficha__campos">
        <Campo rotulo="Título"><span className="lp-digita">Apartamento ensolarado de 3 quartos</span></Campo>
        <div className="lp-ficha__quatro">
          <Campo rotulo="Quartos">3</Campo>
          <Campo rotulo="Suítes">1</Campo>
          <Campo rotulo="Vagas">2</Campo>
          <Campo rotulo="Área">96 m²</Campo>
        </div>
        <Campo rotulo="Descrição" className="lp-campo--alto">
          <span className="lp-digita">
            Sala com janelas do piso ao teto, sol da manhã e piso de madeira. Cozinha integrada,
            varanda e vista livre do 14º andar.
          </span>
        </Campo>
        <div className="lp-ficha__detalhes">
          {["Vista livre", "Sol da manhã", "Cozinha integrada"].map((d) => <span key={d}>{d}</span>)}
        </div>
        <div className="lp-ficha__dois">
          <Campo rotulo="Bairro">Vila Mariana</Campo>
          <Campo rotulo="Preço" className="lp-campo--preco"><span className="lp-digita">R$ 920.000</span></Campo>
        </div>
      </div>
      <div className="lp-ficha__pe">
        <span>Apartamento 142</span>
        <span className="lp-acao lp-ficha__publicar">
          <span>Publicar imóvel</span>
          <span><Check size={15} weight="bold" /> Publicado</span>
        </span>
      </div>
    </div>
  </div>
);

export const Cursor = () => (
  <svg className="lp-cursor" viewBox="0 0 28 32" width="28" height="32">
    <path d="M4 2.5v22.2l5.9-5.1 3.7 8.6 4.4-1.9-3.6-8.4 7.8-.7z" fill="#17132a" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
  </svg>
);

// O que a IA enxerga na foto: o ponto, em % dela, e a altura da haste. Só entre 28% e 78% da altura:
// num monitor largo, a foto passa da tela em cima e embaixo.
const VISTAS = [
  ["Vista livre", Binoculars, 21, 47.5, 74],
  ["Janelas do piso ao teto", ArrowsOutLineVertical, 12.5, 68.5, 58],
  ["Sol da manhã", Sun, 39, 77, 52],
  ["Varanda", Door, 52.6, 56, 74],
  ["Cozinha integrada", CookingPot, 76, 53.5, 74],
  ["Piso de madeira", Rows, 71, 77.5, 52],
];

/** O 142 à noite, visto da rua; a rolagem entra pela janela e a sala vira a foto da ficha. */
export function Abertura({ aoTestar, aoVerPorDentro }) {
  const raiz = useRef(null);
  useCena(raiz, mergulhar, MADRUGADA);
  // Sem animação ninguém leva o logo da abertura embora.
  useEffect(() => { if (!("animada" in raiz.current.dataset)) splashNaTela()?.remove(); }, []);

  return (
    <section className="lp-abertura" id="abertura" data-topo="ceu" ref={raiz}>
      {/* Daqui para baixo o topo da página precisa de fundo: a cena já não está parada atrás dele. */}
      <span className="lp-abertura__saida" data-topo="manha" />
      <div className="lp-palco">
        <canvas className="lp-cidade" aria-hidden="true" />
        <div className="lp-cena lp-heroi">
          <div className="lp-texto">
            <h1>O sistema da imobiliária, do cadastro à chave.</h1>
            <p>Este é o apartamento 142. Role a página e acompanhe o que a <Omnimob /> faz por ele, da primeira foto até a comissão dividida.</p>
            <div className="lp-botoes">
              <button type="button" className="lp-botao" onClick={() => aoTestar("", "hero")}>Testar grátis por 14 dias</button>
              <Link className="lp-botao lp-botao--vazado" to="/demo" onClick={() => aoVerPorDentro("hero")}>Ver o painel por dentro</Link>
            </div>
            <p className="lp-nota">Sem cartão e sem fidelidade.</p>
          </div>
          <span className="lp-rola" aria-hidden="true"><i /></span>
        </div>

        <div className="lp-cena lp-cadastro">
          <div className="lp-texto">
            <time>Dia 1, 7h40</time>
            <h2>Ele entra uma vez.</h2>
            <p>
              Fotos, endereço, metragem e preço numa ficha só. No plano Premium, a inteligência artificial lê as fotos e
              deixa título, descrição e detalhes prontos para você revisar.
            </p>
          </div>
          <div className="lp-mesa" aria-hidden="true"><Ficha /></div>
        </div>

        <div className="lp-cena lp-mobilia">
          <div className="lp-texto">
            <h2>Está vazio?<br />A IA põe <br />os móveis.</h2>
            <p>É a mesma foto: a mesma janela, a mesma cozinha, o mesmo sol no piso. Quem vê o anúncio já se imagina morando ali.</p>
          </div>
          <div className="lp-mesa" aria-hidden="true">
            <div className="lp-cortina">
              <Foto nome="vazia" />
              <span className="lp-cortina__selo">Foto original</span>
              <div className="lp-cortina__depois">
                <div>
                  <Foto nome="sala" />
                  <span className="lp-cortina__selo"><Sparkle size={15} weight="fill" /> Mobiliada por IA</span>
                </div>
              </div>
              <div className="lp-cortina__puxador"><i><CaretLeft size={15} weight="bold" /><CaretRight size={15} weight="bold" /></i></div>
            </div>
          </div>
        </div>

        <div className="lp-foto" aria-hidden="true">
          <Foto nome="vazia" />
          <div className="lp-foto__vistas">
            {VISTAS.map(([v, Icone, x, y, haste]) => (
              <span key={v} className="lp-vista" style={{ left: `${x}%`, top: `${y}%`, "--haste": haste }}>
                <i /><s /><b><Icone weight="fill" />{v}</b>
              </span>
            ))}
          </div>
          <div className="lp-foto__caixilho" />
          <div className="lp-foto__noite" />
        </div>
        <div className="lp-marcador" aria-hidden="true">Apartamento 142<i /></div>
        <div className="lp-mesa lp-mao" aria-hidden="true"><Cursor /></div>
      </div>
    </section>
  );
}
