import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";

import { configVitrine } from "../src/puck/configVitrine.jsx";
import { ComBanner } from "../src/puck/ComBanner.jsx";
import { VitrineProvider, imovelPassaNoFiltro, precoCurto, rotuloDoFiltro } from "../src/components/showcase/contexto.jsx";
import { DESTINOS_DO_MENU } from "../src/components/showcase/menuDoCabecalho.js";
import { ShowcaseWidget } from "../src/components/showcase/ShowcaseWidget.jsx";
import { degrausDePreco } from "../src/components/showcase/widgets/PropertySearchWidget.jsx";
import { FONTES_REAIS } from "../src/components/builder/data/fontesReais.js";
import { WIDGET_LIBRARY } from "../src/components/builder/data/biblioteca.jsx";

/* ── O que esta suíte guarda ─────────────────────────────────────────────────

   As afordâncias que o editor clássico tinha e que precisaram ser reconstruídas
   no Puck: ocultar, travar, a trava de exclusão da grade de imóveis e a escolha
   entre dado real e texto à mão.

   O modo de falhar aqui é sempre o mesmo e é sempre silencioso: alguém
   acrescenta uma peça nova à config e esquece de envolvê-la, e aquela peça
   nasce sem os controles — sem erro, sem aviso, e ninguém percebe até um
   cliente perguntar por que só um bloco não trava.
   ────────────────────────────────────────────────────────────────────────── */

const PECAS = Object.entries(configVitrine.components);

/** Desenha um pedaço da vitrine com o contexto que os widgets exigem. */
function desenharNaVitrine(no) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <VitrineProvider modo="public" aoEditar={() => {}} tenantSlug="imobiliaria-teste">
        {no}
      </VitrineProvider>
    </MemoryRouter>,
  );
}

test("toda peça oferece ocultar e travar", () => {
  const faltando = PECAS
    .filter(([, c]) => !c.fields?.oculto || !c.fields?.travado)
    .map(([nome]) => nome);
  assert.deepEqual(faltando, [], "peça sem os controles que o editor antigo tinha");
});

test("travar uma peça tira arrastar, duplicar e excluir", () => {
  const [, cabecalho] = PECAS.find(([n]) => n === "BlocoCabecalho");
  const solta = cabecalho.resolvePermissions({ props: { travado: false } });
  const presa = cabecalho.resolvePermissions({ props: { travado: true } });

  assert.equal(solta.drag, true);
  assert.equal(presa.drag, false);
  assert.equal(presa.duplicate, false);
  assert.equal(presa.delete, false);
});

test("a grade de imóveis NÃO pode ser apagada, travada ou não", () => {
  /* Regra que já existia e se perdeu na migração: `services/vitrineIA.js`
     recusa qualquer plano que remova ou oculte `b:properties`. É a única peça
     sem a qual a vitrine deixa de ser uma vitrine, e apagá-la publica uma
     imobiliária sem imóvel nenhum — em silêncio. */
  const [, imoveis] = PECAS.find(([n]) => n === "BlocoImoveis");
  assert.equal(imoveis.resolvePermissions({ props: {} }).delete, false);
  assert.equal(imoveis.resolvePermissions({ props: { travado: true } }).delete, false);

  // E as outras continuam apagáveis — a exceção precisa ser exceção.
  const [, rodape] = PECAS.find(([n]) => n === "BlocoRodape");
  assert.equal(rodape.resolvePermissions({ props: {} }).delete, true);
});

test("os cinco blocos da página são únicos: não duplicam, e a grade repetida pode sair", () => {
  const unicos = PECAS.filter(([, c]) => c.unico).map(([nome]) => nome).sort();
  assert.deepEqual(unicos, ["BlocoCabecalho", "BlocoDestaques", "BlocoImoveis", "BlocoRodape", "BlocoTitulo"]);
  for (const nome of unicos) {
    assert.equal(configVitrine.components[nome].resolvePermissions({ type: nome, props: {} }).duplicate, false, nome);
  }
  assert.equal(configVitrine.components.Widget_text.resolvePermissions({ props: {} }).duplicate, true);

  /* Página de antes da regra: com duas grades, uma pode ser excluída. */
  const grade = (id) => ({ type: "BlocoImoveis", props: { id } });
  const pode = (content) => configVitrine.components.BlocoImoveis.resolvePermissions(grade("a"), { appState: { data: { content } } }).delete;
  assert.equal(pode([grade("a")]), false);
  assert.equal(pode([grade("a"), grade("b")]), true);
});

test("'Aparece em': a página publicada leva a classe, e só o editor mostra a tarja", () => {
  const { render: Texto, defaultProps } = configVitrine.components.Widget_text;
  const desenhar = (aparelho, isEditing) => desenharNaVitrine(<Texto {...defaultProps} id="x" aparelho={aparelho} puck={{ isEditing }} />);
  assert.match(desenhar("celular", false), /puck-envolucro--so-celular/);
  assert.doesNotMatch(desenhar("celular", false), /puck-oculta/);
  assert.match(desenhar("computador", true), /Só aparece no computador/);
  assert.doesNotMatch(desenhar(undefined, true), /--so-|puck-oculta/);
});

test("os sete widgets que leem o cadastro deixam escolher a fonte", () => {
  for (const tipo of Object.keys(FONTES_REAIS)) {
    const peca = configVitrine.components[`Widget_${tipo}`];
    assert.ok(peca, `faltou o componente do widget ${tipo}`);
    assert.ok(peca.fields.usarDadosReais, `${tipo} não deixa escolher entre dado real e texto à mão`);
    /* Ligado por omissão: ausência conta como ligado em
       `normalizeShowcaseConfig`, e a estreia da peça precisa concordar. */
    assert.equal(peca.defaultProps.usarDadosReais, true);
  }
});

test("widget sem fonte real não ganha um controle que não faz nada", () => {
  const semFonte = WIDGET_LIBRARY.map((m) => m.type).filter((t) => !FONTES_REAIS[t]);
  assert.ok(semFonte.length, "o cenário precisa existir para o teste valer");
  for (const tipo of semFonte) {
    assert.equal(
      configVitrine.components[`Widget_${tipo}`].fields.usarDadosReais,
      undefined,
      `${tipo} não lê cadastro nenhum e mesmo assim oferece a escolha`,
    );
  }
});

test("a biblioteca inteira virou peça do Puck", () => {
  const faltando = WIDGET_LIBRARY
    .map((m) => m.type)
    .filter((t) => !configVitrine.components[`Widget_${t}`]);
  assert.deepEqual(faltando, [], "widget do catálogo sem componente correspondente");
});

test("toda peça aceita banner — inclusive a seção em colunas", () => {
  /* O campo já esteve restrito aos blocos fixos, com o argumento de que
     `mergeBlockWrapperStyle` é função de bloco. O argumento era sobre a função
     errada: quem desenha o banner é o invólucro do `ComBanner`, e ele serve a
     qualquer peça. Uma peça nova que nasça sem o campo é o modo silencioso de
     a restrição voltar. */
  const faltando = PECAS
    .filter(([, c]) => !c.fields?.backgroundImage)
    .map(([nome]) => nome);
  assert.deepEqual(faltando, [], "peça sem campo de banner");
});

test("o banner da seção apaga o fundo das peças de dentro", () => {
  /* A regra que a pessoa espera de qualquer editor: fundo de seção é fundo de
     seção. Sem isto, dois widgets com cor de fundo cobrem a imagem em retalhos
     e a foto aparece só nas frestas — indistinguível de defeito, porque a URL
     foi aceita e o resultado não parece um banner.

     O teste renderiza o MESMO widget nos dois contextos: solto, ele pinta o
     próprio fundo; debaixo de um banner, não. */
  const texto = configVitrine.components.Widget_text;
  const props = {
    backgroundColor: "#ff0000",
    widget: { id: "w1", type: "text", title: "Aviso", content: "Olá" },
    puck: { isEditing: false },
  };

  const solto = desenharNaVitrine(texto.render(props));
  assert.ok(/#ff0000|rgb\(255, ?0, ?0\)/.test(solto), "solto, o widget devia pintar o próprio fundo");

  const sob = desenharNaVitrine(
    <ComBanner estilo={{ backgroundImage: "https://exemplo/foto.jpg" }}>
      {texto.render(props)}
    </ComBanner>,
  );
  assert.ok(!/#ff0000|rgb\(255, ?0, ?0\)/.test(sob), "sob o banner, o fundo do widget devia sumir");
  assert.ok(/showcase-section-has-bg/.test(sob), "o invólucro do banner devia estar lá");
});

/* ── O que a landing mostra no editor, e o editor de verdade precisa ter ── */

const semTela = (nome, props) => {
  const { render: Peca, defaultProps } = configVitrine.components[nome];
  return desenharNaVitrine(<Peca {...defaultProps} id="x" {...props} puck={{ isEditing: false }} />);
};

test("degradê do banner: toda peça oferece, só com imagem, e a página antiga não muda", async () => {
  for (const [nome, peca] of PECAS) {
    assert.ok(peca.fields.degrade, `${nome} não oferece o degradê`);
    const campos = async (props) => Object.keys(await peca.resolveFields({ props }, { fields: peca.fields }));
    assert.ok(!(await campos({})).some((c) => /degrade/i.test(c)), `${nome}: degradê sem imagem não faz nada`);
    assert.ok(!(await campos({ backgroundImage: "https://x/a.jpg" })).includes("corDoDegrade"));
    assert.ok((await campos({ backgroundImage: "https://x/a.jpg", degrade: "esquerda" })).includes("corDoDegrade"));
  }
  const imagem = { backgroundImage: "https://x/a.jpg" };
  assert.doesNotMatch(semTela("BlocoTitulo", imagem), /degrade|--banner-lado/);
  assert.match(semTela("BlocoTitulo", { ...imagem, degrade: "esquerda", backgroundColor: "#a01a5b" }), /puck-banner--degrade puck-banner--de-lado.*--banner-lado:90deg;--banner-cor:#a01a5b/);
});

test("título: ao centro não há classe, e o lado escolhido vai para a página", () => {
  assert.doesNotMatch(semTela("BlocoTitulo", {}), /section--(esquerda|direita)/);
  assert.match(semTela("BlocoTitulo", { alinhamento: "esquerda" }), /showcase-title-section--esquerda/);
});

test("cabeçalho: sem mexer, o menu de sempre; mexido, o que a pessoa escreveu", () => {
  const antes = semTela("BlocoCabecalho", {});
  for (const rotulo of ["Imóveis", "Destaques", "Sobre nós"]) assert.ok(antes.includes(rotulo));
  const depois = semTela("BlocoCabecalho", { menu: [{ rotulo: "Alugar", destino: "alugar" }, { rotulo: "Equipe", destino: "equipe" }] });
  assert.ok(!depois.includes("Sobre nós"));
  assert.match(depois, /contrato=LOCACAO#destaques/);
  assert.match(depois, /#equipe"/);
  assert.ok(!semTela("BlocoCabecalho", { menu: [] }).includes("Imóveis"), "menu esvaziado fica vazio");
});

test("todo destino do menu existe na página", () => {
  const pagina = [
    semTela("BlocoDestaques", { highlights: [] }), semTela("BlocoImoveis", {}), semTela("BlocoRodape", {}),
    ...WIDGET_LIBRARY.map((m) => desenharNaVitrine(<ShowcaseWidget widget={{ id: m.type, type: m.type, title: m.title, content: m.content }} />)),
  ].join("");
  for (const [nome, { ancora }] of Object.entries(DESTINOS_DO_MENU)) {
    assert.ok(pagina.includes(`id="${ancora}"`), `${nome} leva a #${ancora}, que nenhuma peça tem`);
  }
});

test("busca: quartos e preço cortam a grade, e quem não informou o preço não passa por barato", () => {
  const casa = { bedrooms: 3, price: "980000.00", tipoContrato: "VENDA" };
  assert.ok(imovelPassaNoFiltro(casa, { quartos: 3, precoAte: 1e6 }));
  assert.ok(!imovelPassaNoFiltro(casa, { quartos: 4 }));
  assert.ok(!imovelPassaNoFiltro(casa, { precoAte: 750000 }));
  assert.ok(!imovelPassaNoFiltro({ price: "0" }, { precoAte: 1e6 }));
  assert.ok(!imovelPassaNoFiltro({}, { quartos: 1 }));
  assert.ok(imovelPassaNoFiltro({}, { contrato: "VENDA" }), "cadastro antigo, sem contrato, é venda");
  assert.ok(!imovelPassaNoFiltro({}, { contrato: "LOCACAO" }));
  assert.deepEqual(degrausDePreco(320000, 1200000), [400000, 500000, 750000, 1000000]);
  assert.deepEqual(degrausDePreco(null, null), []);
  assert.equal(rotuloDoFiltro({ contrato: "VENDA", quartos: 3, precoAte: 1e6 }), "Venda · 3 quartos ou mais · até R$ 1 milhão");
  assert.deepEqual([1500, 750000, 1.5e6, 2e6].map(precoCurto), ["R$ 1.500", "R$ 750 mil", "R$ 1,5 milhão", "R$ 2 milhões"]);
});
