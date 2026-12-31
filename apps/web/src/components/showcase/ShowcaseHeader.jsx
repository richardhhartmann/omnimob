import { useEffect, useRef, useState } from "react";
import { ShowcaseLink, ShowcaseLinkExterno, useFiltroDaVitrine, useVitrine } from "./contexto.jsx";
import { DESTINOS_DO_MENU, MENU_PADRAO } from "./menuDoCabecalho.js";
import { BREAKPOINT_MOBILE } from "./tema.js";

/* ────────────────────────────────────────────────────────────────────────────
   O cabeçalho da vitrine.

   Este componente já existia e já era usado pela página pública — mas o editor
   desenhava um cabeçalho PRÓPRIO, com outro padding, outros tamanhos de logo e
   um botão de contato de estilo diferente. Era a divergência mais visível da
   tela: a primeira coisa que a pessoa via no construtor não era a primeira
   coisa que o visitante recebia.

   Agora é este, nos dois.

   ── A ÚNICA DIFERENÇA, E POR QUE ELA É INEVITÁVEL ──

   Na vitrine o cabeçalho é `position: fixed` e encolhe ao rolar a página. No
   editor CLÁSSICO não existe "rolar a página": a prancheta é um retângulo
   estático, e um elemento fixo escaparia dela para a janela do navegador. Lá
   ele fica no fluxo (regra em `styles.css`) e sempre no estado NÃO rolado — que
   é exatamente o estado em que o visitante encontra a página ao chegar.

   No editor do Puck é diferente: a prévia mora num iframe, que ROLA como a
   página publicada, e o cabeçalho fixo gruda no topo dela. Sem o estado rolado
   ele grudava transparente, com os cartões de imóvel passando por trás do
   menu. Por isso a escuta é na janela do PRÓPRIO documento do cabeçalho —
   `ownerDocument.defaultView`, que no iframe é a janela da prévia, e não a do
   editor —, e só fica de fora quando essa janela é a do editor (o clássico).

   ── CELULAR OU COMPUTADOR, PELA MESMA JANELA ──

   `isMobileViewport` booleano é a engine de coordenadas decidindo (vitrine
   antiga e editor clássico, que têm um layout por modo). SEM ele — a árvore
   do Puck —, quem decide é a largura da janela do próprio cabeçalho, pela
   mesma `ownerDocument.defaultView`: no celular, a tela; no editor, o iframe
   da prévia, que tem a largura do aparelho escolhido. Antes o Puck passava
   `false` fixo, e o celular recebia o menu de computador espremido — o mesmo
   que a prévia "Celular" mostrava. */

export function ShowcaseHeader({ tenant, tenantSlug, blockStyles, isMobileViewport, whatsappHref, menu, botao, botaoEstilo }) {
  const { modo } = useVitrine();
  const { aplicarFiltro } = useFiltroDaVitrine();
  const noEditor = modo === "editor";
  const [rolado, setRolado] = useState(false);
  const raiz = useRef(null);
  const automatico = typeof isMobileViewport !== "boolean";
  const [estreita, setEstreita] = useState(
    () => automatico && typeof window !== "undefined" && window.innerWidth < BREAKPOINT_MOBILE,
  );

  useEffect(() => {
    if (!automatico) return undefined;
    const janela = raiz.current?.ownerDocument?.defaultView || window;
    const medir = () => setEstreita(janela.innerWidth < BREAKPOINT_MOBILE);
    medir();
    janela.addEventListener("resize", medir);
    return () => janela.removeEventListener("resize", medir);
  }, [automatico]);
  const celular = automatico ? estreita : isMobileViewport;

  useEffect(() => {
    const janela = raiz.current?.ownerDocument?.defaultView || window;
    if (noEditor && janela === window) return undefined;
    const aoRolar = () => setRolado(janela.scrollY > 50);
    aoRolar();
    janela.addEventListener("scroll", aoRolar);
    return () => janela.removeEventListener("scroll", aoRolar);
  }, [noEditor]);

  const bs = blockStyles?.header || {};
  /* A cor da PÁGINA, e não a do cadastro: trocar a "Cor principal" no editor
     repintava tudo menos o cabeçalho. As duas variáveis são de `estiloDoTema`. */
  const primary = "var(--accent)";
  const sombra = (pct) => `color-mix(in srgb, ${primary} ${pct}%, transparent)`;
  const cheio = rolado || botaoEstilo === "cheio";
  const textoDoBotao = String(botao || "").trim();
  const itens = Array.isArray(menu) ? menu : MENU_PADRAO;
  const nome = tenant?.name || tenantSlug?.toUpperCase() || "Omnimob";
  const inicial = nome.charAt(0).toUpperCase();

  // Rolada, a barra ganha fundo de vidro e o CSS assume o contraste; parada,
  // vale a cor escolhida no painel (ou a herdada do modo claro/escuro).
  const cor = rolado ? undefined : (bs.color || undefined);

  const logo = tenant?.logoUrl ? (
    <img src={tenant.logoUrl} alt={nome} className="brand-logo-image" style={{ width: rolado ? "40px" : "54px", transition: "width 0.4s ease" }} />
  ) : (
    <span style={{ fontSize: rolado ? "18px" : "24px", fontWeight: "700", transition: "font-size 0.4s ease" }}>{inicial}</span>
  );

  const marca = (tamanho) => (
    <div
      className="brand-logo-exclusive"
      style={{
        width: tamanho, height: tamanho, flexShrink: 0,
        background: tenant?.logoUrl ? "transparent" : `linear-gradient(135deg, var(--tenant-secondary), ${primary})`,
        boxShadow: tenant?.logoUrl ? "none" : undefined,
        transition: "all 0.4s ease",
      }}
    >
      {logo}
    </div>
  );

  const classe = `luxury-header-wrapper ${rolado ? "is-scrolled" : "not-scrolled"}`;

  if (celular) {
    return (
      <div ref={raiz} className={classe}>
        <div style={{ padding: "0 24px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", minHeight: "70px" }}>
          <ShowcaseLink para={`/vitrine/${tenantSlug}`} style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0, textDecoration: "none" }}>
            {marca(rolado ? "36px" : "44px")}
            <div className="brand-title-group" style={{ minWidth: 0, color: cor }}>
              <h1 style={{ fontSize: rolado ? "14px" : "16px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", transition: "font-size 0.4s ease" }}>
                {nome}
              </h1>
            </div>
          </ShowcaseLink>
          {whatsappHref ? (
            <ShowcaseLinkExterno
              href={whatsappHref}
              style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0, background: primary, color: "#fff", padding: "10px 16px", borderRadius: "100px", fontWeight: "600", fontSize: "13px", textDecoration: "none", boxShadow: `0 4px 12px ${sombra(33)}` }}
            >
              {textoDoBotao || "Contato"}
            </ShowcaseLinkExterno>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div ref={raiz} className={classe}>
      <div style={{ padding: "0 48px", maxWidth: "1400px", margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <ShowcaseLink para={`/vitrine/${tenantSlug}`} style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: "16px" }}>
          {marca(rolado ? "46px" : "60px")}
          <div className="brand-title-group" style={{ color: cor }}>
            <h1 style={{ fontSize: rolado ? "18px" : "22px", letterSpacing: "-0.5px", transition: "font-size 0.4s ease" }}>{nome}</h1>
            <p style={{ fontSize: "11px", letterSpacing: "1.5px", textTransform: "uppercase", opacity: 0.7, marginTop: "2px" }}>
              {tenant?.slogan || [tenant?.creci ? `CRECI ${tenant.creci}` : null, tenant?.cidade || null].filter(Boolean).join(" · ") || "Alto Padrão"}
            </p>
          </div>
        </ShowcaseLink>

        <nav style={{ display: "flex", alignItems: "center", gap: "36px" }}>
          {itens.map(({ rotulo, destino }, i) => {
            const { ancora, contrato } = DESTINOS_DO_MENU[destino] || DESTINOS_DO_MENU.imoveis;
            return (
            <ShowcaseLink
              key={i}
              /* O contrato vai também no endereço: clicado na ficha de um
                 imóvel, é a vitrine que abre já filtrada. */
              para={`/vitrine/${tenantSlug}${contrato ? `?contrato=${contrato}` : ""}#${ancora}`}
              onClick={contrato ? () => aplicarFiltro({ contrato }) : undefined}
              className="luxury-nav-link"
              style={{ color: cor, textDecoration: "none", fontSize: "14px", fontWeight: "500", transition: "color 0.3s ease" }}
            >
              {rotulo}
            </ShowcaseLink>
            );
          })}
        </nav>

        <div style={{ minWidth: "180px", display: "flex", justifyContent: "flex-end" }}>
          {whatsappHref ? (
            <ShowcaseLinkExterno
              href={whatsappHref}
              style={{
                display: "flex", alignItems: "center", gap: "8px",
                background: cheio ? primary : "transparent",
                border: `1px solid ${cheio ? "transparent" : (cor || "currentColor")}`,
                color: cheio ? "#fff" : (cor || "currentColor"),
                padding: "12px 28px", borderRadius: "100px", fontWeight: "600", fontSize: "14px",
                textDecoration: "none", transition: "all 0.3s ease",
                boxShadow: rolado ? `0 8px 24px ${sombra(40)}` : "none",
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
              {textoDoBotao || "Consultoria"}
            </ShowcaseLinkExterno>
          ) : null}
        </div>
      </div>
    </div>
  );
}
