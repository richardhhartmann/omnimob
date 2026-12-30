import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEfeitos } from "../Efeitos.jsx";
import { ESCURO, gente, LATAO, LILAS, maquete, mesa, movel, notebook, PAPEL, ROXO, vaso } from "./maquete.js";

gsap.registerPlugin(ScrollTrigger);

/* Para quem é: a mesma maquete da página, do tamanho de cada equipe. Ela sobe do papel ao chegar na tela, e com o
   ponteiro em cima vira de lado e a equipe acena. */

const ELENCO = [["corretora", ROXO], ["atendente", PAPEL], ["cliente", LATAO], ["dona", LILAS]];
const quadro = (c) => { c.fillStyle = PAPEL; c.fillRect(0, 0, 78, 50); c.fillStyle = ROXO; c.fillRect(5, 5, 68, 40); c.fillStyle = LATAO; c.beginPath(); c.moveTo(20, 45); c.lineTo(20, 29); c.lineTo(39, 13); c.lineTo(58, 29); c.lineTo(58, 45); c.fill(); };

/** Uma sala só, com uma mesa por pessoa, de `lado` por `lado`. */
function escritorio(lado) {
  const [larga, funda] = [lado * 214 + 96, lado * 204 + 104];
  const lugares = Array.from({ length: lado * lado }, (_, n) => [54 + (n % lado) * 214, 112 + Math.floor(n / lado) * 204]);
  const meio = larga / 2;
  return maquete({
    salas: { sala: { chao: [16, 16, larga - 16, funda - 14], piso: "#ffefc2", tabuas: true } },
    paredes: [[0, 0, larga, 16, "sala"], [0, 16, 16, funda, "sala"], [larga - 16, 16, larga, funda, "sala"], [16, funda - 14, meio - 50, funda, "sala", 30], [meio + 50, funda - 14, larga - 16, funda, "sala", 30]],
    moveis: [
      movel("sala", 0.3, [[meio - 39, 17, meio + 39, 18, 20, 70, PAPEL]], (m, k) => k > 0.3 && m.naFrente(meio - 39, 18, 70 * k, quadro)),
      vaso("sala", larga - 52, 26, 0.45),
      ...lugares.map(([x, y], n) => movel("sala", 0.3 + (n / lugares.length) * 0.25, [...mesa(x, y, x + 150, y + 62, n % 2 ? PAPEL : LATAO), ...notebook(x + 52, y + 18)])),
    ],
    equipe: lugares.map(([x, y], n) => {
      const [quem, camisa] = ELENCO[(n + lado) % 4];
      return gente("sala", x + 74, y - 18, quem, camisa, ESCURO, { olha: n % 2 ? -1 : 1, agora: ({ ola }) => (ola ? { braco: 2.45 + Math.sin(ola * 9 + n) * 0.32 } : {}) });
    }),
    regua: (W) => W / 360, // a folha tem 360 de largura, em qualquer tela
  });
}

const FOLHA = { x: 0, y: 0, giro: -38, tomba: 56, cx: 0.5, cy: 0.54, olhar: 0, papel: "roxo", traco: 1, cheia: 1, cotas: 0, fio: 0, veu: 0, sala: 1, ola: 0 };

export function Escritorio({ lado, zoom }) {
  const tela = useRef(null);
  const { podeQuadroAQuadro, podeWebGL } = useEfeitos();

  useEffect(() => {
    const canvas = tela.current;
    const cartao = canvas.closest("li");
    const pintura = escritorio(lado)(canvas);
    const e = { ...FOLHA, x: (lado * 214 + 96) / 2, y: (lado * 204 + 104) / 2, zoom };
    const desenhar = () => pintura.desenhar(e);
    const observador = new ResizeObserver(() => { pintura.medir(podeWebGL ? 2 : 1); desenhar(); });
    observador.observe(canvas);
    if (!podeQuadroAQuadro) return () => observador.disconnect();

    const cena = gsap.context(() => gsap.fromTo(e, { sala: 0, giro: -12, tomba: 78 }, { sala: 1, giro: -38, tomba: 56, duration: 1.7, ease: "power1.inOut", onUpdate: desenhar, scrollTrigger: { trigger: canvas, start: "top 82%" } }));
    const acenar = gsap.to(e, { ola: "+=1", duration: 1, repeat: -1, ease: "none", paused: true, onUpdate: desenhar });
    const virar = (giro) => gsap.to(e, { giro, duration: 0.9, ease: "power2.out", overwrite: "auto", onUpdate: desenhar });
    const chega = () => { if (e.sala < 1) return; virar(-54); acenar.play(); };
    const sai = () => { if (e.sala < 1) return; acenar.pause(); e.ola = 0; virar(-38); };
    cartao.addEventListener("pointerenter", chega);
    cartao.addEventListener("pointerleave", sai);
    return () => { cartao.removeEventListener("pointerenter", chega); cartao.removeEventListener("pointerleave", sai); observador.disconnect(); cena.revert(); acenar.kill(); gsap.killTweensOf(e); };
  }, [podeQuadroAQuadro, podeWebGL]);

  return <canvas ref={tela} aria-hidden="true" />;
}
