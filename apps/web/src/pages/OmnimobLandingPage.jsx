import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { EfeitosProvider } from "../components/Efeitos.jsx";
import { ExitIntentModal } from "../components/ExitIntentModal";
import { trackLandingEvent } from "../components/LandingGrowthV4";
import { TrialModal } from "../components/TrialModal";
import { Abertura } from "../components/landing/Abertura.jsx";
import { Carrossel } from "../components/landing/Carrossel.jsx";
import { Duvidas, Relatos } from "../components/landing/Duvidas.jsx";
import { Elevador } from "../components/landing/Elevador.jsx";
import { Fecho } from "../components/landing/Fecho.jsx";
import { Marina } from "../components/landing/Marina.jsx";
import { Papelada } from "../components/landing/Papelada.jsx";
import { Planos, usePlanos } from "../components/landing/Planos.jsx";
import { Rotina } from "../components/landing/Rotina.jsx";
import { Topo, useCorDoTopo } from "../components/landing/Topo.jsx";
import { useEsquemaDaOmnimob } from "../utils/esquemaDaOmnimob";
import { MINIMO_DA_PAREDE } from "../utils/relatosDaParede";
import { useSeo } from "../utils/seo";
import "../components/landing/landing.css";
import "../components/landing/celular.css";

/* ────────────────────────────────────────────────────────────────────────────
   A página de vendas, contada pela venda do apartamento 142. Cada parte da história
   é uma seção com o próprio jeito de se mover com a rolagem (ver `landing/rolagem.js`),
   e entre elas ficam as seções calmas: o que mais vem no painel, os preços e as dúvidas.
   ──────────────────────────────────────────────────────────────────────────── */

export function OmnimobLandingPage() {
  return <EfeitosProvider><Pagina /></EfeitosProvider>;
}

const SECOES = [["Divulgação", "#divulgacao"], ["Omniflow", "#omniflow"], ["Planos", "#planos"], ["Dúvidas", "#faq"]];

function Pagina() {
  const raiz = useRef(null);
  const planos = usePlanos();

  useEsquemaDaOmnimob();
  useSeo({
    titulo: "Omnimob — Sua imobiliária, em movimento.",
    descricao:
      "Software para imobiliárias e corretores: cadastro de imóveis, vitrine digital personalizável, captação e gestão de leads, e envio aos portais imobiliários.",
    caminho: "/",
  });

  // As avaliações reais publicadas. Sem elas (ou sem servidor) a seção não aparece.
  const [relatos, setRelatos] = useState([]);
  useEffect(() => {
    let vivo = true;
    api.relatosDaParede().then((r) => { if (vivo) setRelatos(r.reais || []); }).catch(() => {});
    return () => { vivo = false; };
  }, []);

  // Uma porta só para o teste. `plano` guarda com qual a pessoa se identificou.
  const [teste, setTeste] = useState({ aberto: false, plano: "" });
  const abrirTeste = (plano = "", origem = "") => {
    trackLandingEvent("trial_open", { source: origem || (plano ? "pricing" : "landing"), plan: plano || undefined });
    setTeste({ aberto: true, plano });
  };
  const verPorDentro = (origem) => trackLandingEvent("demo_open", { source: origem });

  /* `/?teste=1` abre o teste ao chegar: é para onde a demonstração manda quem gostou.
     A query sai da barra em seguida, para o recarregamento não reabrir o modal. */
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.get("teste")) return;
    abrirTeste("", "demo");
    url.searchParams.delete("teste");
    window.history.replaceState(null, "", url);
  }, []);

  // Quem chega por `omnimob.app/#planos`: o navegador procurou a seção antes de a página existir.
  useEffect(() => { document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: "instant" }); }, []);

  const temRelatos = relatos.length >= MINIMO_DA_PAREDE;
  useCorDoTopo(raiz, temRelatos);

  return (
    <div className="lp lp-venda" data-ceu="escuro" ref={raiz}>
      <Topo marca="#abertura" rotulo="Seções" links={SECOES}>
        <button type="button" className="lp-botao lp-botao--menor" onClick={() => abrirTeste("", "header")}>Testar grátis</button>
      </Topo>
      <main>
        <Abertura aoTestar={abrirTeste} aoVerPorDentro={verPorDentro} />
        <Carrossel />
        <Marina />
        <Rotina />
        <Elevador />
        <Papelada />
        {temRelatos ? <Relatos relatos={relatos} /> : null}
        <Planos {...planos} aoTestar={abrirTeste} />
        <Duvidas />
      </main>
      <Fecho aoTestar={abrirTeste} aoVerPorDentro={verPorDentro} />

      <ExitIntentModal trialAberto={teste.aberto} onTeste={() => abrirTeste("", "exit-intent")} />
      <TrialModal
        aberto={teste.aberto}
        planos={planos.colunas}
        planoDesejado={teste.plano}
        temFlow={planos.temFlow}
        alternarFlow={planos.alternarFlow}
        aoFechar={() => setTeste((t) => ({ ...t, aberto: false }))}
      />
    </div>
  );
}
