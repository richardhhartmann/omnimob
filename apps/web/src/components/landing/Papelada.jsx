import { useRef } from "react";
import { Check, LockSimple, LockSimpleOpen, PenNib, WarningCircle } from "@phosphor-icons/react";
import { gsap } from "gsap";
import { Comissao, comPontos } from "./Comissao.jsx";
import { Trava } from "./Elevador.jsx";
import { Omniflow, Omnimob } from "./Escrita.jsx";
import { descobrir, respirar, useCena } from "./rolagem.js";

const Lacuna = ({ children, falta }) => <u className={`lp-lacuna${falta ? " is-falta" : ""}`}><span>{children}</span></u>;

// Cada assinatura é um traço só: a caneta não sai do papel.
const ASSINATURAS = [
  ["Otávio Lemos", "Vendedor", "M70 44C42 34 16 66 18 98C20 128 52 134 70 108C86 84 82 48 62 42C50 38 46 54 60 58C82 64 106 60 124 38C138 20 142 6 133 7C120 8 116 58 108 96C104 118 95 130 89 122C85 114 102 110 120 119C138 128 150 122 156 106C161 92 150 90 147 102C143 118 158 126 170 112C177 102 182 97 185 100C189 104 181 122 183 122C187 122 193 100 201 100C207 101 199 122 203 122C209 122 212 100 224 101C234 103 228 123 218 120C210 116 222 100 236 108C246 116 256 122 262 112C268 100 258 98 258 106C258 122 280 118 298 96"],
  ["Marina Duarte", "Compradora", "M14 134C28 118 38 44 50 30C58 22 50 96 53 108C56 116 68 42 84 28C94 22 80 98 84 112C87 120 96 96 110 92C120 90 122 98 114 108C104 118 98 106 108 97C116 92 122 94 121 106C120 116 130 112 134 102C137 94 140 95 140 101C139 112 141 116 147 108C152 100 154 96 156 99C158 106 152 115 157 115C163 114 164 98 171 97C177 98 170 114 175 114C184 114 186 96 197 95C206 95 204 110 195 111C186 110 192 96 204 98C208 104 204 114 212 113C232 110 262 92 284 78C296 70 300 74 286 82C230 112 120 138 44 150"],
];

/* Três folhas que se empilham sobre a mesa: o contrato, as assinaturas e a comissão. */
function empilhar(tl, q) {
  const um = (s) => q(s)[0];
  const [contrato, assina, comissao] = q(".lp-folha");
  const recua = (folha, n, em) => tl.to(folha, { y: -20 * n, scale: 1 - 0.035 * n, duration: 28, ease: "sine.inOut" }, em);

  // 1. O contrato cobre o título, e as lacunas se preenchem.
  tl.fromTo(contrato, { y: 430 }, { y: 0, duration: 26, ease: "sine.inOut" }, 0)
    .to(um(".lp-pilha__abre"), { opacity: 0, y: -40, duration: 14 }, 6);
  const falta = um(".lp-lacuna.is-falta");
  const lacunas = q(".lp-lacuna span").filter((l) => l.parentElement !== falta);
  tl.from(lacunas, { opacity: 0, clipPath: "inset(0 100% 0 0)", duration: 4, stagger: 3 }, 18)
    .from(um(".lp-falta"), { autoAlpha: 0, x: -30, duration: 6, ease: "power3.out" }, 48)
    .from(falta.firstElementChild, { opacity: 0, clipPath: "inset(0 100% 0 0)", duration: 5 }, 60)
    .fromTo(falta, { borderColor: "#ec0b5b", backgroundColor: "rgb(236 11 91 / 0.16)" }, { borderColor: "rgb(23 19 42 / 0.35)", backgroundColor: "rgb(236 11 91 / 0)", duration: 4 }, 63)
    .to(um(".lp-falta"), { autoAlpha: 0, x: -20, duration: 5, ease: "power2.in" }, 66);
  respirar(tl, contrato, 70, 24);

  // 2. As assinaturas, e a trava do elevador abre.
  tl.fromTo(assina, { y: 780 }, { y: 0, duration: 28, ease: "sine.inOut" }, 94);
  recua(contrato, 1, 94);
  const [fechado, aberto] = q(".lp-trava__cadeado > *");
  const [pendente, assinado] = q(".lp-trava__contrato > *");
  q(".lp-assinatura > svg").forEach((svg, n) => {
    const [traco, caneta] = svg.children;
    const tamanho = traco.getTotalLength();
    const levar = (ate) => { const { x, y } = traco.getPointAtLength(ate * tamanho); gsap.set(caneta, { x, y }); };
    const em = 118 + n * 25;
    levar(0);
    // `autoRound`: o GSAP arredonda todo px para inteiro, e um traço que vai de 1 a 0 não se desenhava, só aparecia pronto.
    tl.fromTo(traco, { strokeDashoffset: 1.01 }, { strokeDashoffset: 0, duration: 23, ease: "sine.inOut", autoRound: false, onUpdate() { levar(this.ratio); } }, em)
      .fromTo(caneta, { autoAlpha: 0 }, { autoAlpha: 1, duration: 2 }, em - 3)
      .to(caneta, { autoAlpha: 0, duration: 2 }, em + 23);
  });
  tl.to(pendente, { autoAlpha: 0, duration: 2 }, 168)
    .from(assinado, { autoAlpha: 0, duration: 2 }, 168)
    .to(fechado, { autoAlpha: 0, duration: 1 }, 171)
    .from(aberto, { autoAlpha: 0, duration: 1 }, 171)
    .from(um(".lp-trava__cadeado"), { backgroundColor: "rgb(255 255 255 / 0.1)", color: "#d4af37", duration: 3 }, 171)
    .fromTo(um(".lp-trava__cadeado"), { scale: 1 }, { scale: 1.14, duration: 3, yoyo: true, repeat: 1, ease: "power2.out" }, 171);
  respirar(tl, assina, 177, 24);

  // 3. A comissão: as janelas acendem junto com a conta, e a luz delas se abre na divisão.
  tl.fromTo(comissao, { y: 780 }, { y: 0, duration: 28, ease: "sine.inOut" }, 201);
  recua(contrato, 2, 201);
  recua(assina, 1, 201);
  const total = um(".lp-comissao__total span");
  const conta = { feita: 0 };
  const contar = () => { total.textContent = comPontos(Math.round(total.dataset.valor * conta.feita)); }; // o valor é o da hora: a pessoa pode ter mudado
  const desenho = um(".lp-comissao");
  const [corretor, casa] = q(".lp-barra label");
  contar();
  tl.to(conta, { feita: 1, duration: 20, ease: "power2.out", onUpdate: contar }, 220)
    .fromTo(desenho, { "--acesa": 0 }, { "--acesa": 1, duration: 20, ease: "power2.out" }, 220)
    .fromTo(um(".lp-feixe"), { clipPath: "inset(0% 0% 100% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 8 }, 236)
    .fromTo(um(".lp-barra"), { clipPath: "inset(0% -10px 100% -10px)" }, { clipPath: "inset(0% -10px 0% -10px)", duration: 7 }, 243)
    .to(corretor, { x: -5, duration: 4, ease: "back.out(2)" }, 250)
    .to(casa, { x: 5, duration: 4, ease: "back.out(2)" }, 250)
    .from(um(".lp-barra__puxador"), { scale: 0, duration: 4, ease: "back.out(2)" }, 250)
    // A divisória nasce no meio e vai até a regra: é o que conta que ela se puxa.
    .fromTo(desenho, { "--puxada": 0 }, { "--puxada": 1, duration: 9, ease: "power2.inOut" }, 253)
    .from(q(".lp-partes > span"), { autoAlpha: 0, y: -14, duration: 6, stagger: 3, ease: "power3.out" }, 256);
  respirar(tl, comissao, PRONTA);
  return () => { conta.feita = 1; contar(); };
}

const PRONTA = 265; // a comissão inteira na tela

export function Papelada() {
  const raiz = useRef(null);
  useCena(raiz, empilhar);

  return (
    <section className="lp-papelada" id="contrato" data-topo="latao" ref={raiz}>
      <div className="lp-palco lp-cena" onFocus={(ev) => descobrir(ev, PRONTA)}>
        <div className="lp-mesa lp-pilha">
          <div className="lp-pilha__abre"><time>Dia 21, 17h40</time><h2>Falta só a papelada.</h2></div>

          <div className="lp-folha lp-folha--contrato">
            <div className="lp-folha__texto">
              <h3>O contrato se preenche sozinho.</h3>
              <p>Nomes, documentos, endereço e valor por extenso saem do cadastro. Se faltar um dado, a <Omnimob /> diz qual é, e o contrato não sai com campo em branco.</p>
              <p className="lp-nota">Contrato, assinatura e comissão também são do <Omniflow>.</Omniflow></p>
            </div>
            <div className="lp-contrato" aria-hidden="true">
              <h4>Contrato particular de compra e venda de imóvel</h4>
              <p><b>Vendedor.</b> <Lacuna>Otávio Lemos</Lacuna>, brasileiro, casado, CPF <Lacuna>318.***.***-04</Lacuna>.</p>
              <p><b>Compradora.</b> <Lacuna>Marina Duarte</Lacuna>, brasileira, <Lacuna falta>solteira</Lacuna>, CPF <Lacuna>402.***.***-18</Lacuna>.</p>
              <p><b>Imóvel.</b> Apartamento <Lacuna>142</Lacuna>, com <Lacuna>96 m²</Lacuna>, na <Lacuna>Vila Mariana, São Paulo</Lacuna>.</p>
              <p><b>Preço.</b> <Lacuna>R$ 890.000,00</Lacuna> (<Lacuna>oitocentos e noventa mil reais</Lacuna>).</p>
              <p><b>Posse.</b> A chave é entregue depois da escritura, com o imóvel vazio e as contas em dia.</p>
              <div className="lp-falta">
                <WarningCircle size={22} weight="fill" />
                <span><strong>Falta o estado civil da compradora</strong>O contrato não sai com campo em branco.</span>
              </div>
            </div>
          </div>

          <div className="lp-folha lp-folha--assina">
            <div className="lp-folha__texto">
              <h3>A última assinatura abre a porta.</h3>
              <p>Cada um assina de onde estiver, pela Autentique ou pela Clicksign. Com todos os nomes no papel, a trava do fechamento libera.</p>
              <p className="lp-nota">Assinatura digital a partir do Profissional.</p>
            </div>
            <div className="lp-assina" aria-hidden="true">
              <Trava
                cadeado={<><LockSimple size={34} weight="fill" /><LockSimpleOpen size={34} weight="fill" /></>}
                contrato={<li className="lp-trava__contrato"><span className="is-falta"><i />Falta assinar o contrato</span><span><i><Check size={13} weight="bold" /></i>Contrato assinado</span></li>}
              />
              {ASSINATURAS.map(([nome, papel, traco]) => (
                <div className="lp-assinatura" key={nome}>
                  <svg viewBox="0 0 308 164"><path pathLength="1" d={traco} /><g className="lp-caneta"><PenNib x={-7.6} y={-46.8} size={54} weight="fill" /></g></svg>
                  <span>{nome}<small>{papel}</small></span>
                </div>
              ))}
            </div>
          </div>

          <div className="lp-folha lp-folha--comissao">
            <div className="lp-folha__texto">
              <time>Dia 30, 19h</time>
              <h3>Cada um sabe a sua parte.</h3>
              <p>A comissão é dividida no fechamento, pela regra que você definiu. O valor fica gravado no negócio, e mudar a regra depois não mexe no que já foi vendido.</p>
              <p className="lp-folha__convite">Troque os números e puxe a divisão: a conta muda na hora.</p>
            </div>
            <Comissao />
          </div>
        </div>
      </div>
    </section>
  );
}
