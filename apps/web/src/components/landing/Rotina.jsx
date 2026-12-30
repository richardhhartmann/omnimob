import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEfeitos } from "../Efeitos.jsx";
import { comEscrita } from "./Escrita.jsx";

gsap.registerPlugin(ScrollTrigger);

/* O quadro de chaves da portaria: um gancho para cada coisa que a história do 142
   não mostra. O gancho do 142 está vazio, porque a chave saiu para a visita. */
const CHAVES = [
  { nome: "Equipe e permissões", texto: "Cada cargo abre só as telas de que precisa, com dia e hora para entrar." },
  { nome: "Relatórios e metas", texto: "Vendas, leads e meta por corretor. Na tela, em Excel ou em PDF." },
  { nome: "Financeiro", texto: "Contas a pagar e a receber, com parcelas e o caixa mês a mês." },
  { nome: "O que cada cliente procura", texto: "Anote o perfil, e a Omnimob mostra quais imóveis do acervo servem para ele." },
  { nome: "Registro de atividade", texto: "Quem criou, mudou ou apagou cada coisa, com data e hora." },
  { nome: "Mudança de sistema", texto: "Traga o acervo pelo endereço do feed que o sistema antigo já publica." },
  { nome: "Tour 360°", texto: "O visitante gira o ambiente antes de marcar a visita. Do Profissional em diante." },
  { nome: "API e webhooks", texto: "Ligue o site ou o CRM que você já usa. Do Profissional em diante." },
  { nome: "Pergunte aos seus dados", texto: "Escreva a dúvida em português e receba o número da sua imobiliária. No Premium." },
  { nome: "No celular", texto: "O painel abre no navegador do aparelho e vira aplicativo na tela inicial." },
  { nome: "Suporte", texto: "Abra um chamado de dentro do painel e siga a conversa por lá." },
  { nome: "142", texto: "Esta não está aqui. O Rafael levou para a visita de sábado, às 10h.", vazio: true },
];

// A cabeça muda de forma e o segredo (a fundura de cada corte) também: não há duas iguais.
const CABECAS = [
  "M20 2a17 17 0 1 0 0 34 17 17 0 0 0 0-34z",
  "M10 2h20l8 9v16l-8 9H10l-8-9V11z",
  "M8 4h24q5 0 5 5v18q0 9-9 9H12q-9 0-9-9V9q0-5 5-5z",
];
const SEGREDOS = [[3, 1, 4, 2], [1, 4, 2, 3], [4, 2, 1, 4], [2, 3, 4, 1]];
const Chave = ({ n }) => (
  <svg className="lp-chave" viewBox="0 0 40 100" width="40" height="100" aria-hidden="true">
    <path d={`M14 34h12v10${SEGREDOS[n % 4].map((c) => `l${-c - 1} 4v2l${c + 1} 4`).join("")}v6l-6 8-6-8z`} fill="#b8942a" />
    <path d="M17.5 38v50" stroke="#7d6015" strokeWidth="2" />
    <path d={`${CABECAS[n % 3]}M20 6a5 5 0 1 0 0 10 5 5 0 0 0 0-10z`} fillRule="evenodd" fill="#d4af37" />
  </svg>
);

export function Rotina() {
  const raiz = useRef(null);
  const { podeQuadroAQuadro } = useEfeitos();

  // As chaves balançam com o tranco da rolagem, e param sozinhas.
  useEffect(() => {
    if (!podeQuadroAQuadro) return undefined;
    const ctx = gsap.context(() => {
      const chaves = gsap.utils.toArray(".lp-chave");
      let forca = 0;
      ScrollTrigger.create({
        trigger: raiz.current, start: "top bottom", end: "bottom top",
        onUpdate: (r) => {
          const nova = gsap.utils.clamp(-15, 15, r.getVelocity() / -130);
          if (Math.abs(nova) < Math.abs(forca) * 0.9) return;
          forca = nova;
          gsap.to(chaves, {
            keyframes: [
              { rotate: (i) => nova * (0.6 + ((i * 7) % 5) * 0.14), duration: 0.18, ease: "power2.out" },
              { rotate: 0, duration: 1.7, ease: "elastic.out(1.1, 0.22)", onStart: () => { forca = 0; } },
            ],
            overwrite: true,
          });
        },
      });
    }, raiz);
    return () => ctx.revert();
  }, [podeQuadroAQuadro]);

  return (
    <section className="lp-secao lp-rotina" id="rotina" data-topo="preto" ref={raiz}>
      <h2>Tem chave para o resto da rotina.</h2>
      <p className="lp-rotina__abre">Marina está na visita, e a imobiliária não para. O que mais está pendurado aqui:</p>
      <ul className="lp-quadro-de-chaves">
        {CHAVES.map((c, n) => (
          <li key={c.nome} className={c.vazio ? "is-vazio" : ""}>
            <span className="lp-gancho">{c.vazio ? null : <Chave n={n} />}</span>
            <div><h3>{c.nome}</h3><p>{comEscrita(c.texto)}</p></div>
          </li>
        ))}
      </ul>
    </section>
  );
}
