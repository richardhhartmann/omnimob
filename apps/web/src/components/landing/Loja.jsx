import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { useEfeitos } from "../Efeitos.jsx";
import { criarCidade } from "./cidade.js";
import { Fachada, Interior } from "./Fachada.jsx";

const MADRUGADA = 5.35;

/* ────────────────────────────────────────────────────────────────────────────
   A loja da pessoa, no modal do teste e no de primeiro acesso ao painel. A placa acende letra a letra com o nome digitado,
   a porta de aço sobe com o que já foi preenchido (`erguida`, 0 a 1) e o dia amanhece atrás.

   O céu é o mesmo da página (`cidade.js`), e a fachada é a mesma da rua das vitrines.
   ──────────────────────────────────────────────────────────────────────────── */
export function Loja({ visivel, hora, nome, endereco, erguida, caixas, frase = <>14 dias grátis,<br />sem cartão.</>, porta }) {
  const { podeQuadroAQuadro } = useEfeitos();
  const ceu = useRef(null);
  const cidade = useRef(null);
  const agora = useRef({ hora: MADRUGADA, acesas: 0.3, passeio: 3.9 }).current;

  useEffect(() => {
    if (!visivel) return undefined;
    agora.hora = MADRUGADA;
    cidade.current = criarCidade(ceu.current);
    const medir = () => { cidade.current.medir(2); cidade.current.desenhar(agora); };
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, [visivel]);

  useEffect(() => {
    if (!visivel) return undefined;
    const dia = gsap.to(agora, { hora, duration: podeQuadroAQuadro ? 1.6 : 0.01, ease: "sine.inOut", onUpdate: () => cidade.current.desenhar(agora) });
    return () => dia.kill();
  }, [visivel, hora, podeQuadroAQuadro]);

  return (
    <div className="lm-cena" style={{ "--dia": hora - MADRUGADA, "--erguida": erguida }}>
      <canvas ref={ceu} aria-hidden="true" />
      <p>{frase}</p>
      <div className={`lm-loja${nome ? " is-acesa" : ""}`} aria-hidden="true">
        <Fachada nome={nome || "Sua imobiliária"} letras={Boolean(nome)} endereco={endereco}>
          <Interior porta={porta} />
          <div className="lm-aco" />
        </Fachada>
        <span className="lm-calcada" />
        <div className="lm-mudanca">{caixas.map((c) => <span key={c}>{c}</span>)}</div>
      </div>
    </div>
  );
}
