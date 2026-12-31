import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check } from "@phosphor-icons/react";
import { api } from "../api";
import { getTrialStatusCompartilhado, esquecerTrialStatus } from "../utils/trialStatus";
import { PLANOS } from "../utils/planos";
import { enderecoVisivel } from "../utils/enderecoVitrine";
import { fichaPreenchida as temFicha, recepcaoPendente } from "../utils/recepcao.js";
import { PerfilInicialPasso } from "./PerfilInicialPasso.jsx";
import { CatalogosPasso } from "./CatalogosPasso.jsx";
import { ModeloDaVitrinePasso } from "./ModeloDaVitrinePasso.jsx";
import { DominioVitrine } from "./DominioVitrine.jsx";
import { HORARIO_ATENDIMENTO_CSS } from "./HorarioAtendimento.jsx";
import { EfeitosProvider } from "./Efeitos.jsx";
import { Loja } from "./landing/Loja.jsx";
import { useDialogo } from "./landing/dialogo.js";
import { lerDoTenant, gravarNoTenant, CHAVES } from "../utils/chaveDoTenant";
import "./landing/base.css";
import "./landing/modais.css";
import "./boasVindas.css";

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

   A marca é gravada no fim do assistente; quem parou no meio é caso de
   `utils/recepcao.js`: ficha salva não se pede de novo.

   ── A LOJA É A MESMA DO TESTE ──

   O desenho é o do modal do teste grátis (`landing/modais.css`): lá a pessoa pôs
   o nome na placa e a porta começou a subir; aqui ela termina de abrir, um pouco
   a cada passo. É um `<dialog>` dentro de um `.lp`, de onde vêm as cores e a
   letra: a folha é clara nos dois temas do painel.

   Continua havendo uma marca local, e ela é só um ATALHO: decide se o véu de
   espera aparece no primeiro quadro, nunca se o modal aparece. Ver `esperando`.
   ──────────────────────────────────────────────────────────────────────────── */

// Duração da saída. Precisa bater com a do `.lm`, em `landing/modais.css`.
const SAIDA_MS = 280;

/* Chuva de festa de quem acabou de assinar. Assinar é o momento mais alto da
   relação com o produto e merece ser comemorado.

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
  { forma: "fita", cor: "#d9d2ff", x: 6,  dx: 90,   alto: 76, giro: 260,  ms: 0,    tam: 30 },
  { forma: "fita", cor: "#d4af37", x: 17, dx: 40,   alto: 88, giro: -200, ms: 90,   tam: 26 },
  { forma: "faisca", cor: "#ffe7ad", x: 27, dx: -30,  alto: 70, giro: 160,  ms: 220,  tam: 22 },
  { forma: "estrela", cor: "#d4af37", x: 38, dx: 25,   alto: 94, giro: -300, ms: 40,   tam: 32 },
  { forma: "circulo", cor: "#8f73e6", x: 49, dx: -55,  alto: 82, giro: 120,  ms: 300,  tam: 27 },
  { forma: "fita", cor: "#d9d2ff", x: 60, dx: -80,  alto: 90, giro: -240, ms: 150,  tam: 29 },
  { forma: "faisca", cor: "#d9d2ff", x: 71, dx: 35,   alto: 66, giro: 340,  ms: 260,  tam: 23 },
  { forma: "fita", cor: "#d4af37", x: 82, dx: -45,  alto: 84, giro: 210,  ms: 60,   tam: 28 },
  { forma: "estrela", cor: "#ffe7ad", x: 92, dx: -95,  alto: 72, giro: -170, ms: 190,  tam: 26 },
  { forma: "faisca", cor: "#ffe7ad", x: 12, dx: 60,   alto: 62, giro: -280, ms: 340,  tam: 20 },
  // Segunda levada, meio segundo depois.
  { forma: "circulo", cor: "#8f73e6", x: 22, dx: 70,   alto: 80, giro: 190,  ms: 620,  tam: 25 },
  { forma: "fita", cor: "#d9d2ff", x: 34, dx: -40,  alto: 92, giro: -230, ms: 780,  tam: 28 },
  { forma: "faisca", cor: "#d9d2ff", x: 45, dx: 50,   alto: 68, giro: 310,  ms: 700,  tam: 21 },
  { forma: "estrela", cor: "#d4af37", x: 56, dx: -65,  alto: 86, giro: -150, ms: 860,  tam: 30 },
  { forma: "fita", cor: "#d4af37", x: 67, dx: 30,   alto: 74, giro: 250,  ms: 660,  tam: 24 },
  { forma: "faisca", cor: "#ffe7ad", x: 78, dx: -25,  alto: 90, giro: -320, ms: 820,  tam: 22 },
  { forma: "fita", cor: "#d9d2ff", x: 88, dx: 75,   alto: 78, giro: 180,  ms: 740,  tam: 27 },
  { forma: "circulo", cor: "#8f73e6", x: 3,  dx: 110,  alto: 64, giro: -210, ms: 900,  tam: 23 },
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

/* A loja, a cada passo: a hora do dia, quanto a porta já subiu e o que está escrito no céu. */
const CENAS = {
  "boas-vindas": { hora: 5.8, erguida: 0.12, frase: <>A chave<br />é sua.</> },
  perfil: { hora: 5.95, erguida: 0.3, frase: <>Quem é<br />a casa.</> },
  catalogos: { hora: 6.1, erguida: 0.5, frase: <>Por dentro,<br />tudo no lugar.</> },
  modelo: { hora: 6.25, erguida: 0.75, frase: <>A vitrine que<br />a rua vê.</> },
  dominio: { hora: 6.45, erguida: 1, frase: <>O endereço<br />na porta.</> },
  dados: { hora: 6.45, erguida: 1, frase: <>Só falta<br />a mudança.</> },
};
const FESTA = { hora: 6.45, erguida: 1, frase: <>Portas<br />abertas.</> };

function listar(itens) {
  if (itens.length === 1) return itens[0];
  return `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

export function BoasVindasModal({ tenantSlug, tenantId, aoResolver, aoAtualizarTenant, showcaseConfig }) {
  const navigate = useNavigate();
  const [dados, setDados] = useState(null);
  const [modo, setModo] = useState(null); // "assinante" | "teste"
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState(""); // o que está na placa
  const caixa = useDialogo(aberto);
  const tituloRef = useRef(null);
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

  /* A ficha da imobiliária já está preenchida? Sai de `/me/trial`, que a modal
     já buscou: uma segunda consulta só para decidir se mostra um passo faria a
     caixa piscar depois de aberta. */
  const fichaPreenchida = temFicha(dados);

  /* O modelo da vitrine já foi escolhido? A marca fica no próprio
     `showcaseConfig` (ver `configDoModelo`). Quem tem ficha mas não tem modelo
     — conta antiga, ou assinante criado pela equipe — vai direto ao passo do
     modelo em vez de fechar: é o único passo obrigatório do assistente.
     A página publicada pelo editor (`puck`) também conta: aplicar um modelo
     por cima apagaria o que a pessoa montou. */
  const modeloEscolhido = Boolean(showcaseConfig?.modeloEscolhido || showcaseConfig?.puck);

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
        const qual = recepcaoPendente(r);
        /* Nada a mostrar. O atalho é gravado justamente nos acessos em que nada
           aparece: é o próximo que precisa saber que não haverá véu. */
        if (!qual) {
          gravarNoTenant(CHAVES.boasVindasResolvido, tenantId, "1");
          aoResolver?.();
          return;
        }
        setDados(r);
        setNome(r.nomeTenant || "");
        setModo(qual);
        setAberto(true);
      })
      .catch(() => { aoResolver?.(); })
      .finally(() => setEsperando(false));
    // `tenantId` entra junto: ele é quem chaveia o atalho, e trocar de
    // imobiliária sem refazer esta consulta deixaria a decisão presa na anterior.
  }, [tenantSlug, tenantId]);

  // O título de cada passo recebe o foco, para ser lido.
  useEffect(() => { if (aberto) tituloRef.current.focus(); }, [aberto, passo]);

  /* O Esc fica aqui dentro: solto, o painel atrás também o ouviria (`useAtalhos`). No passo do perfil ele não fecha:
     há texto digitado em jogo. */
  function aoTeclar(e) {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    if (passo === "perfil") e.preventDefault();
  }

  /* Véu de espera. Fica no mesmo z-index do modal e some assim que a resposta
     chega — se houver boas-vindas, uma coisa troca pela outra no lugar. */
  if (esperando && !aberto) {
    return (
      <div className="bv-veu" role="status" aria-live="polite">
        <div className="bv-espera">
          <span className="bv-espera__giro" aria-hidden="true" />
          <span>Preparando seu painel…</span>
        </div>
      </div>
    );
  }

  if (!dados) return null;

  function fechar() {
    if (!aberto) return; // o `<dialog>` avisa que fechou também quando fomos nós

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
    setAberto(false);
    setTimeout(() => { setDados(null); aoResolver?.(); }, SAIDA_MS);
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

  const cena = passo === "boas-vindas" && !ehTeste ? FESTA : CENAS[passo];
  const titulo = (texto) => <h2 id="bv-titulo" ref={tituloRef} tabIndex={-1}>{texto}</h2>;

  /* Voltar não desfaz o que já foi gravado — cada passo grava ao concluir, e a
     ficha reabre com o que a pessoa acabou de salvar: aqui "voltar" quer dizer
     "quero rever aquilo". Quem pulou a ficha e os catálogos volta ao começo. */
  const voltarPara = (qual) => (
    <button type="button" className="lp-botao lp-botao--vazado" onClick={() => setPasso(qual)}>Voltar</button>
  );
  const numero = { perfil: 2, catalogos: 3, modelo: 4, dominio: 5, dados: 6 }[passo];

  /* Clicar fora não fecha (é o padrão do `<dialog>`): no segundo passo isso
     apagava a ficha inteira que a pessoa tinha acabado de digitar. */
  return (
    <EfeitosProvider>
    <div className="lp bv-raiz">
      <style>{HORARIO_ATENDIMENTO_CSS}</style>
      <dialog ref={caixa} className={`lm lm--casa lm--${passo}`} aria-labelledby="bv-titulo" onKeyDown={aoTeclar} onClose={fechar}>
        <Loja
          visivel={aberto}
          hora={cena.hora}
          erguida={cena.erguida}
          frase={cena.frase}
          porta={cena.erguida === 1 ? "Aberto" : "Já vai abrir"}
          nome={nome.trim()}
          endereco={enderecoVisivel(tenantSlug)}
          caixas={passo === "dados" ? itensMigracao.filter((i) => IMPORTAVEIS.includes(i)).map((i) => ROTULO_ITEM[i]) : []}
        />

        <div className="lm-lado">
          {numero ? <span className="lm-qual" style={{ "--feito": numero / totalPassos }}>Passo {numero} de {totalPassos}</span> : null}

          <div className="lm-passo" key={passo}>
            {passo === "boas-vindas" ? (
              <>
                <div className="lm-corpo">
                  {titulo(ehTeste ? `Pode entrar, ${dados.nomeTenant}.` : `Obrigado por assinar, ${dados.nomeTenant}.`)}

                  {ehTeste ? (
                    <p>
                      Seu ambiente está no <b>plano {info?.nome || dados.plano}</b>, limpo e só seu.
                      Cadastre, apague e monte a vitrine do seu jeito.
                    </p>
                  ) : (
                    <p>
                      Sua conta está ativa no <b>plano {info?.nome || dados.plano}</b>
                      {valor ? <>, por {valor}</> : null}. Daqui em diante é só usar, sem prazo
                      correndo contra você.
                    </p>
                  )}

                  {ehTeste && prazo ? (
                    <p className="bv-prazo">
                      <b>{prazo}</b> de teste
                      {dados.expiraEm ? <>, até {new Date(dados.expiraEm).toLocaleDateString("pt-BR")}</> : null}
                    </p>
                  ) : null}

                  <ul className="bv-lista">
                    {liberados.map((g) => <li key={g}><Check size="1.1em" weight="bold" />{g}</li>)}
                  </ul>

                  {/* "mensal e automática" era dito a todo mundo, e virou mentira no
                      dia em que o Pix entrou: quem paga por Pix não tem cobrança
                      automática nenhuma — precisa voltar e gerar outro código. Dizer
                      o contrário na tela da comemoração é a forma mais eficiente de
                      produzir uma conta vencida em silêncio. */}
                  {ehTeste ? (
                    <p className="lm-nota">
                      Tudo que você criar aqui fica salvo. Se decidir assinar, o mesmo ambiente continua.
                    </p>
                  ) : dados.proximaCobranca || dados.expiraEm ? (
                    <p className="lm-nota">
                      {dados.renovaSozinho ? "Próxima cobrança em " : "Seu plano vale até "}
                      <b>{new Date(dados.proximaCobranca || dados.expiraEm).toLocaleDateString("pt-BR")}</b>
                      {dados.renovaSozinho
                        ? ", automática no cartão."
                        : ". O Pix não renova sozinho, e avisamos por e-mail antes de vencer."}
                    </p>
                  ) : null}
                </div>

                {/* A ficha só é pedida a quem AINDA NÃO A PREENCHEU. Quem virou
                    assinante vindo do teste já respondeu tudo isto, e reencontrar o
                    mesmo formulário logo depois de pagar faz a assinatura parecer um
                    recomeço. Mas existe quem chegue direto a assinante, sem teste
                    nenhum (conta criada pela equipe), e para essa pessoa a ficha nunca
                    foi pedida. */}
                <div className="lm-pe lm-pe--fim">
                  <button
                    type="button"
                    className="lp-botao"
                    onClick={() => (fichaPreenchida ? (modeloEscolhido ? fechar() : setPasso("modelo")) : setPasso("perfil"))}
                  >
                    {fichaPreenchida && modeloEscolhido ? "Entrar no painel" : "Continuar"}
                  </button>
                </div>
              </>
            ) : null}

            {passo === "perfil" ? (
              <PerfilInicialPasso
                tenantSlug={tenantSlug}
                aoNomear={setNome}
                aoConcluir={(campos) => { aoAtualizarTenant?.(campos); setPasso("catalogos"); }}
                voltar={voltarPara("boas-vindas")}
              >
                {titulo("A ficha da sua imobiliária")}
                <p>
                  É o que a sua vitrine mostra para quem chega de fora. Já trouxemos o que você
                  informou ao pedir o teste: confira e complete o que faltar.
                </p>
              </PerfilInicialPasso>
            ) : null}

            {passo === "catalogos" ? (
              <CatalogosPasso tenantSlug={tenantSlug} aoConcluir={() => setPasso("modelo")} voltar={voltarPara("perfil")}>
                {titulo("Comece com o que já está pronto")}
                <p>
                  São os cargos e as categorias que a maioria das imobiliárias usa. Desmarque o que
                  você prefere montar do seu jeito. O que vier continua editável.
                </p>
              </CatalogosPasso>
            ) : null}

            {passo === "modelo" ? (
              <ModeloDaVitrinePasso
                tenantSlug={tenantSlug}
                configAtual={showcaseConfig}
                aoAtualizarTenant={aoAtualizarTenant}
                aoConcluir={() => setPasso("dominio")}
                voltar={voltarPara(fichaPreenchida ? "boas-vindas" : "catalogos")}
              >
                {titulo("Escolha o modelo da sua vitrine")}
                <p>É a montagem inicial da sua página pública. Escolha uma pronta ou comece em branco.</p>
              </ModeloDaVitrinePasso>
            ) : null}

            {passo === "dominio" ? (
              <>
                <div className="lm-corpo">
                  {titulo("O endereço da sua vitrine")}
                  <p>
                    Ela já está no ar no endereço da Omnimob. Se a sua imobiliária tem domínio
                    próprio, dá para trazer ele para cá, e as buscas passam a somar para o seu domínio.
                  </p>
                  <DominioVitrine
                    tenantSlug={tenantSlug}
                    compacto
                    aoResolverEndereco={setEnderecoResolvido}
                    aoAtualizarTenant={aoAtualizarTenant}
                  />
                </div>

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
                <div className="lm-pe">
                  {voltarPara("modelo")}
                  {enderecoResolvido ? (
                    <button type="button" className="lp-botao" onClick={() => (temMigracao ? setPasso("dados") : fechar())}>
                      {temMigracao ? "Continuar" : "Abrir as portas"}
                    </button>
                  ) : null}
                </div>
              </>
            ) : null}

            {passo === "dados" ? (
              <>
                <div className="lm-corpo">
                  {titulo("Falta trazer a sua base")}
                  <p>
                    Quando você pediu o teste, disse que tem{" "}
                    <b>{listar(itensMigracao.filter((i) => IMPORTAVEIS.includes(i)).map((i) => ROTULO_ITEM[i]))}</b>
                    {dados.migracao?.sistemaAtual ? <> em <b>{dados.migracao.sistemaAtual}</b></> : null}
                    . Dá para trazer isso agora, sem redigitar nada.
                  </p>

                  <ul className="bv-lista">
                    {[
                      "Mostramos uma prévia antes de gravar, para você conferir.",
                      "As fotos são copiadas e ficam hospedadas aqui.",
                      "Os imóveis entram como rascunho: nada vai para a vitrine sem a sua revisão.",
                    ].map((t) => <li key={t}><Check size="1.1em" weight="bold" />{t}</li>)}
                  </ul>

                  {/* Quem marcou leads merece a verdade agora, e não depois de
                      procurar a opção na tela de importação. */}
                  {itensMigracao.includes("leads") ? (
                    <p className="lm-nota">
                      Leads não entram na importação: eles têm data e origem, e trazer os antigos encheria
                      seu funil de contatos frios como se tivessem chegado hoje.
                    </p>
                  ) : null}
                  <p className="lm-nota">
                    A importação fica em <b>Configurações › Dados</b>, sempre que você quiser.
                  </p>
                </div>
                <div className="lm-pe">
                  {voltarPara("dominio")}
                  <button type="button" className="lp-botao lp-botao--vazado" onClick={() => encerrarMigracao(false)}>Faço depois</button>
                  <button type="button" className="lp-botao" onClick={() => encerrarMigracao(true)}>Importar agora</button>
                </div>
              </>
            ) : null}
          </div>
        </div>

        {/* Depois do resto no DOM, então voa por cima. Sem eventos: é enfeite, e
            não pode roubar o clique do botão que está embaixo. Some sozinho
            quando as animações terminam — nada em laço. */}
        {ehTeste || passo !== "boas-vindas" ? null : (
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
      </dialog>
    </div>
    </EfeitosProvider>
  );
}

export default BoasVindasModal;
