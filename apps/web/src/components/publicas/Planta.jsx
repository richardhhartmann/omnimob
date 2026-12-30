import { useRef } from "react";
import { gsap } from "gsap";
import { respirar, useCena } from "../landing/rolagem.js";
import { ATE, criarAgencia, PRONTA } from "./agencia.js";
import "./planta.css";

/* ────────────────────────────────────────────────────────────────────────────
   As duas cenas da página Sobre, com a mesma maquete (`agencia.js`).

   "Faz menos, e faz inteiro" acontece na ordem: a borracha apaga os cômodos que sobram,
   e as cinco salas que ficam sobem do papel, prontas. Depois, à noite, as quatro escolhas:
   o que está só tracejado foi decidido não fazer.
   ──────────────────────────────────────────────────────────────────────────── */

const COMODOS = [
  ["cadastro", "Cadastro", "Um lugar para cadastrar o imóvel uma vez."],
  ["vitrine", "Vitrine", "Uma página pública que a própria imobiliária monta, sem chamar programador."],
  ["divulgacao", "Divulgação", "Os anúncios saindo daí para os portais e para o WhatsApp."],
  ["atendimento", "Atendimento", "Os contatos que chegam numa lista com dono e histórico, em vez de morrerem na caixa de entrada."],
  ["flow", "Omniflow", "E um quarto reversível, para quem quer fechar o negócio aqui dentro: funil, contrato e comissão."],
];

const DE_CIMA = { x: 600, y: 430, zoom: 0.5, giro: 0, tomba: 90, cx: 0.71, cy: 0.54, margem: 0.6 };
const DE_LONGE = { x: PRONTA.x, y: PRONTA.y, zoom: PRONTA.zoom, giro: PRONTA.giro, tomba: PRONTA.tomba, cx: PRONTA.cx, cy: PRONTA.cy, margem: PRONTA.margem };
const DE_PERTO = {
  cadastro: { x: 236, y: 236, zoom: 1.12, giro: -36, tomba: 56, cx: 0.69, cy: 0.56, margem: 0.5 },
  vitrine: { x: 286, y: 700, zoom: 1.1, giro: -44 },
  divulgacao: { x: 612, y: 196, zoom: 1.12, giro: -36 },
  atendimento: { x: 800, y: 676, zoom: 1.04, giro: -42 },
  flow: { x: 990, y: 214, zoom: 1.16, giro: -36 },
};
const SALA = 38; // quanto cada sala fica com a rolagem

/** A maquete vira um pouco com o ponteiro, como quem inclina a cabeça para ver do lado. */
function seguirPonteiro(secao, { estado, desenhar }) {
  const virar = gsap.quickTo(estado, "olhar", { duration: 0.9, ease: "power3.out", onUpdate: desenhar });
  const mover = (ev) => virar((ev.clientX / window.innerWidth - 0.5) * -7);
  secao.addEventListener("pointermove", mover);
  return () => { secao.removeEventListener("pointermove", mover); virar.tween.kill(); };
}

const entra = (tl, alvo, em) => tl.fromTo(alvo, { autoAlpha: 0, y: 44 }, { autoAlpha: 1, y: 0, duration: 12, ease: "power2.out" }, em);
const sai = (tl, alvo, em) => tl.to(alvo, { autoAlpha: 0, y: -44, duration: 10, ease: "power2.in" }, em);

function construir(tl, q, maquete) {
  const { estado: e, desenhar } = maquete;
  const [abre, porque, pergunta] = q(".pp-fala");
  const nomes = q(".pp-comodos h3");
  const frases = q(".pp-comodos p");
  Object.assign(e, PRONTA, DE_CIMA, { apaga: 0, cheia: 0, fio: 0, contato: 0, avioes: 0, ...Object.fromEntries(COMODOS.map(([id]) => [id, 0])) });
  tl.eventCallback("onUpdate", desenhar);
  const riscar = gsap.fromTo(e, { traco: 0 }, { traco: 1, duration: 2.4, ease: "power1.inOut", onUpdate: desenhar });

  // Menos: a borracha passa, e ficam cinco.
  tl.to(e, { apaga: 1, duration: 92 }, 12);
  sai(tl, abre, 16);
  entra(tl, porque, 30);
  sai(tl, porque, 100);
  tl.to(e, { cheia: 1, cotas: 1, duration: 16 }, 98)
    .to(e, { zoom: 0.62, cy: 0.56, margem: 0.5, duration: 26, ease: "power1.inOut" }, 92);

  // Inteiro: cada sala sobe quando chega a vez dela.
  gsap.set(nomes, { opacity: 0 });
  entra(tl, pergunta, 112);
  const comeco = 142;
  tl.to(e, { cotas: 0, duration: 10 }, comeco - 6);
  COMODOS.forEach(([id], n) => {
    const em = comeco + n * SALA;
    const chega = id === "atendimento" ? 18 : 0; // antes, a câmera pega o contato na porta da rua
    if (chega) tl.to(e, { x: 470, y: 760, zoom: 1.02, giro: -46, duration: 18, ease: "power1.inOut" }, em);
    tl.to(e, { ...DE_PERTO[id], duration: n ? 24 : 34, ease: "power1.inOut" }, em + chega - (n ? 0 : 6))
      .to(e, { fio: ATE[id], duration: 18, ease: "power1.inOut" }, em + 4)
      .to(e, { [id]: 1, duration: 30 }, em + 6)
      .fromTo(nomes[n], { opacity: 0, x: -24 }, { opacity: 1, x: 0, duration: 8, ease: "power2.out" }, em + 4)
      .fromTo(frases[n], { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 8, ease: "power2.out" }, em + 6)
      .to(nomes[n], { opacity: 0.62, duration: 6 }, em + SALA)
      .to(frases[n], { autoAlpha: 0, duration: 5 }, em + SALA - 1);
  });
  tl.to(e, { avioes: 1, duration: 32 }, comeco + 2 * SALA + 22)
    .to(e, { contato: 1, duration: 32, ease: "none" }, comeco + 3 * SALA + 9);

  const fim = comeco + COMODOS.length * SALA;
  tl.to(e, { ...DE_LONGE, duration: 26, ease: "power1.inOut" }, fim)
    .to(nomes, { opacity: 1, duration: 8 }, fim + 8);
  entra(tl, q(".pp-comodos__fora"), fim + 6);
  respirar(tl, pergunta, fim + 28);
  const parar = seguirPonteiro(q(".lp-cidade")[0].closest("section"), maquete);
  return () => { parar(); riscar.kill(); Object.assign(e, PRONTA); desenhar(); };
}

export function Planta() {
  const raiz = useRef(null);
  useCena(raiz, construir, PRONTA, criarAgencia);

  return (
    <section className="pp-planta" data-topo="roxo" ref={raiz}>
      <div className="lp-palco">
        <canvas className="lp-cidade" aria-hidden="true" />
        <div className="pp-fala">
          <h1>Uma plataforma que faz menos, e faz inteiro</h1>
          <p>A Omnimob é um sistema de gestão imobiliária brasileiro, feito para imobiliárias que querem vender mais sem virar reféns do software.</p>
        </div>
        <div className="pp-fala">
          <h2>Por que ela existe</h2>
          <p>Imobiliária pequena e média vive um dilema. Ou paga por um sistema pesado, feito para centenas de contratos, com módulos que nunca vai abrir. Ou improvisa com planilha, WhatsApp e um site parado, que ninguém atualiza há dois anos.</p>
          <p>A Omnimob nasceu no meio disso, com uma pergunta estreita.</p>
        </div>
        <div className="pp-fala pp-fala--comodos">
          <h2>O que uma imobiliária precisa para vender um imóvel hoje?</h2>
          <div className="pp-comodos">
            <ol>{COMODOS.map(([id, nome, frase]) => <li key={id}><h3>{nome}</h3><p>{frase}</p></li>)}</ol>
            <p className="pp-comodos__fora">Tudo que não responde a essa pergunta ficou de fora, e ficou de fora de propósito.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── As escolhas ─────────────────────────────────────────────────────────────

/* Uma escolha por bloco: o que foi decidido e o que se abriu mão em troca. O segundo é o que dá credibilidade ao
   primeiro: promessa sem custo declarado é propaganda. */
const ESCOLHAS = [
  {
    titulo: "Software, não corretagem",
    texto: "A Omnimob não intermedeia negócio, não avalia imóvel e não fica com percentual de venda. Quem fecha é a imobiliária, e o que ela ganha é dela inteiro.",
    custo: "Abrimos mão da receita por transação, que é o modelo mais lucrativo do setor.",
    camera: { x: 1012, y: 176, zoom: 1.22, giro: -36, cy: 0.58 },
    cena: { moedas: 1, terceiro: 1 },
  },
  {
    titulo: "Separação total entre imobiliárias",
    texto: "Cada consulta ao banco filtra pela empresa dona do dado. E há testes automatizados que tentam ler o registro de outra imobiliária e exigem que a resposta seja “não existe”.",
    custo: "Não há recurso de rede entre clientes: nada de acervo compartilhado nem de permuta entre imobiliárias.",
    camera: { x: -30, y: 440, zoom: 0.98, giro: -58, cy: 0.55 },
    cena: { vizinho: 1, resposta: 1 },
  },
  {
    titulo: "Seus dados saem com você",
    texto: "Imóveis, clientes e leads saem em planilha, ou num arquivo só com tudo, a qualquer momento e sem falar com o suporte.",
    custo: "Facilitamos a saída de quem quiser ir embora, inclusive para um concorrente.",
    camera: { x: 1200, y: 470, zoom: 1, giro: -30, cy: 0.56 },
    cena: { porta: 1, caminhao: 1, mudanca: 1 },
  },
  {
    titulo: "Não tocamos no dinheiro do aluguel",
    texto: "A plataforma cobre venda e vitrine. Não fazemos repasse ao proprietário, não emitimos boleto de aluguel e não guardamos valor de terceiro em conta nossa.",
    custo: "Ficamos de fora do módulo de locação, que é onde está boa parte do mercado.",
    camera: { x: 800, y: 880, zoom: 1.04, giro: -28, cy: 0.56 },
    cena: { cofre: 1, calcada: 1, aluguel: 1 },
  },
];
/** Sem animação, a maquete mostra as quatro de uma vez. */
const ESCOLHIDA = { ...PRONTA, papel: "noite", imovel: 0, moedas: 1, terceiro: 1, vizinho: 1, resposta: 1, porta: 1, caminhao: 1, mudanca: 0.7, cofre: 1, calcada: 1, aluguel: 0.5 };
const FICA = 64; // quanto cada escolha fica com a rolagem

function decidir(tl, q, maquete) {
  const { estado: e, desenhar } = maquete;
  const [abre, ...falas] = q(".pp-fala");
  Object.assign(e, ESCOLHIDA, { giro: -62, zoom: 0.5 }, ...ESCOLHAS.map(({ cena }) => Object.fromEntries(Object.keys(cena).map((k) => [k, 0]))));
  tl.eventCallback("onUpdate", desenhar)
    .to(e, { giro: -38, zoom: 0.56, duration: 40 }, 0);
  sai(tl, abre, 34);
  ESCOLHAS.forEach(({ camera, cena }, n) => {
    const em = 40 + n * FICA;
    tl.to(e, { ...camera, duration: 26, ease: "power1.inOut" }, em);
    entra(tl, falas[n], em + 10);
    tl.fromTo(falas[n].querySelector(".pp-custo"), { autoAlpha: 0, rotation: 9 }, { autoAlpha: 1, rotation: 0, duration: 14, ease: "back.out(2.6)" }, em + 34);
    Object.entries(cena).forEach(([chave, valor], i) => {
      const lento = ["vizinho", "mudanca", "aluguel"].includes(chave);
      tl.to(e, { [chave]: valor, duration: lento ? 34 : 12, ease: lento ? "none" : "power2.out" }, em + 16 + i * (chave === "resposta" ? 38 : 8));
    });
    if (n < ESCOLHAS.length - 1) sai(tl, falas[n], em + FICA - 4);
  });
  respirar(tl, falas.at(-1), 40 + ESCOLHAS.length * FICA);
  const parar = seguirPonteiro(q(".lp-cidade")[0].closest("section"), maquete);
  return () => { parar(); Object.assign(e, ESCOLHIDA); desenhar(); };
}

export function Escolhas() {
  const raiz = useRef(null);
  useCena(raiz, decidir, ESCOLHIDA, criarAgencia);

  return (
    <section className="pp-planta pp-planta--noite" data-topo="noite" ref={raiz}>
      <div className="lp-palco">
        <canvas className="lp-cidade" aria-hidden="true" />
        <div className="pp-fala">
          <h2>O que decidimos, e o que custou</h2>
          <p>Toda escolha de produto tem um preço. Estas quatro são as que mais moldam o que a Omnimob é, com o que cada uma nos custou.</p>
        </div>
        {ESCOLHAS.map(({ titulo, texto, custo }) => (
          <div className="pp-fala" key={titulo}>
            <h3>{titulo}</h3>
            <p>{texto}</p>
            <p className="pp-custo"><strong>O que isso custa</strong>{custo}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
