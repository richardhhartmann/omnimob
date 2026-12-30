import { useRef } from "react";
import { Link } from "react-router-dom";
import { Foto } from "./Abertura.jsx";
import { camera, JANELA } from "./cidade.js";
import { Rodape } from "./Rodape.jsx";
import { descobrir, emUnidades, respirar, useCena } from "./rolagem.js";

const PRONTO = 146; // os botões do fecho à vista, contando da folha das dúvidas para a frente
const aFolha = () => emUnidades(window.innerHeight);
const NOITE = { hora: 20, fachada: true, com142: true, mergulho: 0, afasta: 1, sobe: 0, luz: 1, acesas: 0.96, passeio: 1 };

/* A abertura ao contrário. A primeira tela de rolagem é a folha das dúvidas subindo: ela descobre a sala do
   142, mobiliada e no escuro. A luz acende, a câmera sai pela janela por onde tinha entrado, e o prédio
   inteiro acende junto. */
function anoitecer(tl, q, cidade) {
  const { estado: e, desenhar } = cidade;
  const [chave, predio] = q(".lp-texto");
  const [foto] = q(".lp-foto");
  Object.assign(e, { com142: false, mergulho: 1, afasta: 0, acesas: 0.07, passeio: 0.8 });
  const quadro = () => {
    const { largura, altura } = cidade.tamanho;
    const { x, y, z } = camera({ largura, altura, ...e });
    const [w, h] = [JANELA.w * z, JANELA.h * z];
    Object.assign(foto.style, { width: `${w}px`, height: `${h}px`, transform: `translate(${x - w / 2}px, ${y - h / 2}px)` });
    desenhar({ fachada: e.mergulho < 1 });
  };
  quadro();
  cidade.quadro = quadro;
  tl.eventCallback("onUpdate", quadro);
  const vista = aFolha();
  tl.to(q(".lp-foto__apagada"), { autoAlpha: 0, duration: 2.5 }, vista + 4)
    .to(e, { mergulho: 0, duration: 50, ease: "sine.inOut" }, vista + 18)
    .from(q(".lp-foto__caixilho"), { autoAlpha: 0, duration: 26 }, vista + 34)
    .from(chave, { opacity: 0, y: 30, duration: 12, ease: "power2.out" }, vista + 56);
  respirar(tl, chave, vista + 68, 34);
  tl.to(chave, { autoAlpha: 0, y: -60, duration: 9, ease: "power1.in" }, vista + 102)
    .to(e, { afasta: 1, passeio: 1, duration: 44, ease: "sine.inOut" }, vista + 102)
    .to(e, { acesas: 0.96, duration: 38, ease: "power1.inOut" }, vista + 108)
    .from(predio, { opacity: 0, y: 40, duration: 16, ease: "power2.out" }, vista + 127)
    .fromTo(predio, { pointerEvents: "none" }, { pointerEvents: "auto", duration: 0.1 }, vista + 131); // invisível, ele não rouba o clique
  respirar(tl, predio, vista + PRONTO);
  return () => { cidade.quadro = desenhar; Object.assign(e, NOITE); desenhar(); };
}

export function Fecho({ aoTestar, aoVerPorDentro }) {
  const raiz = useRef(null);
  useCena(raiz, anoitecer, NOITE);

  return (
    <>
      <section className="lp-fim" ref={raiz} aria-label="A chave entregue">
        {/* A cena já está parada atrás da folha das dúvidas: a cor do topo só vale com ela descoberta. */}
        <span className="lp-fim__chegada" data-topo="fim" />
        <div className="lp-palco lp-cena" onFocus={(ev) => descobrir(ev, aFolha() + PRONTO)}>
          <canvas className="lp-cidade" aria-hidden="true" />
          <div className="lp-foto" aria-hidden="true">
            <Foto nome="sala-noite" loading="lazy" />
            <Foto nome="sala-apagada" className="lp-foto__apagada" loading="lazy" />
            <div className="lp-foto__caixilho" />
          </div>
          <div className="lp-texto">
            <time>Dia 32, 20h</time>
            <h2>A luz do 142<br />acendeu.</h2>
            <p>Marina recebeu a chave. Do primeiro cadastro até aqui, ninguém digitou nada duas vezes.</p>
          </div>
          <div className="lp-texto lp-fim__predio">
            <h2>Agora imagine o prédio inteiro.</h2>
            <p>Todos os imóveis e toda a equipe, ao mesmo tempo, no mesmo lugar. São 14 dias com tudo liberado, sem cartão.</p>
            <div className="lp-botoes">
              <button type="button" className="lp-botao" onClick={() => aoTestar("", "fecho")}>Testar grátis por 14 dias</button>
              <Link className="lp-botao lp-botao--vazado" to="/demo" onClick={() => aoVerPorDentro("fecho")}>Ver o painel por dentro</Link>
            </div>
            <p className="lp-nota">O apartamento, as pessoas e as datas desta história são ilustrativos.</p>
          </div>
        </div>
      </section>

      <Rodape naLanding />
    </>
  );
}
