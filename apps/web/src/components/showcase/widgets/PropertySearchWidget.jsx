import { useState } from "react";
import { ShowcaseTexto, precoCurto, rotuloDeQuartos, usaFonteReal, useDadosDaVitrine, useFiltroDaVitrine, useVitrine } from "../contexto.jsx";
import { DADOS_BUSCA_PADRAO, lerDadosWidget, montarWhatsappUrl, numeroWhatsAppDaVitrine, somenteTexto } from "./widgetData.js";
import { TituloDoWidget } from "../TituloDoWidget.jsx";
import { ListaEditavel } from "./ListaEditavel.jsx";

/* ────────────────────────────────────────────────────────────────────────────
   Busca de imóveis — que agora busca.

   Duas coisas estavam erradas, e a segunda é a grave.

   As OPÇÕES eram fixas no código: "Apartamento, Casa, Terreno, Comercial" e
   "Centro, Jardins, Zona Sul". Uma imobiliária que só trabalha com terreno
   oferecia três tipos que não tem; uma de Curitiba oferecia bairros de São
   Paulo. Agora as listas saem do acervo — os tipos que existem, as cidades e
   bairros onde há imóvel.

   E o BOTÃO não buscava nada. Ele montava uma mensagem de WhatsApp com o que a
   pessoa escolheu e mandava para um corretor fazer a busca à mão. Isso é um
   formulário de contato fantasiado de busca: o visitante escolhe três critérios
   esperando ver imóveis, e recebe um aplicativo de mensagem abrindo.

   Agora ele filtra a grade da própria página, no mesmo instante, sem ida ao
   servidor — a vitrine já carregou o acervo inteiro para desenhá-la. O WhatsApp
   segue disponível como segundo caminho ("não achei o que queria"), que é o
   momento em que falar com alguém é de fato o que ajuda.

   ── ROTULAGEM ──

   "Qualquer" abre cada lista. Sem essa opção, o primeiro item da lista virava
   um filtro que ninguém pediu: quem quisesse só escolher a região saía com um
   tipo de imóvel escolhido por acidente.
   ──────────────────────────────────────────────────────────────────────────── */

const QUALQUER = "";

/* O que o contrato do banco significa para quem lê a vitrine. `VENDA` e
   `LOCACAO` são nomes de enum; ninguém procura casa digitando "LOCACAO". */
const ROTULO_CONTRATO = {
  VENDA: "Comprar",
  LOCACAO: "Alugar",
  PERMUTA: "Permutar",
  BUILT_TO_SUIT: "Built to suit",
};

/* Os degraus de "Preço até". O aluguel e a venda moram na mesma escada; os que
   ficam abaixo do imóvel mais barato ou acima do mais caro não separam nada. */
const DEGRAUS_DE_PRECO = [
  1000, 1500, 2000, 3000, 5000, 10000, 20000,
  200000, 300000, 400000, 500000, 750000, 1e6, 1.5e6, 2e6, 3e6, 5e6, 1e7,
];

export function degrausDePreco(min, max) {
  return DEGRAUS_DE_PRECO.filter((d) => d >= Number(min || Infinity) && d < Number(max || 0));
}

function opcoesValidas(valor, fallback) {
  return Array.isArray(valor) && valor.filter(Boolean).length ? valor.filter(Boolean) : fallback;
}

export function PropertySearchWidget({ widget }) {
  const { modo, aoEditar } = useVitrine();
  const dados = useDadosDaVitrine();
  const { aplicarFiltro } = useFiltroDaVitrine();

  const filtrosReais = dados?.filtros || null;
  /* A fonte real vale se o acervo oferece ao menos uma lista com conteúdo. Uma
     imobiliária com imóveis sem tipo nem cidade preenchidos não tem o que
     oferecer aqui, e cai no manual. */
  const temReal = Boolean(
    filtrosReais && (filtrosReais.tipos?.length || filtrosReais.cidades?.length || filtrosReais.bairros?.length),
  );
  const real = usaFonteReal(widget, temReal);

  /* Com a fonte real ligada as opções vêm do acervo; editá-las aqui não teria
     efeito nenhum na página, então o editor de listas não aparece. */
  const ehEditor = modo === "editor" && Boolean(aoEditar) && !real;

  const manual = lerDadosWidget(widget.content, DADOS_BUSCA_PADRAO);
  const subtitulo = manual.subtitulo || DADOS_BUSCA_PADRAO.subtitulo;

  /* As três listas, vindas da fonte que estiver valendo. As regiões juntam
     bairros e cidades numa lista só, pela mesma razão que no serviço: para quem
     procura, as duas são a mesma pergunta. */
  const negocios = real
    ? (filtrosReais.contratos || []).map((c) => ({ valor: c, rotulo: ROTULO_CONTRATO[c] || c }))
    : opcoesValidas(manual.negocios, DADOS_BUSCA_PADRAO.negocios).map((n) => ({ valor: n, rotulo: n }));

  const tipos = real
    ? (filtrosReais.tipos || []).map((t) => ({ valor: t, rotulo: t }))
    : opcoesValidas(manual.tipos, DADOS_BUSCA_PADRAO.tipos).map((t) => ({ valor: t, rotulo: t }));

  const regioes = real
    ? [
        ...(filtrosReais.bairros || []).map((b) => ({ valor: b.nome, rotulo: `${b.nome} · ${b.cidade}` })),
        ...(filtrosReais.cidades || []).map((c) => ({ valor: c, rotulo: c })),
      ]
    : opcoesValidas(manual.localizacoes, DADOS_BUSCA_PADRAO.localizacoes).map((l) => ({ valor: l, rotulo: l }));

  /* Só com a fonte real: à mão, o formulário vira uma conversa de WhatsApp. */
  const quartosDoAcervo = real
    ? Array.from({ length: Math.min(5, Number(filtrosReais.quartosMax) || 0) }, (_, i) => i + 1)
      .map((n) => ({ valor: String(n), rotulo: rotuloDeQuartos(n) }))
    : [];
  const precos = real
    ? degrausDePreco(filtrosReais.precoMin, filtrosReais.precoMax).map((p) => ({ valor: String(p), rotulo: `Até ${precoCurto(p)}` }))
    : [];

  const [negocio, setNegocio] = useState(QUALQUER);
  const [tipo, setTipo] = useState(QUALQUER);
  const [regiao, setRegiao] = useState(QUALQUER);
  const [quartos, setQuartos] = useState(QUALQUER);
  const [precoAte, setPrecoAte] = useState(QUALQUER);

  function enviar(event) {
    event.preventDefault();
    if (modo === "editor") return;

    if (real) {
      /* Campo vazio sai do objeto: `{ tipo: "" }` seria lido como "filtre por
         tipo nenhum" e não devolveria imóvel algum. Nada escolhido = filtro
         nulo = a grade volta a mostrar tudo. */
      const criterios = {};
      if (negocio) criterios.contrato = negocio;
      if (tipo) criterios.tipo = tipo;
      if (regiao) criterios.regiao = regiao;
      if (quartos) criterios.quartos = Number(quartos);
      if (precoAte) criterios.precoAte = Number(precoAte);
      aplicarFiltro(Object.keys(criterios).length ? criterios : null);
      /* Leva o olho até o resultado. Sem isto, quem busca a partir de um widget
         no fim da página clica e não vê nada acontecer — a grade filtrou lá em
         cima, fora da tela. */
      document.getElementById("destaques")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    const titulo = somenteTexto(widget.title) || "Busca de imóvel";
    const escolhido = [negocio, tipo, regiao].filter(Boolean).join(" · ") || "sem filtros";
    const mensagem = `Olá! Vim pela vitrine e quero ajuda com esta busca: ${escolhido}. (${titulo})`;
    window.open(montarWhatsappUrl(widget.ctaUrl, mensagem, numeroWhatsAppDaVitrine(dados)), "_blank", "noopener,noreferrer");
  }

  const campos = [
    /* `lista` e `editar` só existem no caminho MANUAL: com a fonte real ligada
       as opções vêm do acervo, e uma ficha editável ali prometeria uma mudança
       que a página ignoraria. Sem eles, o editor de fichas não aparece. */
    {
      rotulo: "Objetivo", vazio: "Qualquer", opcoes: negocios, valor: negocio, aoTrocar: setNegocio,
      lista: manual.negocios || DADOS_BUSCA_PADRAO.negocios,
      editar: (lista) => aoEditar(`widget|${widget.id}|dados|negocios`, lista),
    },
    {
      rotulo: "Tipo", vazio: "Qualquer tipo", opcoes: tipos, valor: tipo, aoTrocar: setTipo,
      lista: manual.tipos || DADOS_BUSCA_PADRAO.tipos,
      editar: (lista) => aoEditar(`widget|${widget.id}|dados|tipos`, lista),
    },
    {
      rotulo: "Região", vazio: "Qualquer região", opcoes: regioes, valor: regiao, aoTrocar: setRegiao,
      lista: manual.localizacoes || DADOS_BUSCA_PADRAO.localizacoes,
      editar: (lista) => aoEditar(`widget|${widget.id}|dados|localizacoes`, lista),
    },
    { rotulo: "Quartos", vazio: "Qualquer número", opcoes: quartosDoAcervo, valor: quartos, aoTrocar: setQuartos },
    { rotulo: "Preço", vazio: "Qualquer preço", opcoes: precos, valor: precoAte, aoTrocar: setPrecoAte },
  ];

  return (
    <form className="widget-property-search" onSubmit={enviar}>
      <div className="widget-property-search__head">
        <TituloDoWidget widget={widget} />
        <ShowcaseTexto as="p" campo={`widget|${widget.id}|dados|subtitulo`} html={subtitulo} />
      </div>

      <div className="widget-property-search__fields">
        {campos
          /* Lista vazia não vira campo. O acervo pode não ter contrato
             preenchido em imóvel nenhum, e um seletor com só "Qualquer" dentro
             ocupa um terço da largura para não oferecer escolha nenhuma. */
          .filter((campo) => campo.opcoes.length > 0)
          .map((campo) => (
            <label key={campo.rotulo}>
              <span>{campo.rotulo}</span>
              <select value={campo.valor} onChange={(e) => campo.aoTrocar(e.target.value)}>
                <option value={QUALQUER}>{campo.vazio}</option>
                {campo.opcoes.map((opcao) => (
                  <option key={opcao.valor} value={opcao.valor}>{opcao.rotulo}</option>
                ))}
              </select>
              {/* As fichas ficam sob o SELETOR que elas alimentam, e não numa
                  seção no fim da peça: assim acrescentar uma opção acontece do
                  lado de onde ela vai aparecer. Ver `ListaEditavel` para por
                  que este é o único caso que ainda precisa de um editor
                  separado do item. */}
              {ehEditor && campo.editar ? (
                <ListaEditavel rotulo={campo.rotulo} itens={campo.lista} aoMudar={campo.editar} />
              ) : null}
            </label>
          ))}
      </div>

      <button type="submit" className="widget-property-search__button">
        <ShowcaseTexto as="span" campo={`widget|${widget.id}|ctaLabel`} umaLinha html={widget.ctaLabel || "Encontrar imóveis"} />
      </button>

    </form>
  );
}
