import { useRef } from "react";
import {
  BookmarkSimple, ChatCircle, FacebookLogo, GlobeHemisphereWest, Heart, InstagramLogo, PaperPlaneTilt, ShareFat, ThumbsUp,
} from "@phosphor-icons/react";
import { gsap } from "gsap";
import { WhatsappMarca } from "../../utils/marcasDeRede.jsx";
import { editar, Site } from "./Editor.jsx";
import { emUnidades, RESPIRO, respirar, useCena } from "./rolagem.js";

// ── A parede ────────────────────────────────────────────────────────────────

/* As peças ficam penduradas numa parede que é reta no meio da tela e se curva para
   dentro da sala nas pontas. `s` é a distância até o meio, andando pela parede. */
const PAREDE = { reta: 430, raio: 880 };
const NO_CELULAR = { reta: 40, raio: 420 };
const QUINA = 1.2; // em radianos; dali em diante a peça já saiu da tela
function naParede(s, { reta, raio } = PAREDE) {
  const a = Math.min(QUINA, Math.max(0, Math.abs(s) - reta) / raio);
  const lado = Math.sign(s);
  return { x: lado * (Math.min(Math.abs(s), reta) + raio * Math.sin(a)), z: raio * (1 - Math.cos(a)), giro: -lado * a, fora: a === QUINA };
}
const mistura = (a, b, t) => a + (b - a) * t;

const AVISO = 68; // de um aviso do celular ao de baixo, em px
const PERTO = 1.17; // a escala das peças enquanto passam; as margens delas, no CSS, contam com isso

/* No fim a câmera se afasta e mostra todas de uma vez. Na ordem da página: o centro de
   cada uma, a partir do meio da mesa, e a escala. */
const JUNTAS = [
  [20, -164, 0.6], // o site
  [-91, 146, 0.86], [125, 146, 0.86], [341, 146, 0.86], // os portais
  [334, -166, 0.64], [535, -167, 0.64], // Instagram e Facebook
  [547, 175, 0.62], // o Status
];

/** O preço que mudou rola dentro da peça: o antigo sobe, e o novo entra por baixo. */
function trocar(tl, el, em) {
  const [antigo, novo] = el.querySelector(".lp-preco").children;
  tl.fromTo(antigo, { yPercent: 0 }, { yPercent: -110, duration: 5, ease: "power2.inOut" }, em)
    .fromTo(novo, { yPercent: 110 }, { yPercent: 0, duration: 5, ease: "power2.inOut" }, em);
}
function destacar(tl, el, em) {
  trocar(tl, el, em);
  tl.fromTo(el.querySelector(".lp-aro"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 2, yoyo: true, repeat: 1, repeatDelay: 2 }, em);
}
/** Cada cartão que chega ganha a marca do portal dele: ela cai no canto e assenta. */
const carimbar = (tl, marca, n, em) => tl.from(marca, { autoAlpha: 0, duration: 2 }, em)
  .from(marca, { y: -150, rotation: -38 + n * 38, scale: 1.7, duration: 11, ease: "bounce.out" }, em);
/** Quem está vendo curte o post. */
function curtir(tl, post, em) {
  const [curtiu, botao] = [".lp-post__curtiu", ".lp-curtir"].map((s) => post.querySelector(s));
  tl.fromTo(curtiu, { autoAlpha: 0, scale: 0.2, rotation: -16 }, { autoAlpha: 1, scale: 1, rotation: 0, duration: 4, ease: "back.out(2.6)" }, em)
    .from(botao.lastChild, { scale: 0, duration: 4, ease: "back.out(4)" }, em + 2)
    .to(curtiu, { autoAlpha: 0, scale: 1.3, y: -34, duration: 4, ease: "power1.in" }, em + 7);
  const rotulo = botao.closest("span"); // no Facebook a palavra também muda de cor
  if (rotulo) tl.from(rotulo, { color: "#5c5e63", duration: 1 }, em + 2);
}
/** Os números não param de subir, e quem curte solta um ícone, que sobe pela foto: três em cada post se revezam. */
function animarRedes(tl, q, de, ate, redes) {
  const contas = q(".lp-conta");
  const totais = contas.map((c) => +c.textContent);
  tl.fromTo(contas, { textContent: (n) => Math.round(totais[n] * 0.3) }, { textContent: (n) => totais[n], snap: { textContent: 1 }, duration: ate - de }, de);
  q(".lp-soltas > *").forEach((solta, n) => tl.to(solta, {
    keyframes: { autoAlpha: [0, 1, 1, 0], y: [0, -70, -140, -210], x: [0, 12, -6, 8], scale: [0.5, 1.1, 1, 0.9], ease: "none" },
    duration: 26, repeat: 4, repeatDelay: 28,
  }, redes + (n % 3) * 18 + (n > 2 ? 9 : 0)));
}
/** Cada aviso que chega ao celular entra por cima e empurra os de antes, e o quarto some. `quando(n)` é a hora do enésimo. */
function avisar(tl, q, quando) {
  const avisos = q(".lp-avisos > div").reverse(); // no HTML, o mais novo vem primeiro
  avisos.forEach((aviso, n) => {
    const em = quando(n);
    tl.fromTo(aviso, { autoAlpha: 0, y: -54, scale: 0.9 }, { autoAlpha: 1, y: 0, scale: 1, duration: 5, ease: "back.out(1.6)" }, em);
    [1, 2, 3].filter((casa) => avisos[n - casa]).forEach((casa) => {
      tl.to(avisos[n - casa], { y: casa * AVISO, autoAlpha: casa < 3 ? 1 : 0, duration: 4, ease: "power2.out" }, em);
    });
  });
}

/* No celular passa uma peça por vez, com a legenda parada em cima. Durante a edição a tela mostra um pedaço do editor,
   e a câmera acompanha a mão. No fim a fila volta, e o preço muda em cada peça que passa. */
const VISTA = { edicao: 1, meio: 385, alto: 384, largo: 342 }; // a escala do editor, e onde e de que tamanho fica a peça da vez
const VOLTA = { meio: 546, alto: 284 };
function girarNoCelular(tl, q) {
  const um = (s) => q(s)[0];
  const e = { anda: 0, volta: 0, edita: 0 };
  const mesa = um(".lp-parede");
  const figuras = q(".lp-peca:not(.lp-peca--texto)");
  const legendas = q(".lp-peca--texto");
  const mao = um(".lp-dedo");
  // Cada peça tem o tamanho da ida e o da volta, e o lugar na fila sai deles.
  const fila = (alto) => {
    let x = 0;
    return figuras.map((el, n) => {
      const escala = Math.min(1.12, alto / el.offsetHeight, VISTA.largo / el.offsetWidth);
      const meia = (el.offsetWidth * escala) / 2;
      x += n && meia + 34;
      const meio = x;
      x += meia;
      return { escala, meio };
    });
  };
  const [ida, volta] = [fila(VISTA.alto), fila(VOLTA.alto)];
  const lugar = figuras.map((el) => ({ x: el.offsetLeft + (el.offsetWidth - mesa.offsetWidth) / 2, y: el.offsetTop + el.offsetHeight / 2 }));
  const [centro, meiaTela] = [350, mesa.offsetWidth / 2 / VISTA.edicao]; // o meio do site e o que se vê para cada lado, em px dele
  const olhar = gsap.utils.pipe(gsap.utils.clamp(-110, 850), gsap.utils.mapRange(-110, 850, meiaTela - 196, 932 - meiaTela));

  const quadro = () => figuras.forEach((el, n) => {
    const t = e.volta;
    let { x, z, giro, fora } = naParede(mistura(ida[n].meio, volta[n].meio, t) - e.anda, NO_CELULAR);
    let y = mistura(VISTA.meio + 90, VOLTA.meio, t);
    let escala = mistura(ida[n].escala, volta[n].escala, t);
    if (n) x += e.edita * 300; // a vizinha não aparece por cima do editor
    else if (e.edita) {
      escala = mistura(escala, VISTA.edicao, e.edita);
      x = mistura(x, (centro - olhar(gsap.getProperty(mao, "x"))) * escala, e.edita);
      y = mistura(y, VISTA.meio, e.edita);
    }
    el.style.visibility = fora ? "hidden" : "";
    el.style.transform = `translate3d(${x - lugar[n].x}px, ${y - lugar[n].y}px, ${-z}px) rotateY(${-giro}rad) scale(${escala})`;
  });
  tl.eventCallback("onUpdate", quadro);

  const anda = (onde, em, duration = 12) => tl.to(e, { anda: onde.meio, duration, ease: "power2.inOut" }, em);
  const mostra = (n, em) => tl.fromTo(legendas[n], { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 7, ease: "power2.out" }, em);
  const tira = (n, em) => tl.to(legendas[n], { autoAlpha: 0, y: -18, duration: 6, ease: "power1.in" }, em);
  gsap.set(legendas.slice(1), { autoAlpha: 0 });

  tira(0, 14);
  tl.to(e, { edita: 1, duration: 16, ease: "power2.inOut" }, 16).add(editar(q), 21);
  const pronto = tl.duration();
  tl.to(e, { edita: 0, duration: 14, ease: "power2.inOut" }, pronto - 14);
  mostra(1, pronto - 3);

  const portais = pronto + 30;
  const redes = portais + 68;
  const status = redes + 58;
  const fim = status + 66;
  tira(1, portais); mostra(2, portais + 6);
  q(".lp-anuncio__marca").forEach((marca, n) => {
    const em = portais + [0, 26, 46][n];
    anda(ida[n + 1], em);
    carimbar(tl, marca, n, em + 7);
  });
  tira(2, redes); mostra(3, redes + 6);
  q(".lp-post").forEach((post, n) => {
    const em = redes + n * 32;
    anda(ida[n + 4], em);
    curtir(tl, post, em + 13);
  });
  tira(3, status); mostra(4, status + 6);
  anda(ida[6], status);
  avisar(tl, q, (n) => (n < 3 ? status + 9 + n * 12 : fim + (n - 3) * 20));

  // Baixou o preço: salva na etiqueta, e a fila volta do Status até o site.
  tira(4, fim);
  tl.to(e, { volta: 1, anda: volta[6].meio, duration: 14, ease: "power2.inOut" }, fim)
    .fromTo(um(".lp-baixou"), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 10, ease: "power2.out" }, fim + 8);
  trocar(tl, um(".lp-etiqueta"), fim + 24);
  tl.to(um(".lp-etiqueta .lp-acao"), { scale: 0.93, duration: 1.5, yoyo: true, repeat: 1 }, fim + 31);
  [...figuras].reverse().forEach((el, n) => {
    const em = fim + 34 + n * 13;
    if (n) anda(volta[6 - n], em - 6, 9);
    destacar(tl, el, em + 3);
  });
  const saida = fim + 34 + 6 * 13 + 10 + RESPIRO;
  tl.addLabel("saida", saida);
  animarRedes(tl, q, pronto, saida + emUnidades(window.innerHeight), redes);
  respirar(tl, mesa, saida - RESPIRO);
  quadro();
  return () => figuras.forEach((el) => el.removeAttribute("style"));
}

function girar(tl, q, _, celular) {
  if (celular) return girarNoCelular(tl, q);
  const um = (s) => q(s)[0];
  const e = { anda: 0, junto: 0 };
  const pecas = q(".lp-peca").map((el) => ({ el, w: el.offsetWidth, meio: el.offsetLeft + el.offsetWidth / 2 - 720 }));
  const figuras = pecas.filter(({ el }) => !el.matches(".lp-peca--texto"));
  figuras.forEach((p, n) => { p.junta = JUNTAS[n]; });

  const quadro = () => pecas.forEach(({ el, meio, junta }) => {
    const { x, z, giro, fora } = naParede(meio - e.anda);
    const t = junta ? e.junto : 0;
    const [jx, jy, js] = junta || [0, 0, 1];
    const perto = junta ? PERTO : 1;
    el.style.visibility = fora && !t ? "hidden" : "";
    el.style.transform = `translate3d(${mistura(x, jx, t) - meio}px, ${jy * t}px, ${z * (1 - t)}px) rotateY(${giro * (1 - t)}rad) scale(${mistura(perto, js, t)})`;
  });
  tl.eventCallback("onUpdate", quadro);

  // Primeiro para o site, sozinho, e o editor se abre em volta dele. Só depois de publicado a legenda aparece.
  const anda = (para, em, duration) => tl.to(e, { anda: para, duration, ease: "power1.inOut" }, em);
  const [titulo, legenda] = q(".lp-peca--texto");
  gsap.set(legenda, { opacity: 0 });
  anda(pecas[1].meio + 21, 4, 24); // o editor sobra mais à direita do site do que à esquerda
  tl.to(titulo, { opacity: 0, duration: 7 }, 17);
  tl.add(editar(q), 21);
  const pronto = tl.duration();
  const [portais, redes, status, fim] = [22, 75, 128, 181].map((passo) => pronto + passo);
  const saida = fim + 64 + RESPIRO; // daqui a seção vai embora, e as curtidas e as respostas seguem até ela sumir
  tl.addLabel("saida", saida);
  // As outras paradas: cada grupo (as peças e a legenda delas) no meio da tela.
  const ate = (uma, outra) => (pecas[uma].meio - pecas[uma].w / 2 + pecas[outra].meio + pecas[outra].w / 2) / 2;
  anda(ate(1, 2), pronto - 3, 13);
  tl.to(legenda, { opacity: 1, duration: 8 }, pronto + 2);
  anda(ate(3, 6), portais, 28);
  q(".lp-anuncio__marca").forEach((marca, n) => carimbar(tl, marca, n, portais + 9 + n * 8));

  // As redes. Os posts já chegam curtidos, e os números não param: num monitor largo, eles aparecem antes da vez deles.
  animarRedes(tl, q, pronto, saida + emUnidades(window.innerHeight), redes);
  anda(ate(7, 9), redes, 28);
  q(".lp-post").forEach((post, n) => curtir(tl, post, redes + 28 + n * 5));

  anda(ate(10, 11), status, 24);
  avisar(tl, q, (n) => (n < 3 ? status + 8 + n * 9 : fim + 6 + (n - 3) * 23));

  // A câmera se afasta, e o preço que mudou na ficha muda nas sete, da esquerda para a direita. Os avisos crescem
  // de volta, porque o celular encolheu, e sobem para não cobrir o preço dele.
  tl.to(e, { junto: 1, duration: 26, ease: "power2.inOut" }, fim)
    .to(q(".lp-peca--texto"), { opacity: 0, duration: 8 }, fim)
    .to(um(".lp-avisos"), { scale: 1.35, x: 105, y: -70, transformOrigin: "50% 0", duration: 26, ease: "power2.inOut" }, fim)
    .fromTo(um(".lp-baixou"), { autoAlpha: 0, x: -40 }, { autoAlpha: 1, x: 0, duration: 14, ease: "power2.out" }, fim + 13);
  trocar(tl, um(".lp-etiqueta"), fim + 29);
  tl.to(um(".lp-etiqueta .lp-acao"), { scale: 0.93, duration: 1.5, yoyo: true, repeat: 1 }, fim + 36);
  figuras.sort((a, b) => a.junta[0] - b.junta[0]).forEach(({ el }, n) => destacar(tl, el, fim + 39 + n * 3));
  respirar(tl, um(".lp-parede"), fim + 64);
  quadro();
  return () => pecas.forEach(({ el }) => el.removeAttribute("style"));
}

// ── As peças ────────────────────────────────────────────────────────────────

/** O preço que muda no fim: o antigo sobe, o novo entra por baixo. */
const Preco = () => <span className="lp-preco"><span>R$ 920.000</span><span>R$ 890.000</span></span>;
const Sala = () => <img src="/landing/sala-p.webp" alt="" />;

const Figura = ({ className, children }) => (
  <div className={`lp-peca ${className}`} aria-hidden="true">{children}<i className="lp-aro" /></div>
);
const Legenda = ({ titulo, children, nota }) => (
  <div className="lp-peca lp-peca--texto"><h3>{titulo}</h3><p>{children}</p><p className="lp-nota">{nota}</p></div>
);

const Anuncio = ({ portal, marca }) => (
  <Figura className="lp-anuncio">
    <img className="lp-anuncio__marca" src={`/landing/${marca}.svg`} alt="" />
    <strong>{portal}</strong>
    <Sala />
    <b><Preco /></b>
    <span>Vila Mariana, São Paulo</span>
    <small>96 m², 3 quartos, 2 vagas</small>
  </Figura>
);

// O começo da legenda que o painel escreve a partir do cadastro (ver `DivulgarModal.jsx`).
const LegendaDoPost = () => (
  <>
    🏠 Apartamento ensolarado de 3 quartos<br />
    📍 Vila Mariana, São Paulo<br />
    💰 <b><Preco /></b>
  </>
);

const Soltas = ({ children }) => <div className="lp-soltas">{[0, 1, 2].map((n) => <i key={n}>{children}</i>)}</div>;
/** O botão de curtir, já curtido: o ícone vazado embaixo e o cheio em cima. */
const Curtir = ({ icone: Icone, size }) => <i className="lp-curtir"><Icone size={size} /><Icone size={size} weight="fill" /></i>;
const Conta = ({ ate }) => <b className="lp-conta">{ate}</b>;

const Instagram = () => (
  <Figura className="lp-post lp-post--insta">
    <div className="lp-post__quem"><i>CA</i><strong>casaaurora</strong><InstagramLogo size={24} /></div>
    <Sala />
    <i className="lp-post__curtiu"><Heart size={124} weight="fill" /></i>
    <div className="lp-post__acoes">
      <Curtir icone={Heart} size={23} /><Conta ate={412} /><ChatCircle size={23} /><Conta ate={58} />
      <PaperPlaneTilt size={23} /><Conta ate={27} /><BookmarkSimple size={23} />
    </div>
    <p><LegendaDoPost /></p>
    <Soltas><Heart size={26} weight="fill" /></Soltas>
  </Figura>
);

const Facebook = () => (
  <Figura className="lp-post lp-post--face">
    <div className="lp-post__quem">
      <i>CA</i><strong>Casa Aurora<small>Agora <GlobeHemisphereWest size={12} weight="fill" /></small></strong><FacebookLogo size={26} weight="fill" />
    </div>
    <p><LegendaDoPost /></p>
    <Sala />
    <i className="lp-post__curtiu"><ThumbsUp size={62} weight="fill" /></i>
    <div className="lp-post__reacoes"><i><ThumbsUp size={11} weight="fill" /></i><Conta ate={188} /><span><Conta ate={26} /> comentários</span><span><Conta ate={17} /> envios</span></div>
    <div className="lp-post__acoes"><span><Curtir icone={ThumbsUp} size={17} /> Curtir</span><span><ChatCircle size={17} /> Comentar</span><span><ShareFat size={17} /> Enviar</span></div>
    <Soltas><ThumbsUp size={15} weight="fill" /></Soltas>
  </Figura>
);

// Quem viu o Status, do aviso mais novo ao mais antigo. O preço baixa entre o quinto e o sexto a chegar.
const AVISOS = [
  ["Otto Lima", "Minha esposa amou. Podemos ir?"],
  ["Nina Falcão", "Curtiu o seu status 💚"],
  ["Cecília Rocha", "Dá para ir no domingo?"],
  ["Jonas Vidal", "Agora cabe no meu bolso."],
  ["Lara Pires", "Curtiu o seu status 💚"],
  ["Ivo Santana", "Baixou o preço? Quero ver!"],
  ["Teresa Campos", "Tem vaga para dois carros?"],
  ["Davi Moraes", "Curtiu o seu status 💚"],
  ["Bruno Reis", "Dá para visitar no sábado?"],
  ["Sílvia Nakamura", "Que luz linda! Ainda está livre?"],
  ["Helena Prado", "Curtiu o seu status 💚"],
];

const Status = () => (
  <Figura className="lp-fone">
    <div className="lp-fone__tela">
      <picture><source srcSet="/landing/sala.avif" type="image/avif" /><Sala /></picture>
      <div className="lp-fone__barras"><i /><i /><i /></div>
      <div className="lp-fone__quem"><i>CA</i> Casa Aurora</div>
      <div className="lp-fone__arte"><strong>Sol da manhã na Vila Mariana</strong><span>96 m², 3 quartos, 2 vagas</span><b><Preco /></b></div>
      <div className="lp-fone__zap"><WhatsappMarca size={17} /> Compartilhar no Status</div>
    </div>
    <div className="lp-avisos">
      {AVISOS.map(([quem, disse], n) => (
        <div key={quem} style={{ transform: `translateY(${n * AVISO}px)` }}><i><WhatsappMarca size={21} /></i><strong>{quem}<small>agora</small></strong><span>{disse}</span></div>
      ))}
    </div>
  </Figura>
);

/** O imóvel publicado passando de lado, como quem anda ao longo de uma parede. */
export function Carrossel() {
  const raiz = useRef(null);
  useCena(raiz, girar);

  return (
    <section className="lp-carrossel" id="divulgacao" data-topo="roxo" ref={raiz}>
      <div className="lp-palco lp-cena">
        <div className="lp-mesa lp-parede">
          <div className="lp-peca lp-peca--texto lp-peca--abre">
            <time>Dia 1, 11h</time>
            <h2>Um cadastro. Todo lugar.</h2>
            <p>O 142 foi publicado uma vez. Olhe onde ele já está.</p>
          </div>

          <Figura className="lp-site"><Site preco={<Preco />} /></Figura>
          <Legenda titulo="No site da sua imobiliária" nota="Domínio próprio a partir do Profissional.">
            Com a sua marca, as suas cores e o seu endereço. Você monta arrastando, e a página só vai ao ar quando você publica.
          </Legenda>

          <Anuncio portal="ZAP Imóveis" marca="zap" />
          <Anuncio portal="VivaReal" marca="vivareal" />
          <Anuncio portal="OLX Imóveis" marca="olx" />
          <Legenda titulo="No ZAP, no VivaReal e na OLX Imóveis" nota="A partir do Profissional.">
            Os portais buscam os anúncios no seu acervo, dentro do contrato que você já tem com eles.
          </Legenda>

          {/* A postagem automática depende de a Meta aprovar o aplicativo: a página não pode prometê-la. */}
          <Instagram />
          <Facebook />
          <Legenda titulo="No Instagram e no Facebook" nota="A partir do Profissional. Por enquanto quem posta é você: a publicação automática espera a aprovação da Meta.">
            A legenda sai pronta do cadastro, e a prévia mostra como o post vai ficar em cada rede.
          </Legenda>

          <Status />
          <Legenda titulo="No Status do WhatsApp" nota="A partir do Profissional.">
            A arte também sai pronta, no tamanho da tela do celular. É só tocar em compartilhar.
          </Legenda>

          <div className="lp-baixou">
            <h3>Baixou o preço?</h3>
            <p>Você muda na ficha, e o resto acompanha.</p>
            <div className="lp-etiqueta" aria-hidden="true">
              <Sala />
              <span>Apartamento 142<small>Preço de anúncio</small></span>
              <b><Preco /></b>
              <span className="lp-acao">Salvar</span>
            </div>
            <p className="lp-nota">O site muda na hora, e cada portal na próxima leitura dele. As próximas artes e legendas já saem com o preço novo.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
