import {
  Eye,
  EyeSlash,
  LockSimple,
  LockSimpleOpen,
  PencilSimple,
  Database,
  Moon,
  Sun,
  Rows,
  Square,
  ArrowsInLineHorizontal,
  ArrowsOutLineHorizontal,
  PushPin,
  ArrowLineDown,
  Rectangle,
  Gradient,
  LineSegment,
  WaveSine,
  Devices,
  Desktop,
  DeviceMobile,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Prohibit,
  TextAlignLeft,
  TextAlignCenter,
  TextAlignRight,
  RectangleDashed,
} from "@phosphor-icons/react";

/* ────────────────────────────────────────────────────────────────────────────
   AS ESCOLHAS DE DUAS VIAS, COM CARA DE COISA.

   Três campos do inspetor são a mesma pergunta em formas diferentes: mostrar ou
   esconder, travar ou soltar, dado do sistema ou texto à mão. Como `radio` do
   Puck eles saíam crus — um rótulo e duas palavras soltas, sem nada que diga o
   que cada lado FAZ.

   Aqui viram o alternador segmentado que o editor clássico usa na barra
   superior (`.editor-segmented`), com ícone em cada lado. A classe é a mesma de
   propósito: o desenho, o estado ativo e as duas paletas vêm de graça, e o
   inspetor novo se parece com o resto do produto sem uma segunda folha de
   estilo para manter.

   ── O ÍCONE NÃO É ENFEITE ──

   Olho aberto e olho cortado, cadeado aberto e fechado: é o vocabulário que o
   editor clássico já usava nas Camadas, e que qualquer pessoa que mexeu num
   editor de imagem reconhece antes de ler. A palavra fica junto porque ícone
   sozinho é adivinhação — quem nunca viu o par não sabe qual é qual.

   ── E A LINHA DE APOIO ──

   Cada campo diz o que o estado ESCOLHIDO significa, não o que o botão faria.
   "Escondida da página" informa; "clique para esconder" só repete o botão.
   ──────────────────────────────────────────────────────────────────────────── */

function Alternador({ rotulo, valor, onChange, readOnly, opcoes, apoio, padrao }) {
  /* Ausência conta como o PADRÃO. Peça vinda da tradução não traz `oculto` nem
     `travado` — `defaultProps` só vale para peça inserida pela gaveta —, e sem
     isto os dois lados ficavam apagados. Alternador com nenhum lado aceso lê
     como controle quebrado, e a pessoa clica só para descobrir onde estava. */
  const atual = valor === undefined || valor === null ? padrao : valor;
  return (
    <div className="editor-field puck-alternador">
      {/* O título do campo. O Puck não o desenha para campo `custom`, e três
          alternadores empilhados sem nome viravam uma adivinhação: "Ligadas"
          de quê? */}
      {rotulo ? <span className="puck-alternador__rotulo">{rotulo}</span> : null}
      {/* Mais de três opções não cabem lado a lado na coluna do inspetor com
          ícone e palavra na mesma linha: `is-varios` empilha os dois. */}
      <div className={`editor-segmented is-compact${opcoes.length > 2 ? " is-varios" : ""}`} role="group" aria-label={rotulo}>
        {opcoes.map((o) => {
          const ativo = atual === o.valor;
          return (
            <button
              key={String(o.valor)}
              type="button"
              className={ativo ? "is-active" : ""}
              aria-pressed={ativo}
              disabled={readOnly}
              onClick={() => onChange(o.valor)}
            >
              <o.Icone size={15} weight={ativo ? "fill" : "regular"} />
              {o.rotulo}
            </button>
          );
        })}
      </div>
      {apoio ? <p className="puck-alternador__apoio">{apoio(atual)}</p> : null}
    </div>
  );
}

function campo(rotulo, opcoes, apoio, padrao) {
  return {
    type: "custom",
    label: rotulo,
    render: ({ value, onChange, readOnly }) => (
      <Alternador rotulo={rotulo} valor={value} onChange={onChange} readOnly={readOnly} opcoes={opcoes} apoio={apoio} padrao={padrao} />
    ),
  };
}

/** Mostrar ou esconder a peça. `true` quer dizer OCULTA — o campo se chama `oculto`. */
export const campoOculto = campo(
  "Visibilidade",
  [
    { valor: false, rotulo: "Mostrar", Icone: Eye },
    { valor: true, rotulo: "Esconder", Icone: EyeSlash },
  ],
  (v) => (v
    ? "Escondida da página. Continua aqui, na Estrutura, para você trazer de volta."
    : "Aparece na vitrine publicada."),
  false,
);

/** De que lado o banner nasce na cor cheia, até a foto aparecer (ver `ComBanner`). */
export const campoDegrade = campo(
  "Degradê sobre a foto",
  [
    { valor: "", rotulo: "Sem", Icone: Prohibit },
    { valor: "esquerda", rotulo: "Esquerda", Icone: ArrowLeft },
    { valor: "direita", rotulo: "Direita", Icone: ArrowRight },
    { valor: "cima", rotulo: "Cima", Icone: ArrowUp },
    { valor: "baixo", rotulo: "Baixo", Icone: ArrowDown },
  ],
  (v) => (v
    ? "A cor começa cheia desse lado e some até a foto aparecer. O texto fica legível em cima dela."
    : "A foto aparece inteira, sem cor por cima."),
  "",
);

/** Para que lado o texto do bloco de título encosta. */
export const campoAlinhamento = campo(
  "Alinhamento do texto",
  [
    { valor: "esquerda", rotulo: "Esquerda", Icone: TextAlignLeft },
    { valor: "centro", rotulo: "Centro", Icone: TextAlignCenter },
    { valor: "direita", rotulo: "Direita", Icone: TextAlignRight },
  ],
  null,
  "centro",
);

/** O botão de contato do cabeçalho: só o contorno, ou cheio na cor principal. */
export const campoBotaoDoCabecalho = campo(
  "Botão do cabeçalho",
  [
    { valor: "contorno", rotulo: "Contorno", Icone: RectangleDashed },
    { valor: "cheio", rotulo: "Cheio", Icone: Rectangle },
  ],
  (v) => (v === "cheio"
    ? "Na cor principal, desde o topo da página."
    : "Só o contorno no topo. Fica cheio quando a página rola."),
  "contorno",
);

/** Em que telas a peça aparece. Ausente ou vazio = em todas. */
export const campoAparelho = campo(
  "Aparece em",
  [
    { valor: "", rotulo: "Todas", Icone: Devices },
    { valor: "computador", rotulo: "Computador", Icone: Desktop },
    { valor: "celular", rotulo: "Celular", Icone: DeviceMobile },
  ],
  (v) => (v === "computador"
    ? "Some para quem abre a página no celular."
    : v === "celular"
      ? "Some para quem abre a página no computador ou no tablet."
      : "Aparece em qualquer tela."),
  "",
);

/** Travar a peça contra arrastar, duplicar e excluir. */
export const campoTravado = campo(
  "Posição",
  [
    { valor: false, rotulo: "Livre", Icone: LockSimpleOpen },
    { valor: true, rotulo: "Travada", Icone: LockSimple },
  ],
  (v) => (v
    ? "Travada: não sai do lugar, não duplica e não apaga sem destravar antes."
    : "Pode ser arrastada, duplicada e excluída."),
  false,
);

/** Dado do cadastro ou texto escrito à mão. */
export function campoFonteDoConteudo(fonte) {
  return campo(
    "Conteúdo",
    [
      { valor: true, rotulo: fonte.rotulo, Icone: Database },
      { valor: false, rotulo: "À mão", Icone: PencilSimple },
    ],
    (v) => (v
      ? `Vem de ${fonte.onde} e se atualiza sozinho.`
      : "Você está escrevendo à mão. Volte para o dado do sistema quando quiser."),
    true,
  );
}

/* O tema da vitrine — escuro ou claro. Não é da peça, é da PÁGINA, mas é a
   mesma pergunta de duas vias e merece a mesma cara. */
export const campoTema = campo(
  "Tema da vitrine",
  [
    { valor: "dark", rotulo: "Escuro", Icone: Moon },
    { valor: "light", rotulo: "Claro", Icone: Sun },
  ],
  (v) => (v === "light"
    ? "Fundo claro, tinta escura."
    : "Fundo escuro, tinta clara — é o padrão da vitrine."),
  "dark",
);

/* As seções zebradas: fundo alternado entre uma seção e a seguinte, para a
   página não virar um bloco só. "Seção" aqui é cada divisão da página —
   cabeçalho, título, uma seção em colunas, um widget solto —, e não só o
   agrupamento em colunas. Ligado por padrão; a cor é a do tema (ver
   `.is-zebrada` em styles.css), então claro e escuro ganham a alternância
   certa sem uma segunda opção. */
export const campoZebrado = campo(
  "Seções zebradas",
  [
    { valor: "sim", rotulo: "Ligadas", Icone: Rows },
    { valor: "nao", rotulo: "Desligadas", Icone: Square },
  ],
  (v) => (v === "nao"
    ? "Todas as seções no mesmo fundo."
    : "Uma seção sim, outra não, com fundo levemente diferente — vale também na página do imóvel."),
  "sim",
);

/* COMO a faixa da zebra se separa das vizinhas — só aparece com as seções
   zebradas ligadas (ver o `resolveFields` da raiz). Os quatro vêm da landing
   da Omnimob, que usa cada um entre as próprias seções: a faixa chapada (o
   que a vitrine sempre teve), a que se dissolve nas bordas, o fio fino com
   brilho e a borda em ondas. A regra de cada um mora em `.zebra--<estilo>`,
   em styles.css; "chapada" não tem classe, é a regra de sempre. */
export const campoEstiloDaZebra = campo(
  "Divisória das seções",
  [
    { valor: "chapada", rotulo: "Chapada", Icone: Rectangle },
    { valor: "suave", rotulo: "Suave", Icone: Gradient },
    { valor: "linhas", rotulo: "Linhas", Icone: LineSegment },
    { valor: "ondas", rotulo: "Ondas", Icone: WaveSine },
  ],
  (v) => ({
    suave: "A faixa se dissolve em cima e embaixo, sem borda marcada.",
    linhas: "Sem faixa de cor: um fio fino com brilho no meio marca o início e o fim da seção.",
    ondas: "A faixa ganha bordas em onda, como o divisor da página da Omnimob.",
  }[v] || "Faixa de cor sólida, de borda reta — o padrão."),
  "chapada",
);

/* O cabeçalho que acompanha a rolagem: grudado no topo enquanto a pessoa desce
   pela página, com o menu e o botão de contato sempre à mão. É o que a vitrine
   sempre quis ser — o motor antigo já o fixava —, por isso ligado por padrão;
   desligado, ele sobe junto com o resto e devolve a tela inteira ao conteúdo.
   A regra mora em `.is-cabecalho-fixo`, em styles.css. */
export const campoCabecalhoFixo = campo(
  "Cabeçalho ao rolar",
  [
    { valor: "sim", rotulo: "Fixo", Icone: PushPin },
    { valor: "nao", rotulo: "Rola junto", Icone: ArrowLineDown },
  ],
  (v) => (v === "nao"
    ? "O cabeçalho sobe junto com a página."
    : "O cabeçalho fica grudado no topo enquanto a pessoa rola a página."),
  "sim",
);

/* A largura da página: travada em 1400px (o padrão de sempre — a folha que o
   editor e a vitrine compartilham) ou livre, ocupando a tela inteira. Livre,
   cada peça ganha um controle "Largura" no inspetor para usar as laterais que
   num monitor largo ficavam vazias. */
export const campoLarguraDaPagina = campo(
  "Largura da página",
  [
    { valor: "travada", rotulo: "Travada", Icone: ArrowsInLineHorizontal },
    { valor: "livre", rotulo: "Livre", Icone: ArrowsOutLineHorizontal },
  ],
  (v) => (v === "livre"
    ? "A página usa a tela inteira, e cada peça ganha um controle de largura."
    : "Conteúdo centrado em até 1400px — o padrão."),
  "travada",
);

/* O mesmo par, por PEÇA: uma peça livre sangra até as bordas do monitor mesmo
   com a página travada em 1400px — é como se faz um banner de ponta a ponta
   no meio de uma página centrada. */
export const campoLarguraDaPeca = campo(
  "Largura da peça",
  [
    { valor: "travada", rotulo: "Travada", Icone: ArrowsInLineHorizontal },
    { valor: "livre", rotulo: "Livre", Icone: ArrowsOutLineHorizontal },
  ],
  (v) => (v === "livre"
    ? "A peça usa a tela inteira, de borda a borda, e ganha o controle de largura."
    : "A peça acompanha a largura da página."),
  "travada",
);
