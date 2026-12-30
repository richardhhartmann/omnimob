import {
  ArrowUUpLeft, ArrowUUpRight, CaretDown, ColumnsPlusRight, Copy, DotsSixVertical, LockSimple, MagnifyingGlass, MapPin, Trash,
} from "@phosphor-icons/react";
import { gsap } from "gsap";
import { WhatsappMarca } from "../../utils/marcasDeRede.jsx";
import { WIDGET_LIBRARY } from "../builder/data/biblioteca.jsx";
import { Cursor } from "./Abertura.jsx";

/* ────────────────────────────────────────────────────────────────────────────
   O site da Casa Aurora dentro do editor de páginas. É um retrato do editor de
   verdade (`pages/VitrinePuckPage.jsx`): as miniaturas da gaveta são as dele, e
   cada gesto daqui existe lá, com o mesmo nome.

   O CSS desenha a página já pronta e publicada. Quem a desarruma e a refaz, com a
   rolagem, é `editar`.
   ──────────────────────────────────────────────────────────────────────────── */

const [VINHO, VERDE] = [328, 162]; // a cor do site é um tom só (`--tom`): arrastar na faixa passa pelos do meio
const naFaixa = (tom) => tom / 360;
const naLargura = (porcento) => (porcento - 40) / 60; // o controle do editor vai de 40% a 100%

/** A linha do tempo da edição, para entrar na do carrossel. */
export function editar(q) {
  const tl = gsap.timeline({ defaults: { ease: "none" } });
  const um = (s) => q(s)[0];
  const [site, editor, barra] = [um(".lp-site"), um(".lp-editor"), um(".lp-site__barra")];
  const [mao, ponta, falas] = [um(".lp-dedo"), um(".lp-dedo .lp-cursor"), q(".lp-fala")];
  const bloco = (nome) => um(`.lp-bloco.em-${nome}`);
  const ficha = (nome) => um(`[data-ficha="${nome}"]`);
  const [titulo, busca, imoveis, equipe, mapa, aviso, texto] = ["titulo", "busca", "imoveis", "equipe", "mapa", "aviso", "texto"].map(bloco);

  // Um ponto da peça (`fx` e `fy` vão de 0 a 1), em pixels do site e sem contar o que o GSAP deslocou.
  const onde = (el, fx = 0.5, fy = 0.5) => {
    let [x, y] = [el.offsetWidth * fx, el.offsetHeight * fy];
    for (let n = el; n !== site; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
    return { x, y };
  };
  const vai = ({ x, y }, em, duration, dy = 0) => tl.to(mao, { x, y: y + dy, duration, ease: "power2.inOut" }, em);
  const aperta = (em) => tl.to(ponta, { scale: 0.8, duration: 1 }, em);
  const solta = (em) => tl.to(ponta, { scale: 1, duration: 1 }, em);
  const clica = (em) => { aperta(em); solta(em + 1); };
  const fala = (n, de, ate) => tl.to(falas[n], { autoAlpha: 1, duration: 1.5 }, de).to(falas[n], { autoAlpha: 0, duration: 1.5 }, ate);
  // Escolher uma peça acende o contorno dela e troca o inspetor.
  const escolhe = (nome, de, ate, qual = "peca") => {
    const acende = [bloco(nome).querySelector(".lp-bloco__escolhido"), ficha(qual), um(`[data-nome="${nome}"]`)].filter(Boolean);
    gsap.set(acende, { autoAlpha: 0 });
    tl.set(bloco(nome), { zIndex: 4 }, de).to(acende, { autoAlpha: 1, duration: 0.6 }, de).to(ficha("pagina"), { autoAlpha: 0, duration: 0.6 }, de)
      .to(acende, { autoAlpha: 0, duration: 0.6 }, ate).to(ficha("pagina"), { autoAlpha: 1, duration: 0.6 }, ate).set(bloco(nome), { zIndex: 1 }, ate + 0.6);
  };
  const exclui = (peca, em) => tl.to(peca, { autoAlpha: 0, scale: 0.96, duration: 1.6 }, em);
  // Os blocos de baixo ocupam o lugar que vagou, ou abrem um.
  const ajeita = (lugares, em, duration = 4) => lugares.forEach(([peca, y]) => tl.to(peca, { y, duration, ease: "power2.inOut" }, em));

  // A página de antes: vinho, com um aviso velho no alto e a busca perdida lá embaixo.
  gsap.set(site, { "--tom": VINHO });
  gsap.set(titulo, { y: 38 });
  gsap.set(imoveis, { x: 140, y: -18, width: 420 });
  gsap.set(texto, { y: 38 });
  gsap.set(busca, { y: 270 });
  gsap.set([equipe, mapa, um(".lp-site__capa"), um(".lp-tonalidade"), falas, mao, q(".lp-vaga"), q(".lp-fantasma")], { autoAlpha: 0 });
  gsap.set(equipe, { width: 700, "--largo": 1 });
  gsap.set(mapa, { x: 350 });
  gsap.set(mao, { x: 640, y: 620 });

  // O editor se abre em volta do site. Os dois recortes vão escritos por extenso, senão o navegador os abrevia e o GSAP não os interpola.
  const [gaveta, inspetor] = [um(".lp-gaveta"), um(".lp-inspetor")];
  const [recolhido, aberto] = [{ clipPath: "inset(0px 232px 14px 196px round 14px)" }, { clipPath: "inset(0px 0px 0px 0px round 16px)" }];
  const correr = { duration: 9, ease: "power2.inOut" };
  tl.fromTo(editor, recolhido, { ...aberto, ...correr }, 0)
    .fromTo(gaveta, { x: 90 }, { x: 0, ...correr }, 0).fromTo(inspetor, { x: -90 }, { x: 0, ...correr }, 0)
    .to(barra, { autoAlpha: 0, duration: 4 }, 1)
    .to(mao, { autoAlpha: 1, duration: 2 }, 5);

  // Fora o aviso velho, e fora o texto que ninguém lê.
  const lixeira = (peca, dy, em) => vai(onde(peca.querySelector(".is-lixo")), em, 4, dy);
  vai(onde(aviso, 0.62), 5, 7); fala(0, 8, 19);
  escolhe("aviso", 12, 20);
  lixeira(aviso, 0, 13.5); clica(18);
  exclui(aviso, 19.5);
  ajeita([[titulo, 0], [imoveis, -56], [texto, 0], [busca, 232]], 20.5);

  vai(onde(texto, 0.66), 22, 6); fala(1, 24, 34);
  escolhe("texto", 28, 35);
  lixeira(texto, 0, 29); clica(33);
  exclui(texto, 34.5);
  ajeita([[busca, 150]], 35.5);

  // A busca sobe para baixo do título, e os imóveis abrem espaço.
  const alca = onde(busca, 0.3);
  vai(alca, 37, 5, 150); fala(2, 38, 56);
  escolhe("busca", 42, 60); aperta(42.5);
  tl.fromTo(busca, { boxShadow: "0px 0px 0px 0px rgba(23, 19, 42, 0)" }, { scale: 1.03, rotation: -1.3, boxShadow: "0px 24px 40px -14px rgba(23, 19, 42, 0.55)", duration: 2 }, 43)
    .to(um(".lp-vaga.em-busca"), { autoAlpha: 1, duration: 1.5 }, 48).to(um(".lp-vaga.em-busca"), { autoAlpha: 0, duration: 1 }, 57)
    .to(busca, { y: 0, duration: 11, ease: "sine.inOut" }, 45).to(mao, { y: alca.y, duration: 11, ease: "sine.inOut" }, 45)
    .to(busca, { scale: 1, rotation: 0, boxShadow: "0px 0px 0px 0px rgba(23, 19, 42, 0)", duration: 2, ease: "power2.out" }, 56.5);
  solta(56.5);
  ajeita([[imoveis, 0]], 49, 5);

  // Os imóveis ganham a largura toda, no controle do inspetor.
  const trilho = um('[data-ficha="imoveis"] .lp-deslizante');
  vai(onde(imoveis), 60, 5); fala(3, 70, 87); clica(65);
  escolhe("imoveis", 66, 88, "imoveis");
  vai(onde(trilho, naLargura(60)), 68, 6); aperta(74);
  const abre = { duration: 11, ease: "sine.inOut" };
  tl.to(mao, { x: onde(trilho, 1).x, ...abre }, 75)
    .fromTo(trilho, { "--em": naLargura(60) }, { "--em": 1, ...abre }, 75)
    .fromTo(um('[data-ficha="imoveis"] .lp-ajuste b > span'), { textContent: 60 }, { textContent: 100, snap: { textContent: 1 }, ...abre }, 75)
    .to(imoveis, { width: 700, x: 0, ...abre }, 75);
  solta(86);

  // Peças novas, da gaveta: a equipe embaixo de tudo, na largura toda, e o mapa ao lado dela. `larga` é quando a mão solta.
  const traz = (tipo, peca, ate, em, larga) => {
    const [cartao, fantasma] = q(`[data-peca="${tipo}"]`);
    const [de, canto] = [onde(cartao), onde(cartao, 0, 0)];
    const leva = { duration: 10, ease: "sine.inOut" };
    vai(de, em, 7); aperta(em + 7);
    tl.set(fantasma, { x: canto.x, y: canto.y }, em + 7)
      .to(fantasma, { autoAlpha: 1, rotation: -3, duration: 1 }, em + 7)
      .to(mao, { x: ate.x, y: ate.y, ...leva }, em + 8)
      .to(fantasma, { x: canto.x + ate.x - de.x, y: canto.y + ate.y - de.y, ...leva }, em + 8)
      .to(peca, { autoAlpha: 0.45, duration: 2 }, em + 14)
      .to(fantasma, { autoAlpha: 0, scale: 0.9, duration: 1.4 }, larga)
      .to(peca, { autoAlpha: 1, duration: 1.4 }, larga);
    solta(larga);
  };
  traz("team", equipe, onde(equipe), 88.5, 106.9); fala(4, 90, 106);
  escolhe("equipe", 108, 116);
  traz("map", mapa, onde(mapa), 109.5, 135); fala(5, 111, 133.5);
  // A equipe se ajeita sozinha: antes de a mão soltar, o mapa já vem empurrando.
  const cede = { duration: 11, ease: "sine.inOut" };
  tl.to(equipe, { width: 350, "--largo": 0, ...cede }, 122.5).to(mapa, { x: 0, ...cede }, 122.5);
  escolhe("mapa", 136.5, 141);

  // Uma foto na capa.
  vai(onde(titulo, 0.62), 137.5, 5); fala(6, 139.5, 154.5); clica(142.5);
  escolhe("titulo", 143.5, 161.5, "titulo");
  vai(onde(um(".lp-fotos"), 0.76, 0.76), 145.5, 6); clica(151.5);
  tl.fromTo(um(".lp-fotos i"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6 }, 152.5)
    .to(um(".lp-site__capa"), { autoAlpha: 1, duration: 5 }, 153)
    .fromTo(um(".lp-site__capa img"), { scale: 1.12 }, { scale: 1, duration: 8, ease: "power2.out" }, 153);

  // E a cor da casa: a faixa passa por todos os tons até o verde.
  const faixa = um(".lp-tonalidade__faixa");
  vai(onde(um('[data-ficha="titulo"] .lp-trilha')), 156.5, 5); fala(7, 160.5, 185.5); clica(160.5);
  vai(onde(um(".lp-cor")), 163.5, 4); clica(167.5);
  tl.to(um(".lp-tonalidade"), { autoAlpha: 1, duration: 1 }, 168.5);
  vai(onde(faixa, naFaixa(VINHO)), 169.5, 4); aperta(173.5);
  tl.to(mao, { x: onde(faixa, naFaixa(VERDE)).x, duration: 12, ease: "sine.inOut" }, 174.5)
    .to(site, { "--tom": VERDE, duration: 12, ease: "sine.inOut" }, 174.5);
  solta(186.5);

  // Publica, e o editor se recolhe: fica o site.
  const [rascunho, noAr] = um(".lp-situacao").children;
  gsap.set(noAr, { autoAlpha: 0 });
  vai(onde(um(".lp-editor__publicar")), 188, 6); fala(8, 189.5, 197.5);
  tl.to(um(".lp-tonalidade"), { autoAlpha: 0, duration: 1 }, 188.5);
  clica(194.5);
  tl.to(um(".lp-editor__publicar"), { scale: 0.94, duration: 1, yoyo: true, repeat: 1 }, 194.5)
    .to(rascunho, { autoAlpha: 0, duration: 1 }, 196).to(noAr, { autoAlpha: 1, duration: 1 }, 196)
    .to(mao, { autoAlpha: 0, duration: 2 }, 199.5)
    .fromTo(editor, aberto, { ...recolhido, ...correr, immediateRender: false }, 199.5)
    .to(gaveta, { x: 90, ...correr }, 199.5).to(inspetor, { x: -90, ...correr }, 199.5)
    .to(barra, { autoAlpha: 1, duration: 3 }, 204.5)
    .to(editor, { autoAlpha: 0, duration: 0.5 }, 208);

  // Do último gesto para o primeiro: entre um e outro, uma pausa para ver o que mudou. E tudo mais devagar que o resto.
  [188, 156.5, 137.5, 109.5, 88.5, 60, 37, 22].forEach((em) => tl.shiftChildren(3, true, em));
  return tl.timeScale(0.65);
}

// ── O retrato ───────────────────────────────────────────────────────────────

const Bloco = ({ nome, onde, children }) => (
  <div className={`lp-bloco em-${onde}`}>
    {children}
    <div className="lp-bloco__escolhido">
      <span>{nome}<ColumnsPlusRight size={14} /><Copy size={14} /><i className="is-lixo"><Trash size={14} /></i></span>
    </div>
  </div>
);

const Cartao = ({ type, nome, preview, className = "" }) => (
  <div className={`lp-cartao ${className}`} data-peca={type}>
    <div>{preview}</div>
    <span>{nome}<DotsSixVertical size={14} weight="bold" /></span>
  </div>
);
const GAVETA = WIDGET_LIBRARY.slice(4, 10); // da "Depoimento" à "Equipe", como quem já rolou a gaveta um pouco
const NOVAS = GAVETA.filter(({ type }) => type === "team" || type === "map");

const Ajuste = ({ rotulo, valor, children }) => <div className="lp-ajuste"><span>{rotulo}{valor}</span>{children}</div>;
const Alternador = ({ opcoes, vale = 0 }) => (
  <div className="lp-alternador">{opcoes.map((o, n) => <i key={o} className={n === vale ? "is-ativo" : undefined}>{o}</i>)}</div>
);
const Deslizante = ({ em }) => <div className="lp-deslizante" style={{ "--em": em }}><i /></div>;
const Trilha = ({ children }) => <p><span className="lp-trilha">Página</span>{children}</p>;

const Inspetor = () => (
  <div className="lp-inspetor">
    <div data-ficha="pagina">
      <p>Página</p>
      <Ajuste rotulo="Tema da vitrine"><Alternador opcoes={["Escuro", "Claro"]} vale={1} /></Ajuste>
      <Ajuste rotulo="Cabeçalho ao rolar"><Alternador opcoes={["Fixo", "Rola junto"]} /></Ajuste>
      <Ajuste rotulo="Fonte"><div className="lp-escolha">Merriweather <CaretDown size={12} weight="bold" /></div></Ajuste>
      <Ajuste rotulo="Cor principal"><div className="lp-cor" /></Ajuste>
      <Ajuste rotulo="Cor de apoio"><div className="lp-cor lp-cor--apoio" /></Ajuste>
      <div className="lp-tonalidade"><div /><div className="lp-tonalidade__faixa"><i /></div></div>
    </div>
    <div data-ficha="peca">
      <Trilha>
        <span className="lp-nomes">
          {[["aviso", "Aviso"], ["texto", "Texto"], ["busca", "Busca de imóveis"], ["equipe", "Equipe"], ["mapa", "Localização"]].map(([k, nome]) => <b key={k} data-nome={k}>{nome}</b>)}
        </span>
      </Trilha>
      <Ajuste rotulo="Aparece em"><Alternador opcoes={["Todas", "Computador", "Celular"]} /></Ajuste>
      <Ajuste rotulo="Largura da peça"><Alternador opcoes={["Travada", "Livre"]} /></Ajuste>
      <Ajuste rotulo="Espaçamento interno" valor={<b>0px</b>}><Deslizante em={0} /></Ajuste>
      <Ajuste rotulo="Arredondamento das bordas" valor={<b>20px</b>}><Deslizante em={0.33} /></Ajuste>
    </div>
    <div data-ficha="imoveis">
      <Trilha><b>Imóveis</b></Trilha>
      <Ajuste rotulo="Aparece em"><Alternador opcoes={["Todas", "Computador", "Celular"]} /></Ajuste>
      <Ajuste rotulo="Largura da peça"><Alternador opcoes={["Travada", "Livre"]} vale={1} /></Ajuste>
      <Ajuste rotulo="Largura da peça" valor={<b><span>100</span>%</b>}><Deslizante em={1} /></Ajuste>
      <Ajuste rotulo="Espaçamento interno" valor={<b>0px</b>}><Deslizante em={0} /></Ajuste>
    </div>
    <div data-ficha="titulo">
      <Trilha><b>Título</b></Trilha>
      <Ajuste rotulo="Aparece em"><Alternador opcoes={["Todas", "Computador", "Celular"]} /></Ajuste>
      <Ajuste rotulo="Imagem do banner"><Alternador opcoes={["Link", "Banco", "Imóveis"]} vale={1} /></Ajuste>
      <Ajuste rotulo="Fachadas"><div className="lp-fotos"><img src="/landing/fachadas.webp" alt="" /><i /></div></Ajuste>
      <Ajuste rotulo="Escurecer o banner" valor={<b>40%</b>}><Deslizante em={0.4} /></Ajuste>
    </div>
  </div>
);

// O que a pessoa diz enquanto arruma. As do lado direito abrem para a esquerda, para não saírem da tela.
const FALAS = [
  "Esse aviso já venceu.", "E esse texto ninguém lê.", "A busca merece ficar no alto.", "As fotos, bem maiores.",
  "Falta mostrar a equipe.", "E o mapa, ao lado. O resto se ajeita.", "Essa capa pede uma foto.", "Agora, a nossa cor.", "Pronto. Pode publicar.",
];

const OUTROS = [
  { foto: "imovel-1", titulo: "Casa em Pinheiros", dados: "180 m², 4 quartos", preco: "R$ 1.480.000" },
  { foto: "imovel-2", titulo: "Cobertura no Campo Belo", dados: "142 m², 3 quartos", preco: "R$ 1.240.000" },
];

/** O miolo da peça do site. `preco` é o do 142, que muda no fim do carrossel. */
export const Site = ({ preco }) => (
  <>
    <div className="lp-editor">
      <div className="lp-editor__topo">
        <ArrowUUpLeft size={17} /><ArrowUUpRight size={17} />
        <strong>Editar Página</strong>
        <span className="lp-situacao"><span>Não publicado</span><span>Publicado</span></span>
        <span>Visualizar</span>
        <span className="lp-acao lp-editor__publicar">Publicar</span>
      </div>
      <div className="lp-gaveta"><p>Peças</p>{GAVETA.map((w) => <Cartao key={w.type} {...w} />)}</div>
      <Inspetor />
    </div>

    <div className="lp-site__folha">
      <Bloco nome="Cabeçalho" onde="cabecalho">
        <strong>Casa Aurora</strong>
        <span>Comprar</span><span>Alugar</span><span>Equipe</span>
        <em>Fale com a gente</em>
      </Bloco>
      <Bloco nome="Título" onde="titulo">
        <div className="lp-site__capa"><img src="/landing/capa.webp" alt="" /></div>
        <h4>Morar bem em São Paulo</h4>
        <p>Casas e apartamentos com quem conhece cada rua do bairro.</p>
      </Bloco>
      <i className="lp-vaga em-busca" />
      <Bloco nome="Imóveis" onde="imoveis">
        <div className="lp-imovel"><img src="/landing/sala-p.webp" alt="" /><b>{preco}</b><span>Apartamento na Vila Mariana</span></div>
        {OUTROS.map((o) => (
          <div className="lp-imovel" key={o.foto}><img src={`/landing/${o.foto}.webp`} alt="" /><b>{o.preco}</b><span>{o.titulo}</span></div>
        ))}
      </Bloco>
      <Bloco nome="Equipe" onde="equipe">
        <h5>Quem atende você</h5>
        {[["RN", "Rafael", "Vendas"], ["LP", "Lúcia", "Aluguel"], ["CB", "Caio", "Lançamentos"]].map(([iniciais, nome, cuida]) => (
          <span key={nome}><i>{iniciais}</i><b>{nome}<small>{cuida}</small></b><WhatsappMarca size={19} /></span>
        ))}
      </Bloco>
      <Bloco nome="Localização" onde="mapa">
        <svg viewBox="0 0 350 88" preserveAspectRatio="xMidYMid slice">
          <path className="is-parque" d="M226 0h84l-18 40-58 6z" />
          <path d="M-10 62L360 26M40-10L74 98M118-10L150 98M206-10L236 98M300-10L270 98M-10 24L360 78M150 98L360-6" />
          <path className="is-avenida" d="M-10 44C90 30 190 66 360 48" />
        </svg>
        <span><MapPin size={16} weight="fill" /> Vila Mariana, São Paulo</span>
      </Bloco>
      <Bloco nome="Aviso" onde="aviso">Feirão de imóveis neste sábado, 14 de março, das 9h às 17h.</Bloco>
      <Bloco nome="Texto" onde="texto">
        <h5>Sobre nós</h5>
        <p>
          A Casa Aurora Negócios Imobiliários atua no mercado com o propósito de oferecer soluções integradas em intermediação,
          locação e administração, sempre com excelência, transparência e compromisso com a satisfação dos clientes e parceiros.
        </p>
      </Bloco>
      <Bloco nome="Busca de imóveis" onde="busca">
        <span>Vila Mariana</span><span>3 quartos</span><span>Até R$ 1 milhão</span><em><MagnifyingGlass size={14} weight="bold" /> Buscar</em>
      </Bloco>
    </div>

    <div className="lp-site__barra"><span><LockSimple size={12} weight="fill" /> casaaurora.omnimob.app</span></div>
    {NOVAS.map((w) => <Cartao key={w.type} {...w} className="lp-fantasma" />)}
    <div className="lp-dedo">
      <Cursor />
      {FALAS.map((f, n) => <span key={f} className={`lp-fala${n === 3 || n > 5 ? " is-antes" : ""}`}>{f}</span>)}
    </div>
  </>
);
