import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { useLocation, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { loadSession } from "../session";
import { normalizeShowcaseConfig } from "../utils/showcaseConfig";
import { SITE, useSeo } from "../utils/seo";
import { esquemaDaImobiliaria, useDadosEstruturados } from "../utils/dadosEstruturados";
import { loadShowcaseFonts, setCachedTenant } from "../utils/showcaseFonts";
import { VitrineProvider } from "../components/showcase/contexto.jsx";
import { ShowcaseRenderer } from "../components/showcase/ShowcaseRenderer.jsx";
import { useLayoutResolvido } from "../components/showcase/useLayoutResolvido.js";
import { alturaDoConteudo } from "../components/showcase/engine/layoutEngine.js";
import { classeDeAparencia, estiloDoTema, linkWhatsApp, modoDoViewport } from "../components/showcase/tema.js";
import { CreditoOmnimob } from "../components/showcase/CreditoOmnimob.jsx";
import { SkeletonVitrine } from "../components/Skeleton";

/* ────────────────────────────────────────────────────────────────────────────
   A vitrine pública.

   Esta página não desenha mais nada. Ela busca os dados, resolve o layout com a
   MESMA engine do editor e entrega tudo ao renderizador compartilhado — o mesmo
   que o construtor usa. Cabeçalho, título, destaques, grade de imóveis, cartão
   de imóvel, widgets e rodapé são componentes únicos: alterar um deles muda as
   duas telas ao mesmo tempo, que é a única forma de a paridade se manter sem
   alguém precisar lembrar dela.

   O que saiu daqui, e por quê:

     · o bloco condicional que desenhava cada tipo de widget → `ShowcaseWidget`;
     · a marcação do cartão de imóvel → `ShowcasePropertyCard`;
     · `sectionCombinedStyle()` → o cálculo de posição do `ShowcaseRenderer`;
     · `propsShift` — um deslocamento especial só para os blocos abaixo da grade
       de imóveis, que o editor desconhecia;
     · `mobileStack` — um empilhamento em coluna única que jogava fora as
       posições mobile salvas e publicava widgets a 100% de largura mesmo quando
       o editor mostrava 49%. Era a maior quebra de WYSIWYG do produto;
     · `widgetPos()` e a medição por `document.querySelector`.

   Tudo isso virou uma chamada a `useLayoutResolvido`.

   ── E AGORA HÁ DOIS CAMINHOS ──

   Havendo `showcaseConfig.puck`, esta página desenha pelo Puck; não havendo,
   pela engine, como sempre. A chave é o interruptor, e ele é por imobiliária:
   quem ainda não migrou não sente diferença nenhuma, nem no que baixa — o Puck
   entra por `lazy()`, então o pacote da vitrine só cresce para quem migrou.

   Os dois caminhos param no MESMO invólucro (`showcase-body`, tema, fonte,
   cores). O que muda é só quem coloca as peças ali dentro. Um segundo invólucro
   seria a divergência de sempre: a página migrada com um padding diferente da
   não migrada, e ninguém sabendo qual das duas está certa.
   ──────────────────────────────────────────────────────────────────────────── */

/* Sob demanda, e por dois motivos: o Puck é grande, e a vitrine pública é a
   página mais sensível a peso do produto inteiro — é ela que o visitante abre
   pelo link do WhatsApp, no celular, na rua. */
const VitrinePorPuck = lazy(() =>
  import("../components/showcase/VitrinePorPuck.jsx").then((m) => ({ default: m.VitrinePorPuck }))
);

/* O rascunho por cima do que está no ar: a mesma mescla que o "Publicar" faz no
   servidor (`editorVitrineRoutes.js`), só que sem gravar. */
function comRascunho(tenant, rascunho) {
  if (!rascunho) return tenant;
  return {
    ...tenant,
    ...rascunho.cadastro,
    showcaseConfig: { ...tenant?.showcaseConfig, ...rascunho.opcoes, puck: rascunho.documento },
  };
}

export function ShowcasePage({ slugFixo }) {
  /* Em domínio próprio não há slug na URL — ele vem resolvido do host, por
     `slugFixo`. Nos endereços da Omnimob continua vindo da rota. */
  const { tenantSlug: slugDaRota } = useParams();
  const tenantSlug = slugFixo || slugDaRota;
  const location = useLocation();
  /* O "Visualizar" do editor abre a página com `?rascunho=1`. Só vale para quem
     tem sessão nesta imobiliária; para o visitante o endereço é a vitrine normal. */
  const [busca] = useSearchParams();
  const previa = busca.get("rascunho") === "1" && loadSession()?.tenant?.slug === tenantSlug;

  const [payload, setPayload] = useState(null);
  const [carouselIndexes, setCarouselIndexes] = useState({});
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [mode, setMode] = useState(() => modoDoViewport(window.innerWidth));

  useEffect(() => {
    let cancelado = false;
    async function carregar() {
      if (!tenantSlug) return;
      setCarregando(true);
      setErro("");
      try {
        const [dados, doEditor] = await Promise.all([
          api.getPublicShowcase(tenantSlug),
          previa ? api.lerRascunhoDaVitrine(tenantSlug) : null,
        ]);
        if (cancelado) return;
        setPayload({ ...dados, tenant: comRascunho(dados.tenant, doEditor?.rascunho) });
        setCachedTenant(tenantSlug, dados.tenant);
        const indices = {};
        (dados.properties || []).forEach((p) => { indices[p.id] = 0; });
        setCarouselIndexes(indices);
      } catch (err) {
        if (!cancelado) setErro(err.message);
      } finally {
        if (!cancelado) setCarregando(false);
      }
    }
    carregar();
    return () => { cancelado = true; };
  }, [tenantSlug, previa]);

  // O modo é decidido pelo MESMO limiar que o editor usa (ver `tema.js`).
  useEffect(() => {
    const aoRedimensionar = () => setMode(modoDoViewport(window.innerWidth));
    window.addEventListener("resize", aoRedimensionar);
    return () => window.removeEventListener("resize", aoRedimensionar);
  }, []);

  useEffect(() => { loadShowcaseFonts(); }, []);

  // Após navegação SPA, rola até a seção do hash (#destaques / #footer).
  useEffect(() => {
    if (!payload || !location.hash) return;
    const el = document.getElementById(location.hash.slice(1));
    if (el) requestAnimationFrame(() => el.scrollIntoView({ behavior: "smooth" }));
    // `key`: clicar de novo no mesmo item do menu precisa rolar de novo.
  }, [payload, location.hash, location.key]);

  const contratoNoEndereco = new URLSearchParams(location.search).get("contrato");

  const tenant = payload?.tenant || {};
  const properties = payload?.properties || [];

  /* Memoizado porque é a entrada do `useLayoutResolvido`: um objeto novo a cada
     render reiniciaria a resolução em laço. */
  const config = useMemo(
    () => normalizeShowcaseConfig(tenant.showcaseConfig),
    [tenant.showcaseConfig]
  );

  const { layout, registrarPeca } = useLayoutResolvido({ config, mode });

  const nomeVitrine = tenant?.name;

  /* SEO. Precisa vir ANTES do retorno antecipado abaixo, porque hook não pode
     ser condicional. Sem isto toda vitrine seria indexada com o título e a
     descrição da Omnimob, competindo entre si pelas mesmas palavras em vez de
     cada uma aparecer pelo nome da própria imobiliária. */
  useSeo({
    titulo: nomeVitrine ? `${nomeVitrine} — Imóveis disponíveis` : "",
    descricao:
      tenant?.showcaseSubheadline ||
      (nomeVitrine
        ? `Veja os imóveis disponíveis na ${nomeVitrine}: fotos, localização e contato direto com a imobiliária.`
        : ""),
    // Em domínio próprio a vitrine É a raiz do site; nos endereços da Omnimob
    // ela vive sob /vitrine/:slug. O canonical precisa refletir o que vale ali.
    caminho: slugFixo ? "/" : `/vitrine/${tenantSlug}`,
    // A primeira foto do acervo diz mais numa prévia de link do que a marca da
    // Omnimob, que não é a dona desta página.
    imagem: properties?.[0]?.images?.[0]?.url,
  });

  /* A imobiliária como empresa local (telefone, endereço, horários) — ver
     `utils/dadosEstruturados.js`. Mesma regra do hook acima: antes do retorno. */
  useDadosEstruturados("imobiliaria", tenant ? esquemaDaImobiliaria({
    tenant,
    vitrine: payload?.vitrine,
    url: `${SITE}${slugFixo ? "/" : `/vitrine/${tenantSlug}`}`,
  }) : null);

  if (!payload && !erro) {
    return <SkeletonVitrine />;
  }

  const nome = nomeVitrine || tenantSlug?.toUpperCase() || "Omnimob";
  const vitrineTenant = { ...tenant, name: nome };
  const whatsappHref = linkWhatsApp(vitrineTenant);

  function proximaFoto(id, total) {
    setCarouselIndexes((prev) => ({ ...prev, [id]: ((prev[id] || 0) + 1) % total }));
  }
  function fotoAnterior(id, total) {
    setCarouselIndexes((prev) => ({ ...prev, [id]: ((prev[id] || 0) - 1 + total) % total }));
  }

  return (
    /* `dados` é o bloco de dados reais que a mesma resposta traz (equipe,
       endereço, números, regiões). Ele desce por contexto e não por prop
       porque os widgets estão a quatro níveis daqui, dentro do renderizador
       compartilhado — e passar de mão em mão até lá seria a porta para alguém
       resolver que é mais fácil o widget buscar sozinho. */
    <VitrineProvider modo="public" tenantSlug={tenantSlug} dados={payload?.vitrine}>
      <div className={`showcase-body ${classeDeAparencia(layout)}`} style={estiloDoTema(tenant, layout)}>
        {config.puck ? (
          /* ── O caminho novo ────────────────────────────────────────────────
             Sem palco, sem altura calculada, sem posição absoluta: a árvore do
             Puck empilha sozinha, e a responsividade é do CSS.

             O `VitrineProvider` acima continua valendo — o `root` da config
             abre outro, e o de dentro vence. Os dois dizem a mesma coisa; ter o
             de fora aqui é o que mantém o caminho antigo e o novo com um
             invólucro só. */
          <Suspense fallback={<div style={{ minHeight: "100vh" }} />}>
            {/* Sem `showcase-container` aqui: a folha agora é a raiz da config
                (`.vitrine-puck`), para que o EDITOR e a página publicada tenham
                a mesma largura. Ver o bloco da folha no styles.css. */}
            <div className="showcase-puck">
              <VitrinePorPuck
                documento={config.puck}
                metadata={{
                  tenantSlug,
                  dadosDaVitrine: payload?.vitrine || null,
                  filtroInicial: contratoNoEndereco && { contrato: contratoNoEndereco },
                  pagina: {
                    tenant: vitrineTenant,
                    tenantSlug,
                    properties,
                    whatsappHref,
                    carregando,
                    erro,
                  },
                }}
              />
            </div>
          </Suspense>
        ) : (
        <div
          className="showcase-container showcase-builder-canvas showcase-palco"
          style={{ minHeight: `${alturaDoConteudo(layout, mode)}px`, position: "relative" }}
        >
          <ShowcaseRenderer
            config={layout}
            mode={mode}
            tenant={vitrineTenant}
            tenantSlug={tenantSlug}
            properties={properties}
            carouselIndexes={carouselIndexes}
            onProxima={proximaFoto}
            onAnterior={fotoAnterior}
            carregando={carregando}
            erro={erro}
            whatsappHref={whatsappHref}
            envolverPeca={({ pieceId, estilo, temBanner, children }) => (
              <section
                key={pieceId}
                data-piece-id={pieceId}
                ref={registrarPeca(pieceId)}
                className={`showcase-layout-block${temBanner ? " showcase-section-has-bg" : ""}`}
                style={estilo}
              >
                {children}
              </section>
            )}
          />
        </div>
        )}
        {/* Fora do editor de propósito: as PÁGINAS desenham a assinatura do
            produto, depois de tudo o que o editor controla. Ver o componente. */}
        <CreditoOmnimob tenantSlug={tenantSlug} isLightMode={classeDeAparencia(layout) === "showcase-theme-light"} />
        {previa ? <div className="vitrine-previa" role="status">Prévia do rascunho. O visitante só vê depois que você publicar.</div> : null}
      </div>
    </VitrineProvider>
  );
}
