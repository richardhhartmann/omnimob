export const DEFAULT_HIGHLIGHTS = [
  {
    title: "Curadoria local",
    description: "Imóveis selecionados com foco em localização, liquidez e potencial de valorização.",
  },
  {
    title: "Atendimento rápido",
    description: "A equipe da imobiliária recebe seu interesse imediatamente para agilizar a resposta.",
  },
  {
    title: "Detalhes completos",
    description: "Veja fotos, metragem, tipo do imóvel, quartos, suítes, vagas e informações da região.",
  },
];

/* Estes textos eram gravados SEM acento, e há vitrine no ar com eles. Quem nunca
   os mudou vê o texto corrigido; texto escrito pela pessoa não casa e fica como está. */
const semAcento = (t) => t.normalize("NFD").replace(/\p{M}/gu, "");
const PADRAO_ANTIGO = new Map(
  DEFAULT_HIGHLIGHTS.flatMap((h) => [h.title, h.description]).map((t) => [semAcento(t), t]),
);
export const comAcento = (texto) => PADRAO_ANTIGO.get(texto) || texto;

// Ritmo vertical consistente (~60px entre blocos) e sem sobreposição com os
// widgets padrão, para que "Resetar Tudo" gere uma página espaçada e moderna.
export const DEFAULT_LAYOUT = {
  header:     { x: 0, y: 0,    w: 100, h: 90  },
  title:      { x: 0, y: 150,  w: 100, h: 260 },
  highlights: { x: 0, y: 470,  w: 100, h: 240 },
  properties: { x: 0, y: 770,  w: 100, h: 640 },
  footer:     { x: 0, y: 2360, w: 100, h: 220 },
};

export const DEFAULT_MOBILE_LAYOUT = {
  header:     { x: 0, y: 0,    w: 100, h: 80  },
  title:      { x: 0, y: 100,  w: 100, h: 320 },
  highlights: { x: 0, y: 440,  w: 100, h: 800 },
  properties: { x: 0, y: 1260, w: 100, h: 1200 },
  footer:     { x: 0, y: 3900, w: 100, h: 400 },
};

export const DEFAULT_WIDGETS = [
  {
    id: "default-stats",
    type: "stats",
    title: "Nossos Números",
    content: "200+|Imóveis vendidos|15 anos|De experiência|4.9★|Avaliação média",
    ctaLabel: "", ctaUrl: "", backgroundColor: "", color: "",
    layout: {
      desktop: { x: 0, y: 1470, w: 100, h: 240 },
      mobile:  { x: 0, y: 2520, w: 100, h: 320 },
    },
    hidden: false,
  },
  {
    id: "default-testimonial",
    type: "testimonial",
    title: "— Maria Silva, Compradora",
    content: "\"Encontrei o imóvel dos meus sonhos em menos de uma semana. Atendimento excepcional e sem burocracia!\"",
    ctaLabel: "", ctaUrl: "", backgroundColor: "", color: "",
    layout: {
      desktop: { x: 0, y: 1770, w: 49, h: 240 },
      mobile:  { x: 0, y: 2880, w: 100, h: 300 },
    },
    hidden: false,
  },
  {
    id: "default-hours",
    type: "hours",
    title: "Horário de Atendimento",
    content: "Segunda a Sexta: 09h às 18h<br>Sábados: 09h às 13h<br>Domingos e Feriados: Fechado",
    ctaLabel: "", ctaUrl: "", backgroundColor: "", color: "",
    layout: {
      desktop: { x: 51, y: 1770, w: 49, h: 240 },
      mobile:  { x: 0, y: 3220, w: 100, h: 280 },
    },
    hidden: false,
  },
  {
    id: "default-cta",
    type: "cta",
    title: "Pronto para encontrar seu imóvel?",
    content: "Fale com nossa equipe e receba as melhores opções para o seu perfil de comprador.",
    ctaLabel: "Falar no WhatsApp",
    ctaUrl: "https://wa.me/",
    backgroundColor: "", color: "",
    layout: {
      desktop: { x: 0, y: 2070, w: 100, h: 230 },
      mobile:  { x: 0, y: 3540, w: 100, h: 300 },
    },
    hidden: false,
  },
];

const BLOCK_KEYS = ["topbar", "header", "title", "highlights", "properties", "footer"];

function emptyBlockStyle() {
  return { backgroundColor: "", color: "", backgroundImage: "", backgroundOverlay: 0, backgroundBrightness: 1 };
}

function clamp01(n) {
  return Math.min(1, Math.max(0, n));
}

function clampBrightness(n) {
  return Math.min(2, Math.max(0.3, n));
}

function normalizeBlockStyles(raw) {
  const base = raw && typeof raw === "object" ? raw : {};
  return Object.fromEntries(
    BLOCK_KEYS.map((key) => {
      const b = base[key] || {};
      const overlayRaw = b.backgroundOverlay;
      const brightRaw = b.backgroundBrightness;
      let overlay = 0;
      if (typeof overlayRaw === "number" && Number.isFinite(overlayRaw)) overlay = clamp01(overlayRaw);
      else if (typeof overlayRaw === "string" && overlayRaw !== "") {
        const p = parseFloat(overlayRaw);
        if (Number.isFinite(p)) overlay = clamp01(p);
      }
      let brightness = 1;
      if (typeof brightRaw === "number" && Number.isFinite(brightRaw)) brightness = clampBrightness(brightRaw);
      else if (typeof brightRaw === "string" && brightRaw !== "") {
        const p = parseFloat(brightRaw);
        if (Number.isFinite(p)) brightness = clampBrightness(p);
      }
      return [
        key,
        {
          backgroundColor: typeof b.backgroundColor === "string" ? b.backgroundColor : "",
          color: typeof b.color === "string" ? b.color : "",
          backgroundImage: typeof b.backgroundImage === "string" ? b.backgroundImage : "",
          backgroundOverlay: overlay,
          backgroundBrightness: brightness,
        },
      ];
    })
  );
}

function normalizeHighlightStylesRow(row) {
  const r = row && typeof row === "object" ? row : {};
  return {
    backgroundColor: typeof r.backgroundColor === "string" ? r.backgroundColor : "",
    color: typeof r.color === "string" ? r.color : "",
    /* Opacidade do FUNDO do cartão, de 0 a 1.

       Guardada à parte da cor, e não embutida num `rgba(...)`, por uma razão
       prática: o `<input type="color">` do navegador só fala hexadecimal, e um
       valor com alfa dentro voltaria dele truncado — a pessoa mexeria na cor e
       perderia a transparência sem entender por quê.

       `null` é "não escolhida", e é diferente de `0`: zero é um cartão
       invisível que alguém pediu; ausente é o cartão herdando o fundo do bloco,
       que é como todos nascem. */
    backgroundOpacity: r.backgroundOpacity === null || r.backgroundOpacity === undefined
      ? null
      : Math.min(1, Math.max(0, num(r.backgroundOpacity, 1))),
  };
}

function num(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeRect(raw, fallback) {
  const r = raw && typeof raw === "object" ? raw : {};
  return {
    x: num(r.x, fallback.x),
    y: num(r.y, fallback.y),
    w: num(r.w, fallback.w),
    h: num(r.h, fallback.h),
  };
}

/* ── Migração silenciosa do widget para layout por modo ──────────────────────
   Widget nasceu com `x/y/w/h` soltos no objeto — uma posição só, compartilhada
   por desktop e mobile. Blocos sempre tiveram `layout` e `mobileLayout`
   separados, então mexer no celular arrastava o widget também no desktop.

   O formato novo é `widget.layout = { desktop, mobile }`. Config antigo entra
   aqui com os campos soltos e sai com os dois modos preenchidos — o mobile
   começa como cópia do desktop, que é exatamente o comportamento de antes; a
   partir daí cada modo anda sozinho.

   Os campos soltos CONTINUAM na saída, espelhando o desktop. Não é resíduo: a
   vitrine pública e qualquer leitor antigo do JSON leem por ali, e o espelho
   deixa o formato novo entrar sem exigir que todos mudem no mesmo commit. */
function normalizeWidget(widget, index) {
  const w = widget && typeof widget === "object" ? widget : {};
  const legado = {
    x: num(w.x, 0),
    y: num(w.y, 1080 + index * 230),
    w: num(w.w, 50),
    h: num(w.h, 200),
  };
  const layoutRaw = w.layout && typeof w.layout === "object" ? w.layout : {};
  const desktop = normalizeRect(layoutRaw.desktop, legado);
  const mobile = normalizeRect(layoutRaw.mobile, desktop);

  return {
    id: typeof w.id === "string" && w.id ? w.id : `widget-${Date.now()}-${index}`,
    type: typeof w.type === "string" && w.type ? w.type : "text",
    title: typeof w.title === "string" ? w.title : "Novo widget",
    content: typeof w.content === "string" ? w.content : "Conteudo do widget.",
    ctaLabel: typeof w.ctaLabel === "string" ? w.ctaLabel : "",
    ctaUrl: typeof w.ctaUrl === "string" ? w.ctaUrl : "",
    backgroundColor: typeof w.backgroundColor === "string" ? w.backgroundColor : "",
    color: typeof w.color === "string" ? w.color : "",
    layout: { desktop, mobile },
    // Espelho do desktop, para leitores que ainda não conhecem `layout`.
    x: desktop.x,
    y: desktop.y,
    w: desktop.w,
    h: desktop.h,
    hidden: w.hidden === true,
    locked: w.locked === true,
    /* ── Fonte de conteúdo da peça ─────────────────────────────────────────
       `false` = o cliente desligou os dados reais e escreve tudo à mão.
       AUSENTE = usa a fonte real, que é o padrão.

       Repare que NÃO normalizamos para booleano. Um `usarDadosReais: true`
       gravado em toda peça diria que a escolha foi feita, quando não foi — e a
       ausência é o que permite mudar o padrão no futuro sem reescrever a
       configuração de todo mundo. Só o `false` é um fato, porque só ele foi
       alguém clicando. */
    ...(w.usarDadosReais === false ? { usarDadosReais: false } : {}),
  };
}

/** Retângulo do widget no modo pedido ("desktop" | "mobile"). */
export function widgetRect(widget, mode) {
  const fallback = {
    x: num(widget?.x, 0),
    y: num(widget?.y, 1080),
    w: num(widget?.w, 50),
    h: num(widget?.h, 200),
  };
  const raw = widget?.layout?.[mode === "mobile" ? "mobile" : "desktop"];
  return normalizeRect(raw, fallback);
}

/** Devolve uma cópia do widget com o retângulo daquele modo trocado. */
export function withWidgetRect(widget, mode, rect) {
  const alvo = mode === "mobile" ? "mobile" : "desktop";
  const atual = {
    desktop: widgetRect(widget, "desktop"),
    mobile: widgetRect(widget, "mobile"),
  };
  const proximo = { ...atual, [alvo]: { ...atual[alvo], ...rect } };
  return {
    ...widget,
    layout: proximo,
    // O espelho legado acompanha o desktop, e só ele.
    x: proximo.desktop.x,
    y: proximo.desktop.y,
    w: proximo.desktop.w,
    h: proximo.desktop.h,
  };
}

/* Os estilos da divisória das seções zebradas (`campoEstiloDaZebra`). A lista
   mora aqui, e não no campo, porque três lugares a leem: a raiz do Puck, a
   normalização e a página do imóvel. "chapada" é o de sempre. */
export const ESTILOS_DA_ZEBRA = ["chapada", "suave", "linhas", "ondas"];

/**
 * As classes da zebra, para as duas páginas que a desenham (vitrine e imóvel).
 * Estilo desconhecido cai na chapada, que não tem classe própria.
 */
export function classesDaZebra(ligada, estilo) {
  if (!ligada) return "";
  return ESTILOS_DA_ZEBRA.includes(estilo) && estilo !== "chapada"
    ? ` is-zebrada zebra--${estilo}`
    : " is-zebrada";
}

/**
 * Config JSON salvo no tenant.showcaseConfig
 */
export function normalizeShowcaseConfig(raw) {
  const cfg = raw && typeof raw === "object" ? raw : {};
  const highlightsRaw = Array.isArray(cfg.highlights) ? cfg.highlights : [];

  let highlights;
  if (highlightsRaw.length === 0) {
    highlights = DEFAULT_HIGHLIGHTS.map((h) => ({ ...h }));
  } else {
    highlights = highlightsRaw.map((h, i) => ({
      title: (h && typeof h.title === "string" && h.title) || DEFAULT_HIGHLIGHTS[i]?.title || "Novo destaque",
      description:
        (h && typeof h.description === "string" && h.description) ||
        DEFAULT_HIGHLIGHTS[i]?.description ||
        "Descreva o beneficio aqui.",
    }));
  }

  const layout = cfg.layout && typeof cfg.layout === "object" ? cfg.layout : {};
  const mergedLayout = Object.fromEntries(
    Object.entries(DEFAULT_LAYOUT).map(([key, base]) => {
      const next = layout[key] || {};
      return [
        key,
        {
          x: Number.isFinite(next.x) ? next.x : base.x,
          y: Number.isFinite(next.y) ? next.y : base.y,
          w: Number.isFinite(next.w) ? next.w : base.w,
          h: Number.isFinite(next.h) ? next.h : base.h,
        },
      ];
    })
  );

  // Mobile layout: defaults to desktop layout if not yet saved
  const mobileLayoutRaw = cfg.mobileLayout && typeof cfg.mobileLayout === "object" ? cfg.mobileLayout : {};
  const mobileLayout = Object.fromEntries(
    Object.entries(DEFAULT_MOBILE_LAYOUT).map(([key, base]) => {
      const next = mobileLayoutRaw[key] || {};
      return [
        key,
        {
          x: Number.isFinite(next.x) ? next.x : base.x,
          y: Number.isFinite(next.y) ? next.y : base.y,
          w: Number.isFinite(next.w) ? next.w : base.w,
          h: Number.isFinite(next.h) ? next.h : base.h,
        },
      ];
    })
  );

  const stylesFromCfg = Array.isArray(cfg.highlightStyles) ? cfg.highlightStyles : [];
  const highlightStyles = highlights.map((_, i) => normalizeHighlightStylesRow(stylesFromCfg[i]));

  const appearanceMode = cfg.appearanceMode === "light" ? "light" : "dark";

  /* ── As cores da VITRINE ───────────────────────────────────────────────────
     Nasceram aqui porque não são as do painel. Eram uma coisa só —
     `tenant.primaryColor` pintava a ferramenta de trabalho da equipe E a página
     que o cliente da imobiliária vê —, e as duas respondem a perguntas
     diferentes: uma é conforto de quem opera oito horas por dia, a outra é a
     marca de quem vende.

     `herdarCoresDoPainel` começa LIGADO por omissão, e isso é o que preserva
     quem já tinha uma vitrine: a cor continua sendo a mesma do painel até
     alguém decidir o contrário. Só o `false` é um fato, porque só ele foi
     alguém clicando.

     `herdarTemaDoPainel` é a mesma ideia para claro/escuro, e começa DESLIGADO:
     a vitrine sempre teve o próprio `appearanceMode`, e herdar por omissão
     mudaria a página publicada de quem nunca pediu isso. */
  const herdarCores = cfg.herdarCoresDoPainel !== false;
  const herdarTema = cfg.herdarTemaDoPainel === true;
  const corHex = (v, padrao) => (typeof v === "string" && /^#[0-9a-f]{3,8}$/i.test(v) ? v : padrao);

  // Widgets: use saved array or DEFAULT_WIDGETS
  const widgetsRaw = Array.isArray(cfg.widgets) ? cfg.widgets : null;
  const widgets = widgetsRaw === null
    ? DEFAULT_WIDGETS.map((w) => ({ ...w }))
    /* ── O "Divisor" foi APOSENTADO ─────────────────────────────────────────
       Era um traço com "✦ Seção ✦" no meio, e as duas linhas dele eram
       gradientes de branco fixo — só funcionavam sobre vitrine escura. Saiu da
       biblioteca e do despachante.

       Aqui ele sai também do que JÁ ESTÁ GRAVADO, e isso é apagar conteúdo do
       cliente, coisa que esta migração não faz em nenhum outro caso. A exceção
       se justifica porque o divisor não CARREGA conteúdo: o texto dele é o
       enfeite padrão, e nenhum dado do cliente vive ali. A alternativa era
       deixá-lo cair no renderizador de reserva (o de texto), e aí a vitrine
       publicada passaria a exibir "✦ Seção ✦" como um parágrafo solto — pior
       que o vão que a remoção deixa.

       As posições das outras peças não mudam: elas são absolutas. */
    : widgetsRaw.filter((w) => w?.type !== "divider").map(normalizeWidget);

  const hiddenBlocksRaw = Array.isArray(cfg.hiddenBlocks) ? cfg.hiddenBlocks : [];
  const hiddenBlocks = hiddenBlocksRaw.filter((key) => BLOCK_KEYS.includes(key));
  const lockedBlocksRaw = Array.isArray(cfg.lockedBlocks) ? cfg.lockedBlocks : [];
  const lockedBlocks = lockedBlocksRaw.filter((key) => BLOCK_KEYS.includes(key));
  const topHeader =
    cfg.topHeader && typeof cfg.topHeader === "object"
      ? {
          title:
            typeof cfg.topHeader.title === "string" && cfg.topHeader.title
              ? cfg.topHeader.title
              : "Atendimento premium e oportunidades atualizadas",
          subtitle:
            typeof cfg.topHeader.subtitle === "string" && cfg.topHeader.subtitle
              ? cfg.topHeader.subtitle
              : "Converse com nossa equipe e encontre o imóvel ideal mais rápido.",
        }
      : {
          title: "Atendimento premium e oportunidades atualizadas",
          subtitle: "Converse com nossa equipe e encontre o imóvel ideal mais rápido.",
        };

  /* ── O DOCUMENTO DO PUCK, QUANDO EXISTE ────────────────────────────────────
     A migração para o Puck é ligada POR IMOBILIÁRIA, e é este campo que a liga:
     havendo um documento aqui, a vitrine pública desenha por ele; não havendo,
     desenha pela engine de coordenadas, exatamente como sempre desenhou.

     Ele fica AO LADO do formato antigo, e não no lugar dele. É o que torna a
     troca reversível: `layout`, `mobileLayout` e `widgets` continuam gravados e
     intocados, então apagar esta chave devolve a página anterior byte por byte.
     Um cliente que não gostar do editor novo volta atrás sem perder nada — e
     sem isso a migração seria uma porta de mão única no meio de um beta.

     A conferência é de FORMA, não de conteúdo: `content` array e `root` objeto,
     que é o contrato do Puck. Validar peça por peça aqui significaria uma
     segunda cópia da lista de componentes, e ela divergiria da primeira —
     é o mesmo motivo pelo qual `vitrineIA.js` peneira num lugar só. */
  const puckRaw = cfg.puck;
  const puck =
    puckRaw && typeof puckRaw === "object" && Array.isArray(puckRaw.content)
      ? { content: puckRaw.content, root: puckRaw.root && typeof puckRaw.root === "object" ? puckRaw.root : {} }
      : null;

  return {
    /* Versão do formato. Serve para distinguir, sem adivinhação, um config
       gravado antes do layout por modo dos widgets (ausente/1) de um já
       migrado (2) — a migração em si é idempotente, mas o número deixa
       telemetria e depuração honestas sobre o que veio do banco. */
    version: 2,
    puck,
    highlights,
    footerTitle: typeof cfg.footerTitle === "string" && cfg.footerTitle ? cfg.footerTitle : "Atendimento especializado",
    layout: mergedLayout,
    mobileLayout,
    appearanceMode,
    herdarCoresDoPainel: herdarCores,
    herdarTemaDoPainel: herdarTema,
    /* Guardadas mesmo quando a herança está ligada: desligar a herança
       devolve a escolha anterior em vez de um branco. */
    corPrimaria: corHex(cfg.corPrimaria, ""),
    corSecundaria: corHex(cfg.corSecundaria, ""),
    blockStyles: normalizeBlockStyles(cfg.blockStyles),
    highlightStyles,
    widgets,
    topHeader,
    hiddenBlocks,
    /* Seções zebradas (ver `campoZebrado`). Só `false` desliga; ausência e
       qualquer outra coisa é ligado — o padrão do produto. */
    zebrado: cfg.zebrado !== false,
    /* Como a faixa da zebra se separa das vizinhas. Fora da lista, a chapada. */
    zebraEstilo: ESTILOS_DA_ZEBRA.includes(cfg.zebraEstilo) ? cfg.zebraEstilo : "chapada",
    /* Cabeçalho fixo ao rolar (ver `campoCabecalhoFixo`). Só `false` solta. */
    cabecalhoFixo: cfg.cabecalhoFixo !== false,
    /* Largura livre (a página usa a tela inteira). Só `true` liga. */
    larguraLivre: cfg.larguraLivre === true,
    /* Largura global das peças (%), só com a página livre. 100 = como sempre. */
    larguraDasPecas: Number(cfg.larguraDasPecas) || 100,
    /* Espaçamento global das peças, em px (o do inspetor da página). */
    espacamento: {
      interno: Number(cfg.espacamento?.interno) || 0,
      externo: Number(cfg.espacamento?.externo) || 0,
    },
    lockedBlocks,
    globalFont: typeof cfg.globalFont === "string" && cfg.globalFont ? cfg.globalFont : "Inter",
  };
}

export function mergeBlockWrapperStyle(blockStyle) {
  const s = blockStyle || emptyBlockStyle();
  const out = {};
  const hasBgImage = typeof s.backgroundImage === "string" && s.backgroundImage.trim() !== "";
  if (s.backgroundColor && !hasBgImage) {
    out.backgroundColor = comOpacidade(s.backgroundColor, s.backgroundOpacity);
  }
  if (s.color) out.color = s.color;
  return out;
}

/* Aplica a opacidade escolhida sobre uma cor hexadecimal.

   Só age quando há as duas coisas — cor e opacidade escolhidas. Sem opacidade,
   devolve a cor como está; sem cor, não há o que pintar. E `#rgb` de três
   dígitos é expandido antes, senão a conta leria os pares errados. */
function comOpacidade(cor, opacidade) {
  if (opacidade === null || opacidade === undefined || opacidade >= 1) return cor;
  const hex = String(cor).trim();
  const curto = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(hex);
  const longo = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(
    curto ? `#${curto[1]}${curto[1]}${curto[2]}${curto[2]}${curto[3]}${curto[3]}` : hex,
  );
  // Não é hexadecimal (pode ser `rgba(...)` de um config antigo): devolve como veio.
  if (!longo) return cor;
  const [r, g, b] = [longo[1], longo[2], longo[3]].map((p) => parseInt(p, 16));
  return `rgba(${r}, ${g}, ${b}, ${Math.min(1, Math.max(0, opacidade))})`;
}

function escapeUrlForCss(url) {
  return String(url).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

/**
 * Estilo da secção exterior com imagem de fundo (variáveis CSS para ::before/::after).
 * Quando não há URL, delega em mergeBlockWrapperStyle.
 */
export function sectionSurfaceStyle(blockStyle) {
  const s = blockStyle || emptyBlockStyle();
  const url = typeof s.backgroundImage === "string" && s.backgroundImage.trim();
  if (!url) {
    return mergeBlockWrapperStyle(s);
  }
  const overlay = clamp01(typeof s.backgroundOverlay === "number" ? s.backgroundOverlay : 0);
  const brightness = clampBrightness(typeof s.backgroundBrightness === "number" ? s.backgroundBrightness : 1);
  const out = {};
  if (s.color) out.color = s.color;
  out["--showcase-bg-url"] = `url("${escapeUrlForCss(url)}")`;
  out["--showcase-bg-overlay"] = String(overlay);
  out["--showcase-bg-brightness"] = String(brightness);
  return out;
}

export function blockHasBackgroundImage(blockStyle) {
  return typeof blockStyle?.backgroundImage === "string" && blockStyle.backgroundImage.trim() !== "";
}
