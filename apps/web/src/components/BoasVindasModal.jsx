import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { getTrialStatusCompartilhado, esquecerTrialStatus } from "../utils/trialStatus";
import { PLANOS } from "../utils/planos";
import { IconeCheck, IconeEstrela } from "./Icones.jsx";
import { PerfilInicialPasso, PERFIL_INICIAL_CSS } from "./PerfilInicialPasso.jsx";
import { CatalogosPasso, CATALOGOS_CSS } from "./CatalogosPasso.jsx";
import { ModeloDaVitrinePasso, MODELO_CSS } from "./ModeloDaVitrinePasso.jsx";
import { DominioVitrine } from "./DominioVitrine.jsx";
import { lerDoTenant, gravarNoTenant, CHAVES } from "../utils/chaveDoTenant";

/* ────────────────────────────────────────────────────────────────────────────
   Boas-vindas de quem acabou de assinar, no primeiro acesso ao painel.

   POR QUE AQUI E NÃO SÓ NA PÁGINA DO LINK: aquela tela aparece antes do login,
   e boa parte das pessoas fecha a aba, entra por outro caminho ou cai direto na
   troca de senha obrigatória — e nunca vê. Este modal fecha essa lacuna: quem
   assinou é recebido dentro do produto, no momento em que vai usá-lo.

   ── APARECE UMA VEZ SÓ, E QUEM GARANTE ISSO É O BANCO ──

   `Tenant.boasVindasVistas` guarda quais recepções esta conta já teve
   ("teste", "assinante"). Era uma marca de `localStorage`, e a pergunta que ela
   respondia estava errada: "este NAVEGADOR já viu?" em vez de "esta CONTA já
   foi recebida?". O sintoma aparecia em toda guia anônima e em toda máquina
   nova — o assistente inteiro voltava do zero, pedindo de novo a ficha da
   imobiliária, o endereço da vitrine e a importação da base para quem já tinha
   respondido tudo, e não havia como convencê-lo do contrário.

   Continua havendo uma marca local, e ela é só um ATALHO: decide se o véu de
   espera aparece no primeiro quadro, nunca se o modal aparece. Ver `esperando`.
   ──────────────────────────────────────────────────────────────────────────── */

// Duração da saída. Precisa bater com a das animações no CSS.
const SAIDA_MS = 260;

/* Chuva de festa de quem acabou de assinar. Assinar é o momento mais alto da
   relação com o produto e merece ser comemorado — o teste ganha o dourado
   sóbrio, este ganha confete.

   A lista é fixa, não sorteada: um sorteio mudaria o enquadramento a cada
   render (o modal re-renderiza ao fechar) e faria os emojis saltarem de lugar
   no meio do voo. Escrito à mão, também dá para espalhar as saídas pela
   largura em vez de torcer para o acaso não amontoar tudo num canto.

   x     de onde sai, em % da largura da tela
   dx    deriva lateral do arremesso, em px
   alto  altura do pulo, em % da altura da tela
   giro  rotação no percurso
   ms    atraso — duas levadas, para a festa não acabar num piscar
   tam   lado do desenho, em px */
/* Formas desenhadas, não emoji. O confete de emoji dependia da fonte do
   sistema — no Windows saía um 🎉 laranja-berrante que não tem nada a ver com o
   roxo e o dourado da marca, e no Linux vinha um retângulo vazio. Cinco formas
   simples em SVG resolvem, e ainda dá para pintá-las na cor certa. */
function Confete({ forma, cor, tam }) {
  const comum = { width: tam, height: tam, viewBox: "0 0 24 24", fill: cor, "aria-hidden": "true" };
  if (forma === "circulo") return <svg {...comum}><circle cx="12" cy="12" r="7.5" /></svg>;
  if (forma === "fita") return <svg {...comum}><rect x="4" y="8.5" width="16" height="7" rx="2.4" /></svg>;
  if (forma === "estrela") {
    return <svg {...comum}><path d="M12 2.6l2.9 5.9 6.5.95-4.7 4.58 1.11 6.47L12 17.44l-5.81 3.06 1.11-6.47L2.6 9.45l6.5-.95z" /></svg>;
  }
  // faísca
  return <svg {...comum}><path d="M12 1.5l2.6 7.9 7.9 2.6-7.9 2.6L12 22.5l-2.6-7.9L1.5 12l7.9-2.6z" /></svg>;
}

const CONFETES = [
  { forma: "fita", cor: "#a78bfa", x: 6,  dx: 90,   alto: 76, giro: 260,  ms: 0,    tam: 30 },
  { forma: "fita", cor: "#d4af37", x: 17, dx: 40,   alto: 88, giro: -200, ms: 90,   tam: 26 },
  { forma: "faisca", cor: "#e5c158", x: 27, dx: -30,  alto: 70, giro: 160,  ms: 220,  tam: 22 },
  { forma: "estrela", cor: "#d4af37", x: 38, dx: 25,   alto: 94, giro: -300, ms: 40,   tam: 32 },
  { forma: "circulo", cor: "#8b5cf6", x: 49, dx: -55,  alto: 82, giro: 120,  ms: 300,  tam: 27 },
  { forma: "fita", cor: "#a78bfa", x: 60, dx: -80,  alto: 90, giro: -240, ms: 150,  tam: 29 },
  { forma: "faisca", cor: "#a78bfa", x: 71, dx: 35,   alto: 66, giro: 340,  ms: 260,  tam: 23 },
  { forma: "fita", cor: "#d4af37", x: 82, dx: -45,  alto: 84, giro: 210,  ms: 60,   tam: 28 },
  { forma: "estrela", cor: "#e5c158", x: 92, dx: -95,  alto: 72, giro: -170, ms: 190,  tam: 26 },
  { forma: "faisca", cor: "#e5c158", x: 12, dx: 60,   alto: 62, giro: -280, ms: 340,  tam: 20 },
  // Segunda levada, meio segundo depois.
  { forma: "circulo", cor: "#8b5cf6", x: 22, dx: 70,   alto: 80, giro: 190,  ms: 620,  tam: 25 },
  { forma: "fita", cor: "#a78bfa", x: 34, dx: -40,  alto: 92, giro: -230, ms: 780,  tam: 28 },
  { forma: "faisca", cor: "#a78bfa", x: 45, dx: 50,   alto: 68, giro: 310,  ms: 700,  tam: 21 },
  { forma: "estrela", cor: "#d4af37", x: 56, dx: -65,  alto: 86, giro: -150, ms: 860,  tam: 30 },
  { forma: "fita", cor: "#d4af37", x: 67, dx: 30,   alto: 74, giro: 250,  ms: 660,  tam: 24 },
  { forma: "faisca", cor: "#e5c158", x: 78, dx: -25,  alto: 90, giro: -320, ms: 820,  tam: 22 },
  { forma: "fita", cor: "#a78bfa", x: 88, dx: 75,   alto: 78, giro: 180,  ms: 740,  tam: 27 },
  { forma: "circulo", cor: "#8b5cf6", x: 3,  dx: 110,  alto: 64, giro: -210, ms: 900,  tam: 23 },
];

/* `aoResolver` avisa quem está na fila que este modal já terminou o que tinha
   para fazer — mostrou e foi fechado, ou nem chegou a aparecer. Sem esse aviso,
   o tour de primeiro acesso subiria por cima deste no acesso de quem acabou de
   assinar (ou de abrir o teste), com dois modais disputando a mesma tela. */
/* O que a pessoa marcou lá na landing, de volta em palavras.

   Leads ficam de fora da importação de propósito, e não por esquecimento: lead
   é registro de interesse com data e origem, e trazer os do sistema antigo
   encheria o funil de contatos frios como se tivessem chegado hoje. A lista
   avisa quando é o caso, em vez de calar. */
/* Rótulo de um item só, sem "e" dentro: eles entram numa enumeração, e
   "imóveis e fotos" + "clientes" saía como "imóveis e fotos e clientes". Que as
   fotos vêm junto é dito na lista logo abaixo, onde cabe. */
const ROTULO_ITEM = {
  imoveis: "imóveis",
  clientes: "clientes",
  usuarios: "usuários",
  leads: "leads",
};
const IMPORTAVEIS = ["imoveis", "clientes", "usuarios"];

/* ── O cabeçalho de um passo, com a saída para trás ──────────────────────────

   A recepção tem até cinco passos e nenhum tinha volta: quem passasse da ficha
   sem querer — o "Preencher depois" fica a um dedo do "Continuar" — não tinha
   como reabri-la sem terminar o modal e procurar a mesma coisa em Configurações.

   O botão mora no cabeçalho, e não ao lado do "Continuar" de cada passo: os
   passos são componentes diferentes (`PerfilInicialPasso`, `CatalogosPasso`,
   `DominioVitrine`), cada um com o próprio rodapé, e enfiar um "Voltar" em três
   rodapés daria três desenhos. Aqui é UM lugar, e o passo novo herda.

   Voltar não desfaz o que já foi gravado — cada passo grava ao concluir, e a
   ficha reabre com o que a pessoa acabou de salvar. É o comportamento certo:
   "voltar" aqui quer dizer "quero rever aquilo", não "desfaça".

   Sem `aoVoltar` o botão não aparece, e o primeiro passo continua sem saída
   para trás — de onde não se veio, não se volta. */
function CabecalhoDoPasso({ numero, total, aoVoltar }) {
  return (
    <div className="bv-passo-topo">
      {aoVoltar ? (
        <button type="button" className="bv-voltar" onClick={aoVoltar}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          Voltar
        </button>
      ) : null}
      <span className="bv-eyebrow bv-eyebrow--teste">● PASSO {numero} DE {total}</span>
    </div>
  );
}

function listar(itens) {
  if (itens.length === 1) return itens[0];
  return `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

export function BoasVindasModal({ tenantSlug, tenantId, aoResolver, aoAtualizarTenant, showcaseConfig }) {
  const navigate = useNavigate();
  const [dados, setDados] = useState(null);
  const [modo, setModo] = useState(null); // "assinante" | "teste"
  const [aberto, setAberto] = useState(false);
  const [saindo, setSaindo] = useState(false);
  /* "boas-vindas" → "perfil" → "catalogos" → "modelo" → "dominio" → "dados".

     O passo do MODELO é o único obrigatório: a pessoa escolhe a montagem da
     vitrine (um dos modelos do editor ou "em branco") antes de seguir — ver
     `ModeloDaVitrinePasso`.

     O segundo passo é a ficha da imobiliária, que alimenta a vitrine (ver
     PerfilInicialPasso); o terceiro é o endereço em que ela vai viver (ver
     DominioVitrine). Nenhum dos dois é obrigatório: pular a ficha leva ao
     endereço, e pular o endereço mantém o da Omnimob, que já funciona.

     O quarto só existe para quem disse, ao pedir o teste, que traria a base de
     outro sistema — e é uma PONTE, não um formulário: ele leva à tela de
     importação em vez de trazê-la para dentro do modal. Parear vinte colunas e
     conferir a prévia não cabe numa caixa de 520px, e é justamente a conferência
     que impede quinhentos imóveis de entrarem com o preço no campo errado. */
  const [passo, setPasso] = useState("boas-vindas");

  /* O passo do endereço libera o "Concluir" enquanto a escolha estiver fechada:
     endereço da Omnimob (o padrão, e já no ar) ou domínio próprio verificado.
     Escolher o domínio próprio REABRE a pendência e o botão some de novo — por
     isso é um estado que vai e volta, e não um "já concluiu". Ver o JSX. */
  const [enderecoResolvido, setEnderecoResolvido] = useState(false);

  /* A ficha da imobiliária já está preenchida?

     O ENDEREÇO é o sinal, e não a ficha inteira. Nome, e-mail e telefone já
     vêm do formulário do teste, então testá-los não distingue quem preencheu de
     quem não preencheu; endereço e cidade só existem se alguém passou por este
     passo. E exigir a ficha completa — CNPJ, CRECI, slogan — mandaria de volta
     ao formulário justamente o corretor autônomo, que não tem CRECI de empresa.

     Sai de `/me/trial`, que a modal já buscou: uma segunda consulta só para
     decidir se mostra um passo faria a caixa piscar depois de aberta. */
  const fichaPreenchida = Boolean(dados?.endereco?.linha && dados?.endereco?.cidade);

  /* O modelo da vitrine já foi escolhido? A marca fica no próprio
     `showcaseConfig` (ver `configDoModelo`). Quem tem ficha mas não tem modelo
     — conta antiga, ou assinante criado pela equipe — vai direto ao passo do
     modelo em vez de fechar: é o único passo obrigatório do assistente. */
  const modeloEscolhido = Boolean(showcaseConfig?.modeloEscolhido);

  /* Enquanto a resposta não chega, a tela fica travada por um véu.

     `/me/trial` é caro: seis consultas ao banco mais uma ida ao Stripe pelos
     preços, e em produção isso passa de dez segundos. Sem o véu, o painel ficava
     inteiro clicável nesse intervalo — a pessoa começava a trabalhar e o modal
     de boas-vindas caía por cima do que ela estava fazendo.

     ── E QUEM NÃO VAI VER MODAL NENHUM TAMBÉM NÃO DEVE VER VÉU ──

     Essa é a única coisa que a marca local ainda decide. Quem manda sobre o
     modal é o banco, mas a resposta dele leva segundos, e segurar a tela num
     "Preparando seu painel…" a cada recarregamento de uma conta já recebida
     seria pagar o preço todo dia por uma resposta que já se sabe qual é.

     O atalho nunca faz APARECER o que não deveria: ele só silencia o véu, e só
     depois de o servidor ter dito, uma vez, que não há nada a mostrar. Se a
     situação mudar (o teste virou assinatura), o servidor manda abrir e o modal
     abre — sem véu, uma vez na vida do cliente. */
  const [esperando, setEsperando] = useState(
    () => Boolean(tenantSlug) && lerDoTenant(CHAVES.boasVindasResolvido, tenantId) !== "1",
  );

  useEffect(() => {
    if (!tenantSlug) return;

    getTrialStatusCompartilhado(tenantSlug)
      .then((r) => {
        const qual = r?.assinaturaAtiva ? "assinante" : r?.emTrial ? "teste" : null;
        /* Nada a mostrar (nem teste nem assinatura), ou esta conta já recebeu a
           recepção que se aplica a ela. Nos dois casos o atalho é gravado: é
           justamente para os acessos em que nada aparece que o próximo precisa
           saber que não haverá véu. */
        const jaVistas = Array.isArray(r?.boasVindasVistas) ? r.boasVindasVistas : [];
        if (!qual || jaVistas.includes(qual)) {
          gravarNoTenant(CHAVES.boasVindasResolvido, tenantId, "1");
          aoResolver?.();
          return;
        }
        setDados(r);
        setModo(qual);
        setAberto(true);
      })
      .catch(() => { aoResolver?.(); })
      .finally(() => setEsperando(false));
    // `tenantId` entra junto: ele é quem chaveia o atalho, e trocar de
    // imobiliária sem refazer esta consulta deixaria a decisão presa na anterior.
  }, [tenantSlug, tenantId]);

  useEffect(() => {
    if (!aberto) return undefined;
    function aoTeclar(e) {
      // No passo do perfil o Esc não fecha: há texto digitado em jogo, e as
      // saídas explícitas ("Preencher depois") continuam à mão.
      if (e.key === "Escape" && passo !== "perfil") fechar();
    }
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [aberto, passo]);

  /* Véu de espera. Fica no mesmo z-index do modal e some assim que a resposta
     chega — se houver boas-vindas, uma coisa troca pela outra no lugar. */
  if (esperando && !aberto) {
    return (
      <div className="bv-veu" role="status" aria-live="polite">
        <style>{CSS}</style>
        <div className="bv-espera">
          <span className="bv-espera__giro" aria-hidden="true" />
          <span>Preparando seu painel…</span>
        </div>
      </div>
    );
  }

  if (!aberto || !dados) return null;

  function fechar() {
    if (saindo) return; // clique duplo não deve reiniciar a saída

    /* O REGISTRO É NO SERVIDOR, e a navegação não espera por ele.

       Se a gravação falhar, o pior que acontece é a recepção voltar no próximo
       acesso — travar a pessoa na porta do painel por causa de um carimbo seria
       pior que o problema que ele resolve. Mesma escolha de `encerrarMigracao`,
       logo abaixo.

       O cache de `/me/trial` é descartado junto: ele acabou de ficar velho
       nesta exata informação, e uma remontagem dentro da janela de 15s
       receberia a resposta anterior, sem o modo que acabamos de marcar. */
    api.marcarBoasVindas(tenantSlug, modo)
      .then(() => esquecerTrialStatus(tenantSlug))
      .catch(() => {});
    // Atalho do véu (ver `esperando`): local, e só sobre o véu.
    gravarNoTenant(CHAVES.boasVindasResolvido, tenantId, "1");
    /* Desmonta só depois da animação. Tirar do DOM na hora cortaria o
       fechamento pela metade — o elemento sumiria antes de terminar. */
    setSaindo(true);
    setTimeout(() => { setAberto(false); aoResolver?.(); }, SAIDA_MS);
  }

  /* Encerra o passo da migração. Vale para os dois botões: quem vai importar
     agora e quem deixa para depois já respondeu à pergunta, e repeti-la a cada
     acesso seria cobrança.

     O registro no servidor não segura a navegação — se ele falhar, o pior que
     acontece é o lembrete voltar uma vez. Travar a pessoa na porta do painel
     por causa de um carimbo seria pior que o problema que ele resolve. */
  function encerrarMigracao(irImportar) {
    api.migracaoResolvida(tenantSlug).catch(() => {});
    fechar();
    if (irImportar) navigate("/configuracoes?ver=dados");
  }

  const info = PLANOS.find((p) => p.key === dados.plano);
  const liberados = [
    "Imóveis, vitrine, leads, clientes e equipe sem limite de uso",
    info?.redes && "Divulgação no WhatsApp com legenda e arte prontas",
    info?.tour360 && "Tour virtual 360° nos imóveis",
    info?.ia && "Descrição, título e legendas gerados por IA",
  ].filter(Boolean);

  const valor = dados.valorMensal
    ? `R$ ${Number(dados.valorMensal).toFixed(2).replace(".", ",")}/mês`
    : null;

  const ehTeste = modo === "teste";

  /* O passo da migração só existe para quem tem o que migrar, então o total de
     passos varia. Ele era escrito à mão em cada etapa — e já estava errado:
     a ficha dizia "2 de 2" com o endereço ainda por vir. */
  const itensMigracao = Array.isArray(dados.migracao?.itens) ? dados.migracao.itens : [];
  const temMigracao = Boolean(dados.migracao) && itensMigracao.some((i) => IMPORTAVEIS.includes(i));
  /* Os catálogos viraram um passo próprio — ver o cabeçalho de
     `CatalogosPasso.jsx`. Com ele: boas-vindas, ficha, catálogos, domínio, e a
     importação só para quem disse ter base para trazer. */
  const totalPassos = temMigracao ? 6 : 5;
  const dias = dados.diasRestantes;
  const prazo =
    dias == null
      ? null
      : dias === 0
        ? "menos de um dia"
        : `${dias} ${dias === 1 ? "dia" : "dias"}`;

  return (
    /* O FUNDO NÃO FECHA NADA, em passo nenhum.

       Ele fechava, e no segundo passo isso apagava a ficha inteira que a pessoa
       tinha acabado de digitar — um clique fora por engano custando dez campos.
       Condicionar ao passo resolveria o caso grave e deixaria a armadilha de pé
       para o dia em que alguém acrescentasse outro formulário aqui. Tirar de vez
       é mais simples e não custa nada: sair continua sendo o botão, que está
       sempre visível. */
    <div className={`bv-veu${saindo ? " is-saindo" : ""}`}>
      <style>{`${CSS}
${PERFIL_INICIAL_CSS}
${CATALOGOS_CSS}
${MODELO_CSS}`}</style>
      <div className={`bv-caixa${saindo ? " is-saindo" : ""}`} role="dialog" aria-modal="true" aria-labelledby="bv-titulo">
        {passo === "perfil" ? (
          <>
            <CabecalhoDoPasso numero={2} total={totalPassos} aoVoltar={() => setPasso("boas-vindas")} />
            <h2 id="bv-titulo" className="bv-titulo bv-titulo--perfil">A ficha da sua imobiliária</h2>
            <p className="bv-texto bv-texto--fraco bv-texto--perfil">
              É o que a sua vitrine mostra para quem chega de fora. Já trouxemos o que você
              informou ao pedir o teste — confira e complete o que faltar.
            </p>
            <PerfilInicialPasso
              tenantSlug={tenantSlug}
              aoConcluir={(campos) => { aoAtualizarTenant?.(campos); setPasso("catalogos"); }}
              aoPular={() => setPasso("catalogos")}
            />
          </>
        ) : passo === "catalogos" ? (
          <>
            <CabecalhoDoPasso numero={3} total={totalPassos} aoVoltar={() => setPasso("perfil")} />
            <h2 id="bv-titulo" className="bv-titulo bv-titulo--perfil">Começar com o que já está pronto</h2>
            <p className="bv-texto bv-texto--fraco bv-texto--perfil">
              É possível fazer com que o sistema já nasça com os cargos e as categorias que a maioria das
              imobiliárias usa. Desmarque o que você prefere montar do seu jeito — e o que
              vier continua editável.
            </p>
            <CatalogosPasso tenantSlug={tenantSlug} aoConcluir={() => setPasso("modelo")} />
          </>
        ) : passo === "modelo" ? (
          <>
            <CabecalhoDoPasso numero={4} total={totalPassos} aoVoltar={() => setPasso("catalogos")} />
            <h2 id="bv-titulo" className="bv-titulo bv-titulo--perfil">Escolha o modelo da sua vitrine</h2>
            <p className="bv-texto bv-texto--fraco bv-texto--perfil">
              É a montagem inicial da sua página pública. Escolha uma pronta ou comece em
              branco — tudo pode ser mudado depois, peça por peça.
            </p>
            <ModeloDaVitrinePasso
              tenantSlug={tenantSlug}
              configAtual={showcaseConfig}
              aoAtualizarTenant={aoAtualizarTenant}
              aoConcluir={() => setPasso("dominio")}
            />
          </>
        ) : passo === "dominio" ? (
          <>
            <CabecalhoDoPasso numero={5} total={totalPassos} aoVoltar={() => setPasso("modelo")} />
            <h2 id="bv-titulo" className="bv-titulo bv-titulo--perfil">O endereço da sua vitrine</h2>
            <p className="bv-texto bv-texto--fraco bv-texto--perfil">
              Sua vitrine já está no ar no endereço da Omnimob. Se a sua imobiliária tem
              domínio próprio, dá para trazer ele para cá — é o que recomendamos, porque as
              buscas passam a somar para o seu domínio.
            </p>

            <DominioVitrine
              tenantSlug={tenantSlug}
              compacto
              aoResolverEndereco={setEnderecoResolvido}
              aoAtualizarTenant={aoAtualizarTenant}
            />

            {/* O botão acompanha a escolha em vez de aparecer uma vez e ficar.

                Ao abrir o passo ele JÁ ESTÁ AQUI: o endereço da Omnimob vem
                marcado e é o que vale de fato, então quem só quer seguir em
                frente segue — sem ter de clicar num cartão já aceso para
                destravar a saída.

                Escolher o domínio próprio faz o botão sumir, e ele não volta
                enquanto o domínio não estiver no ar. É de propósito: com o
                "Concluir" ao lado do aviso de que o DNS ainda não respondeu, a
                leitura natural era que dava para sair dali com tudo pronto.
                Sem ele, a saída é resolver o domínio ou voltar para o endereço
                da Omnimob. Fechar o modal continua possível pelo Esc. */}
            {enderecoResolvido ? (
              <div className="bv-acoes bv-acoes--espacado">
                <button
                  type="button"
                  className="bv-botao"
                  onClick={() => (temMigracao ? setPasso("dados") : fechar())}
                >
                  {temMigracao ? "Continuar" : "Concluir"}
                </button>
              </div>
            ) : null}
          </>
        ) : passo === "dados" ? (
          <>
            <CabecalhoDoPasso numero={6} total={totalPassos} aoVoltar={() => setPasso("dominio")} />
            <h2 id="bv-titulo" className="bv-titulo bv-titulo--perfil">Falta trazer a sua base</h2>
            <p className="bv-texto bv-texto--fraco bv-texto--perfil">
              Quando você pediu o teste, disse que tem{" "}
              <strong>
                {listar(itensMigracao.filter((i) => IMPORTAVEIS.includes(i)).map((i) => ROTULO_ITEM[i]))}
              </strong>
              {dados.migracao?.sistemaAtual ? <> em <strong>{dados.migracao.sistemaAtual}</strong></> : null}
              . Dá para trazer isso agora, a partir de uma planilha — sem redigitar nada.
            </p>

            <ul className="bv-lista">
              <li>Você envia o arquivo e diz o que é cada coluna. O chute vem pronto.</li>
              <li>Mostramos uma prévia antes de gravar, para você conferir.</li>
              <li>As fotos são copiadas dos links da planilha e ficam hospedadas aqui.</li>
              <li>Os imóveis entram como rascunho — nada vai para a vitrine sem a sua revisão.</li>
            </ul>

            {/* Quem marcou leads merece a verdade agora, e não depois de
                procurar a opção na tela de importação. */}
            {itensMigracao.includes("leads") ? (
              <p className="bv-texto bv-texto--fraco">
                Leads não entram na importação: eles têm data e origem, e trazer os antigos encheria
                seu funil de contatos frios como se tivessem chegado hoje.
              </p>
            ) : null}

            <div className="bv-acoes">
              <button type="button" className="bv-secundario" onClick={() => encerrarMigracao(false)}>
                Faço isso depois
              </button>
              <button type="button" className="bv-botao" onClick={() => encerrarMigracao(true)}>
                Importar agora
              </button>
            </div>
            <p className="bv-texto bv-texto--fraco bv-nota">
              A importação fica em <strong>Configurações → Dados</strong>, sempre que você quiser.
            </p>
          </>
        ) : (
        <>
        <span className={`bv-selo${ehTeste ? " bv-selo--teste" : " bv-selo--festa"}`} aria-hidden="true">
          {ehTeste ? <IconeEstrela size={24} /> : <IconeCheck size={26} />}
        </span>
        <span className={`bv-eyebrow${ehTeste ? " bv-eyebrow--teste" : ""}`}>
          {ehTeste ? "● TESTE GRÁTIS" : "● ASSINATURA ATIVA"}
        </span>
        <h2 id="bv-titulo" className="bv-titulo">
          {ehTeste
            ? `Bem-vindo ao seu teste, ${dados.nomeTenant}`
            : `Bem-vindo à Omnimob, ${dados.nomeTenant}`}
        </h2>

        {ehTeste ? (
          <>
            <p className="bv-texto">
              Seu ambiente está no <strong>plano {info?.nome || dados.plano}</strong>, limpo e só
              seu. Mexa à vontade: cadastre, apague,
              monte a vitrine do seu jeito.
            </p>

            {prazo ? (
              <div className="bv-prazo">
                <span className="bv-prazo__num">{prazo}</span>
                <span className="bv-prazo__txt">
                  é o que resta do seu teste
                  {dados.expiraEm ? (
                    <> · até {new Date(dados.expiraEm).toLocaleDateString("pt-BR")}</>
                  ) : null}
                </span>
              </div>
            ) : null}

            <p className="bv-texto bv-texto--fraco">Enquanto testa, você tem:</p>
            <ul className="bv-lista">
              {liberados.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>

            <p className="bv-texto bv-texto--fraco">
              Tudo que você criar aqui fica salvo. Se decidir assinar, o mesmo ambiente continua —
              nada se perde, só deixa de ser teste.
            </p>
          </>
        ) : (
          <>
            <p className="bv-texto">
              Obrigado por assinar! Sua conta está ativa no plano{" "}
              <strong>{info?.nome || dados.plano}</strong>
              {valor ? <> · {valor}</> : null}. Daqui em diante é só usar — sem prazo correndo contra
              você.
            </p>

            {/* "mensal e automática" era dito a todo mundo, e virou mentira no
                dia em que o Pix entrou: quem paga por Pix não tem cobrança
                automática nenhuma — precisa voltar e gerar outro código. Dizer
                o contrário na tela da comemoração é a forma mais eficiente de
                produzir uma conta vencida em silêncio. */}
            {dados.proximaCobranca || dados.expiraEm ? (
              <p className="bv-texto bv-texto--fraco">
                {dados.renovaSozinho ? "Próxima cobrança em " : "Seu plano vale até "}
                <strong>
                  {new Date(dados.proximaCobranca || dados.expiraEm).toLocaleDateString("pt-BR")}
                </strong>
                {dados.renovaSozinho
                  ? ", automática no cartão."
                  : " — o Pix não renova sozinho, e avisamos por e-mail antes de vencer."}
              </p>
            ) : null}

            <p className="bv-texto bv-texto--fraco">O que seu plano libera:</p>
            <ul className="bv-lista">
              {liberados.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>

            <p className="bv-texto bv-texto--fraco">
              Um bom começo: cadastre seu primeiro imóvel e monte a vitrine arrastando os blocos.
            </p>
          </>
        )}

        {/* ── A ficha só é pedida a quem AINDA NÃO A PREENCHEU ──────────────
            Quem virou assinante vindo do teste já respondeu tudo isto na
            recepção do teste — e reencontrar o mesmo formulário, com os campos
            já preenchidos, logo depois de pagar, faz a assinatura parecer um
            recomeço. Foi o que aconteceu no primeiro pagamento real.

            Mas o passo não pode simplesmente sumir do modo assinante: existe
            quem chegue direto a assinante, sem teste nenhum (conta criada pela
            equipe), e para essa pessoa a ficha nunca foi pedida.

            Então a pergunta certa não é "qual recepção é esta?", é "a ficha já
            está preenchida?". Uma condição só, que atende os dois casos. */}
        <div className="bv-acoes bv-acoes--centro">
          <button
            type="button"
            className="bv-botao"
            onClick={() => (fichaPreenchida ? (modeloEscolhido ? fechar() : setPasso("modelo")) : setPasso("perfil"))}
          >
            {fichaPreenchida && modeloEscolhido ? "Começar" : "Continuar"}
          </button>
        </div>
        </>
        )}
      </div>

      {/* Depois da caixa no DOM, então voa por cima dela. Sem eventos: é
          enfeite, e não pode roubar o clique do botão que está embaixo.
          Some sozinho quando as animações terminam — nada em laço. */}
      {ehTeste ? null : (
        <div className="bv-confete" aria-hidden="true">
          {CONFETES.map((c, i) => (
            <span
              key={i}
              style={{
                left: `${c.x}%`,
                "--dx": `${c.dx}px`,
                "--alto": `${c.alto}vh`,
                "--giro": `${c.giro}deg`,
                "--atraso": `${c.ms}ms`,
              }}
            >
              <Confete forma={c.forma} cor={c.cor} tam={c.tam} />
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

const CSS = `
/* ── UM rodapé para todos os passos ──────────────────────────────────────────

   Cada passo é um componente com o próprio rodapé, e cada um tinha inventado o
   seu: pílula branca centrada na boas-vindas, botão dourado quadrado na ficha,
   gradiente índigo nos catálogos, pílula esticada até as bordas no modelo. A
   regra agora é uma: o botão principal é o ".bv-botao", dentro de uma
   ".bv-acoes" alinhada à direita — como um formulário. A boas-vindas é a
   única centrada ("--centro"), porque o conteúdo dela é centrado.

   O secundário (".bv-secundario") entra na MESMA linha, à esquerda do
   principal. */
.bv-acoes {
  width: 100%; display: flex; align-items: center; justify-content: flex-end;
  gap: 9px; margin-top: 4px;
}
.bv-acoes--centro { justify-content: center; }
/* Descola do bloco acima. No passo do endereço a linha vem logo depois de uma
   tabela de registros DNS, e colada dava a impressão de fazer parte dela. */
.bv-acoes--espacado { margin-top: 18px; }
@media (max-width: 560px) {
  .bv-acoes { flex-direction: column-reverse; align-items: stretch; }
  .bv-acoes .bv-botao, .bv-acoes .bv-secundario { width: 100%; margin-top: 0; }
}

/* Espera enquanto /me/trial responde. Sem animação de entrada: ele aparece no
   primeiro quadro, porque o que ele impede é justamente o clique apressado. */
.bv-espera {
  display: flex; align-items: center; gap: 12px;
  padding: 16px 22px; border-radius: 14px;
  background: rgba(18,18,20,0.92); border: 1px solid var(--linha-10, rgba(255,255,255,0.10));
  color: var(--tinta-78, rgba(255,255,255,0.78)); font-size: 14px; font-weight: 500;
}
.bv-espera__giro {
  width: 16px; height: 16px; border-radius: 50%;
  border: 2px solid var(--linha-18, rgba(255,255,255,0.18)); border-top-color: #d4af37;
  animation: bv-giro 0.7s linear infinite;
}
@keyframes bv-giro { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .bv-espera__giro { animation-duration: 2.4s; } }

.bv-veu {
  position: fixed; inset: 0; z-index: 9997; display: grid; place-items: center; padding: 24px;
  background: rgba(5,5,7,0.74);
  backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
  animation: bvVeu 0.24s ease both;
  font-family: var(--fonte-painel, 'Plus Jakarta Sans'), 'Inter', system-ui, sans-serif;
}
@keyframes bvVeu { from { opacity: 0; } to { opacity: 1; } }
.bv-veu.is-saindo { animation: bvVeuSai 260ms ease both; pointer-events: none; }
@keyframes bvVeuSai { to { opacity: 0; } }

.bv-caixa {
  width: min(500px, 100%); max-height: calc(100vh - 48px); overflow-y: auto;
  transition: width 0.32s cubic-bezier(0.22, 1, 0.36, 1);
  background: #141821; border: 1px solid var(--linha-10, rgba(255,255,255,0.10)); border-radius: 18px;
  padding: 30px 30px 26px; text-align: center;
  display: grid; justify-items: center;
  box-shadow: 0 30px 70px -24px rgba(0,0,0,0.9);
  animation: bvCaixa 0.4s cubic-bezier(0.22, 1, 0.36, 1) both;
}
@keyframes bvCaixa {
  from { opacity: 0; transform: translateY(14px) scale(0.98); }
  to { opacity: 1; transform: none; }
}
/* Sai encolhendo e descendo de leve — o inverso da entrada, para o fechamento
   parecer o mesmo movimento ao contrário e não um corte seco. */
.bv-caixa.is-saindo { animation: bvCaixaSai 260ms cubic-bezier(0.4, 0, 1, 1) both; }
@keyframes bvCaixaSai {
  from { opacity: 1; transform: none; }
  to { opacity: 0; transform: translateY(10px) scale(0.96); }
}

.bv-selo {
  width: 58px; height: 58px; border-radius: 999px; display: grid; place-items: center;
  margin-bottom: 14px; font-size: 26px; color: #34d399;
  background: rgba(16,185,129,0.14); border: 1px solid rgba(16,185,129,0.45);
  animation: bvSelo 0.5s cubic-bezier(0.22, 1, 0.36, 1) both;
}
@keyframes bvSelo {
  from { opacity: 0; transform: scale(0.5); }
  60% { transform: scale(1.08); }
  to { opacity: 1; transform: scale(1); }
}

.bv-selo--teste { color: #d4af37; background: rgba(212,175,55,0.14); border-color: rgba(212,175,55,0.45); }

/* Assinante: o selo entra e ainda dá dois pulinhos, no compasso da primeira
   levada de confete. A animação é encadeada (pop, depois pulo) em vez de uma
   só com muitos passos — assim cada trecho tem a sua curva. */
.bv-selo--festa {
  position: relative; /* âncora do anel abaixo */
  animation:
    bvSelo 0.5s cubic-bezier(0.22, 1, 0.36, 1) both,
    bvPulo 0.62s cubic-bezier(0.3, 0.9, 0.4, 1) 0.5s 2 both;
}
@keyframes bvPulo {
  0%, 100% { transform: translateY(0) scale(1); }
  28% { transform: translateY(-13px) scale(1.06); }
  55% { transform: translateY(0) scale(0.94); }
  74% { transform: translateY(-4px) scale(1.02); }
}

/* Anel de festa saindo do selo, uma vez só: dá o "estouro" no instante em que
   o confete parte, sem custar mais um elemento no JSX. */
.bv-selo--festa::after {
  content: ""; position: absolute; inset: 0; border-radius: 999px;
  border: 2px solid rgba(52,211,153,0.75); pointer-events: none;
  animation: bvAnel 0.9s ease-out 0.22s both;
}
@keyframes bvAnel {
  from { opacity: 0.9; scale: 1; }
  to { opacity: 0; scale: 2.4; }
}

/* Confete: cada emoji é arremessado do rodapé numa parábola — sobe girando,
   deriva para o lado e cai apagando. O fill "both" segura o quadro final, que
   é invisível: a camada fica no DOM sem nada aparecendo depois que passa. */
.bv-confete {
  position: fixed; inset: 0; overflow: hidden; pointer-events: none; z-index: 2;
}
.bv-confete span {
  position: absolute; bottom: -60px; display: block; line-height: 1;
  will-change: transform, opacity;
  animation: bvConfete 2.7s cubic-bezier(0.15, 0.72, 0.4, 1) var(--atraso) both;
}
@keyframes bvConfete {
  0% { opacity: 0; transform: translate3d(0, 0, 0) rotate(0deg) scale(0.4); }
  9% { opacity: 1; }
  46% {
    transform: translate3d(calc(var(--dx) * 0.65), calc(var(--alto) * -1), 0)
               rotate(var(--giro)) scale(1);
  }
  72% { opacity: 1; }
  100% {
    opacity: 0;
    transform: translate3d(var(--dx), 14vh, 0) rotate(calc(var(--giro) * 1.9)) scale(0.82);
  }
}

/* O prazo em destaque: é a informação que a pessoa vai querer lembrar. */
.bv-prazo {
  width: 100%; margin: 2px 0 16px; padding: 14px 16px; border-radius: 12px;
  background: rgba(212,175,55,0.09); border: 1px solid rgba(212,175,55,0.26);
  display: grid; gap: 3px;
}
.bv-prazo__num { font-size: 19px; font-weight: 700; color: #e8d79b; letter-spacing: -0.02em; }
.bv-prazo__txt { font-size: 12px; color: #94a3b8; line-height: 1.5; }

.bv-eyebrow {
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 9.5px; letter-spacing: 0.14em; text-transform: uppercase; color: #34d399;
  margin-bottom: 10px;
}
/* Depois da regra base de propósito: mesma especificidade, então quem vem por
   último vence — invertido, o dourado do teste perdia para o verde. */
.bv-eyebrow--teste { color: #d4af37; }

/* A linha do passo: o Voltar à esquerda, o "PASSO 3 DE 5" à direita.
   Sem crase e sem fim-de-comentario aqui dentro: isto e template literal.

   O rotulo do passo perde a margem de baixo para a linha nao empurrar o titulo
   mais do que ele ja empurrava sozinho. */
.bv-passo-topo {
  display: flex; align-items: center; justify-content: space-between;
  gap: 12px; margin-bottom: 10px;
}
.bv-passo-topo .bv-eyebrow { margin-bottom: 0; }

/* Discreto de proposito. Ele e uma saida, nao um caminho: competir com o
   Continuar faria parecer que voltar e o que se espera da pessoa. */
.ds-shell .bv-voltar, .bv-voltar {
  width: auto; display: inline-flex; align-items: center; gap: 5px;
  padding: 4px 9px 4px 6px; border-radius: 8px;
  background: transparent; border: 1px solid transparent;
  color: #94a3b8; font-size: 12px; font-weight: 600;
  cursor: pointer; box-shadow: none; transform: none;
  transition: color 0.15s ease, background 0.15s ease, border-color 0.15s ease;
}
.ds-shell .bv-voltar:hover, .bv-voltar:hover {
  color: #e2e8f0; background: rgba(255,255,255,0.05);
  border-color: rgba(255,255,255,0.1); box-shadow: none; transform: none;
}
.bv-titulo {
  margin: 0 0 10px; font-size: 21px; font-weight: 700; letter-spacing: -0.02em;
  color: #f1f5f9; line-height: 1.28;
}

/* Nos passos numerados a caixa cresce e o conteúdo desencosta do centro —
   formulário centralizado é ilegível. Valia só para a ficha (".pi-corpo"),
   e nos outros passos a caixa continuava centrada e encolhida ao conteúdo: o
   Voltar caía no meio da tela, o cartão "Em branco" do modelo saía fino e o
   botão de cada rodapé ficava num lugar. A linha do passo é o que todos têm
   em comum, então é ela quem decide. */
.bv-caixa:has(.bv-passo-topo) {
  width: min(680px, 100%); justify-items: stretch; text-align: left;
}
.bv-titulo--perfil, .bv-texto--perfil { text-align: left; width: 100%; }
.bv-texto--perfil { margin-bottom: 18px; }
.bv-texto { margin: 0 0 14px; font-size: 13.5px; line-height: 1.68; color: #94a3b8; }
.bv-texto strong { color: #f1f5f9; font-weight: 600; }
.bv-texto--fraco { font-size: 12.5px; color: #64748b; }

.bv-lista {
  list-style: none; width: 100%; margin: 0 0 16px; padding: 0;
  display: grid; gap: 7px; text-align: left;
}
.bv-lista li {
  position: relative; padding-left: 20px; font-size: 12.5px; line-height: 1.55; color: #cbd5e1;
}
.bv-lista li::before {
  content: "✓"; position: absolute; left: 0; color: #34d399; font-size: 11px; font-weight: 700;
}

.ds-shell .bv-botao, .bv-botao {
  width: auto; flex: none; padding: 11px 22px; border-radius: 999px; cursor: pointer;
  font-family: inherit; font-size: 13px; font-weight: 600;
  background: #f1f5f9; border: 1px solid #f1f5f9; color: #0c0f1a;
  box-shadow: none; transform: none;
  transition: background 0.18s ease, opacity 0.18s ease;
}
.bv-botao:hover:not(:disabled) { background: #fff; color: #0c0f1a; box-shadow: none; transform: none; }
.bv-botao:active { scale: 1; }
.ds-shell .bv-botao:disabled, .bv-botao:disabled { opacity: 0.5; cursor: default; }

/* Recusar tem que ser possível sem parecer o caminho certo. Daí o botão sem
   preenchimento: continua sendo botão de verdade, com área de clique inteira,
   mas não disputa o olho com o "Importar agora" logo acima. */
.ds-shell .bv-secundario, .bv-secundario {
  width: auto; flex: none; padding: 10px 18px; border-radius: 999px; cursor: pointer;
  font-family: inherit; font-size: 12.5px; font-weight: 600;
  background: transparent; border: 1px solid var(--linha-14, rgba(255,255,255,0.14)); color: #94a3b8;
  box-shadow: none; transform: none;
  transition: color 0.18s ease, border-color 0.18s ease;
}
.bv-secundario:hover {
  color: #e2e8f0; border-color: var(--linha-28, rgba(255,255,255,0.28));
  background: transparent; box-shadow: none; transform: none;
}
.bv-secundario:active { scale: 1; }

.bv-nota { margin-top: 14px; }

@media (prefers-reduced-motion: reduce) {
  .bv-veu, .bv-caixa, .bv-selo, .bv-selo--festa { animation: none; }
  /* Festa é justamente o tipo de movimento que quem pediu menos não quer:
     sai inteira, não fica uma versão parada dela na tela. */
  .bv-confete, .bv-selo--festa::after { display: none; }
  /* Sem percurso, mas ainda com esmaecimento: sumir de estalo desorienta. */
  .bv-veu.is-saindo, .bv-caixa.is-saindo { animation: bvVeuSai 160ms ease both; }
}
`;

export default BoasVindasModal;
