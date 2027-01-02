import {
  layoutEmail,
  etiqueta,
  titulo,
  paragrafo,
  forte,
  botao,
  aviso,
  citacao,
  dados,
  itens,
  linkDeReserva,
  divisor,
  nota,
  esc,
  CORES_EMAIL as COR,
} from "./emailLayout.js";
import { formatarCelula } from "./relatorios.js";

/**
 * ─── Modelos de e-mail ───────────────────────────────────────────────────────
 * Um por situação. Cada um devolve `{ subject, body, html }`:
 *  - `html` é o que a maioria vê;
 *  - `body` é a versão em texto puro, obrigatória. Cliente que bloqueia HTML,
 *    leitor de tela e filtro de spam olham para ela — mandar só HTML piora a
 *    entregabilidade e deixa gente sem conseguir ler.
 */

const NOME_PLANO = { BASICO: "Básico", PROFISSIONAL: "Profissional", PREMIUM: "Premium" };

/* A seção de Cobrança, e não `/login`.

   O botão do aviso de vencimento promete uma ação ("gerar meu Pix agora"), e
   largar a pessoa no painel a faria procurar onde. Quem não estiver logado cai
   no login e volta para CÁ depois de entrar — o destino é guardado, ver o
   comentário da rota de fallback em `App.jsx`. */
const CAMINHO_COBRANCA = "/configuracoes?ver=cobranca";

/* Endereço público da vitrine para os links dos e-mails.

   Quem chama passa `urlVitrine` já resolvido (ver `enderecoDaVitrine` em
   dominioService) — porque só ele sabe se a imobiliária tem domínio próprio ou
   se o subdomínio está ligado. O fallback existe para não quebrar chamada
   antiga, e reproduz o formato de caminho.

   Link de e-mail erra pior que link de tela: a pessoa guarda a mensagem,
   encaminha para o corretor, cola no WhatsApp. Um endereço desatualizado ali
   circula por semanas. */
function vitrineUrl({ urlVitrine, base, slug }) {
  if (urlVitrine) return urlVitrine;
  return `${String(base || "").replace(/\/+$/, "")}/vitrine/${slug}`;
}

/* O mesmo endereço sem protocolo, para MOSTRAR dentro do corpo do e-mail. */
function vitrineTexto(args) {
  return vitrineUrl(args).replace(/^https?:\/\//, "");
}

// ─── 1. Interesse comercial (vai para o time) ────────────────────────────────

export function emailInteresseComercial({ imobiliaria, email, telefone, plano, temWhatsapp }) {
  const planoTexto = plano ? NOME_PLANO[plano] : "não escolheu (quer conversar)";
  const subject = `Omnimob · novo interesse: ${imobiliaria}${plano ? ` (${NOME_PLANO[plano]})` : ""}`;

  const body = [
    "Novo interesse pela Omnimob vindo da landing.",
    "",
    `Imobiliária: ${imobiliaria}`,
    `E-mail:      ${email}`,
    `Telefone:    ${telefone}${temWhatsapp ? " (tem WhatsApp)" : ""}`,
    `Plano:       ${planoTexto}`,
    "",
    `Recebido em: ${new Date().toLocaleString("pt-BR")}`,
  ].join("\n");

  const html = layoutEmail({
    preheader: `${imobiliaria} pediu contato, plano ${planoTexto}.`,
    conteudo: [
      etiqueta("Novo interesse"),
      titulo("Alguém quer falar com a Omnimob"),
      paragrafo(`Veio do formulário da landing. Responder este e-mail já cai direto no interessado.`),
      dados([
        { rotulo: "Imobiliária", valor: imobiliaria },
        { rotulo: "E-mail", valor: email, mono: true },
        { rotulo: "Telefone", valor: `${telefone}${temWhatsapp ? "  ·  tem WhatsApp" : ""}`, mono: true },
        { rotulo: "Plano", valor: planoTexto },
      ]),
      botao("Responder agora", `mailto:${email}`),
      divisor(),
      nota(`Recebido em ${esc(
          new Date().toLocaleString("pt-BR"),
        )}.`),
    ].join(""),
    rodape: "Aviso interno da plataforma Omnimob.",
  });

  return { subject, body, html };
}

// ─── 2. Convite do teste grátis (link mágico) ────────────────────────────────

export function emailConviteTrial({ imobiliaria, link }) {
  const subject = "Confirme para liberar seu teste da Omnimob";

  const body = [
    `Olá! Falta um passo para o ambiente da ${imobiliaria} entrar no ar.`,
    "",
    "Confirme que este e-mail é seu abrindo o link abaixo:",
    link,
    "",
    "O link vale por 30 minutos. Se não foi você quem pediu, ignore esta mensagem.",
  ].join("\n");

  const html = layoutEmail({
    preheader: `Um clique e o ambiente da ${imobiliaria} entra no ar.`,
    conteudo: [
      etiqueta("Falta um passo"),
      titulo("Confirme seu e-mail"),
      paragrafo(
        `Assim que você abrir o link abaixo, criamos o ambiente da ${forte(
          imobiliaria,
        )} na hora, com o painel liberado e a vitrine pública já no ar.`,
      ),
      botao("Liberar meu teste", link),
      linkDeReserva(link),
      aviso(
        `Este link vale por ${forte("30 minutos")}. Se não foi você quem pediu, é só ignorar. Nada será criado.`,
      ),
    ].join(""),
  });

  return { subject, body, html };
}

// ─── 3. Ambiente no ar (credenciais) ─────────────────────────────────────────

/* O botão entra pela pessoa: `linkDeEntrada` é o link de uso único do convite
   (`assinarTokenRecuperacao`), que abre a tela de criar a senha e, salva a senha,
   já devolve a sessão. O usuário e a senha temporária ficam para quem abrir de
   outro aparelho antes disso. */
export function emailTrialNoAr({ imobiliaria, login, senha, slug, validade, base, urlVitrine, linkDeEntrada }) {
  const urlPainel = `${base}/login`;
  const entrar = linkDeEntrada || urlPainel;
  const urlDaVitrine = vitrineUrl({ urlVitrine, base, slug });
  const subject = "Seu teste da Omnimob está no ar";

  const body = [
    `O ambiente da ${imobiliaria} já está funcionando.`,
    "",
    "Abra o link abaixo para entrar. Não precisa digitar usuário nem senha: é só escolher a sua senha nova.",
    entrar,
    "",
    `Se preferir, entre em ${urlPainel} com:`,
    `Usuário: ${login}`,
    `Senha temporária: ${senha}`,
    "",
    `Sua vitrine pública: ${urlDaVitrine}`,
    "",
    "O ambiente está limpo, esperando os seus imóveis. O primeiro cadastro leva poucos minutos.",
    `O teste vale até ${validade}, e nada se perde se você contratar um plano antes.`,
  ].join("\n");

  const html = layoutEmail({
    cena: "manha",
    preheader: `Entre com um clique e escolha a sua senha. A vitrine da ${imobiliaria} já está no ar.`,
    conteudo: [
      etiqueta("Tudo pronto"),
      titulo("Seu ambiente está no ar"),
      paragrafo(
        `Criamos a ${forte(imobiliaria)} do zero, com a vitrine já no ar. Agora ela espera os seus imóveis.`,
      ),
      botao("Entrar no painel", entrar),
      paragrafo("O botão já entra por você: é só escolher a sua senha nova. Ele funciona uma vez."),
      divisor(),
      paragrafo("Se for entrar por outro aparelho antes disso, use estes dados. A senha é temporária e deixa de valer quando você escolher a sua."),
      dados([
        { rotulo: "Usuário", valor: login, mono: true },
        { rotulo: "Senha temporária", valor: senha, mono: true },
        { rotulo: "Vitrine", valor: vitrineTexto({ urlVitrine, base, slug }), mono: true },
      ]),
      paragrafo(forte("Por onde começar")),
      itens([
        "Cadastre o primeiro imóvel com fotos, valor e endereço",
        "Abra a vitrine e veja como ele aparece para o cliente",
        "Arraste os blocos no editor para deixar a página com a sua cara",
      ]),
      botao("Ver minha vitrine", urlDaVitrine, { vazado: true }),
      aviso(`O teste vale até ${forte(validade)}. Se você contratar um plano antes disso, nada do que montou se perde.`),
    ],
    rodape: "Dúvida? É só responder este e-mail.",
  });

  return { subject, body, html };
}

// ─── 4. Aviso de novo teste (vai para o time) ────────────────────────────────

/* Rótulos legíveis para o que o formulário manda em código. Ficam aqui, e não
   no front, porque quem lê este e-mail é uma pessoa do time — "nao_sei" numa
   caixa de entrada obriga quem lê a decorar o enum. */
const ITEM_MIGRACAO = {
  imoveis: "imóveis e fotos",
  clientes: "clientes",
  leads: "leads",
  usuarios: "usuários e cargos",
};
const FORMATO_MIGRACAO = {
  planilha: "tem planilha/CSV",
  exportacao: "consegue exportar do sistema atual",
  api: "o sistema atual tem API",
  nao_sei: "não sabe como exportar, precisa de ajuda",
};

export function emailAvisoNovoTrial({
  imobiliaria, email, telefone, slug, validade, base, urlVitrine,
  perfil = "nova", planoDesejado, migracao,
}) {
  /* Duas conversas diferentes, e é o assunto do e-mail que precisa separá-las:
     quem já opera tem uma base para trazer e um fornecedor para deixar, e esse
     contato tem urgência e roteiro próprios. */
  const jaOpera = perfil === "existente";
  const subject = jaOpera
    ? `Omnimob · teste com MIGRAÇÃO: ${imobiliaria}`
    : `Omnimob · novo teste grátis: ${imobiliaria}`;

  // `itensTexto` e não `itens`: este módulo importa um helper `itens()` do
  // layout, e a variável local o esconderia dentro desta função.
  const itensTexto = (migracao?.itens || []).map((i) => ITEM_MIGRACAO[i] || i).join(", ");
  const linhasMigracao = migracao
    ? [
        { rotulo: "Sistema atual", valor: migracao.sistemaAtual || "não informou" },
        { rotulo: "Quer trazer", valor: itensTexto || "não marcou nada" },
        { rotulo: "Volume", valor: migracao.volume || "não informou" },
        { rotulo: "Exportação", valor: FORMATO_MIGRACAO[migracao.formato] || "não informou" },
        ...(migracao.observacao ? [{ rotulo: "Observação", valor: migracao.observacao }] : []),
      ]
    : [];

  const body = [
    jaOpera
      ? "Uma imobiliária JÁ EM OPERAÇÃO confirmou o e-mail e iniciou um teste."
      : "Alguém confirmou o e-mail e iniciou um teste grátis.",
    "",
    `Imobiliária: ${imobiliaria}`,
    `E-mail:      ${email}`,
    `Telefone:    ${telefone || "(não informou)"}`,
    `Slug:        ${slug}`,
    `Vence em:    ${validade}`,
    `Perfil:      ${jaOpera ? "já tem imobiliária (quer migrar)" : "está abrindo agora"}`,
    ...(planoDesejado ? [`Plano de interesse: ${planoDesejado}`] : []),
    ...(linhasMigracao.length
      ? ["", "Migração:", ...linhasMigracao.map((l) => `${l.rotulo}: ${l.valor}`)]
      : jaOpera
        ? ["", "Migração:", "Pulou o questionário. Vale perguntar no contato."]
        : []),
  ].join("\n");

  const html = layoutEmail({
    preheader: jaOpera
      ? `${imobiliaria} já opera e quer trazer a base. Vence em ${validade}.`
      : `${imobiliaria} está testando a plataforma. Vence em ${validade}.`,
    conteudo: [
      etiqueta(jaOpera ? "Teste com migração" : "Novo teste grátis"),
      titulo(jaOpera ? "Imobiliária em operação quer migrar" : "Lead quente: alguém entrou na plataforma"),
      paragrafo(
        jaOpera
          ? "Confirmou o e-mail, o ambiente está rodando e ela tem uma base em outro sistema. "
            + "A promessa feita na landing foi que um especialista responde para combinar a importação: "
            + "esse retorno precisa sair antes do teste vencer."
          : "Confirmou o e-mail e já está com o ambiente rodando. Vale um contato antes do teste vencer.",
      ),
      dados([
        { rotulo: "Imobiliária", valor: imobiliaria },
        { rotulo: "E-mail", valor: email, mono: true },
        { rotulo: "Telefone", valor: telefone || "não informou", mono: true },
        { rotulo: "Slug", valor: slug, mono: true },
        { rotulo: "Vence em", valor: validade },
        ...(planoDesejado ? [{ rotulo: "Interesse", valor: planoDesejado }] : []),
      ]),
      ...(linhasMigracao.length
        ? [divisor(), etiqueta("O que ela tem hoje"), dados(linhasMigracao)]
        : jaOpera
          ? [divisor(), nota("Pulou o questionário de migração. Levante isso no primeiro contato.")]
          : []),
      botao("Ver a vitrine dele", vitrineUrl({ urlVitrine, base, slug })),
      divisor(),
      nota(`Responder este e-mail cai direto no interessado.`),
    ].join(""),
    rodape: "Aviso interno da plataforma Omnimob.",
  });

  return { subject, body, html };
}

// ─── 5. Assinatura confirmada (vai para o cliente) ───────────────────────────

export function emailAssinaturaConfirmada({
  imobiliaria, plano, valorRotulo, proximaCobranca, inventario = {}, recursos = [], base, slug, urlVitrine,
  /* Os módulos contratados. Opcional de propósito: o e-mail existia antes de
     eles existirem, e uma chamada antiga que não os passe continua produzindo a
     mensagem de sempre em vez de uma linha vazia. */
  modulos = null,
}) {
  const subject = `Assinatura confirmada, bem-vindo à Omnimob, ${imobiliaria}`;

  const mantidos = [
    inventario.imoveis ? `${inventario.imoveis} imóveis` : null,
    inventario.fotos ? `${inventario.fotos} fotos` : null,
    inventario.clientes ? `${inventario.clientes} clientes` : null,
    inventario.leads ? `${inventario.leads} leads` : null,
    inventario.usuarios ? `${inventario.usuarios} usuários` : null,
  ].filter(Boolean);

  /* ── O QUE FOI CONTRATADO, e não só quanto custa ─────────────────────────
     Plano e pacote são coisas diferentes: "Profissional" não diz se o Flow veio
     junto. Sem esta linha, a única confirmação por escrito de que o cliente
     pagou pelo módulo seria a fatura do cartão — e é justamente esse e-mail que
     ele procura quando o Flow não aparece no painel.

     Só aparece quando há Flow: numa conta só-Hub, uma linha dizendo "Módulos:
     Hub" é ruído sobre uma divisão que aquele cliente não precisa conhecer. */
  const temFlow = Array.isArray(modulos) && modulos.includes("FLOW");

  const body = [
    `Obrigado! A assinatura da ${imobiliaria} está ativa.`,
    "",
    `Plano:            ${plano}`,
    temFlow ? "Módulos:          Omnimob + Omniflow" : "",
    `Valor:            ${valorRotulo}`,
    proximaCobranca ? `Próxima cobrança: ${proximaCobranca}` : "",
    "",
    mantidos.length
      ? `Tudo que você montou no teste continua no lugar: ${mantidos.join(", ")}.`
      : "Seu ambiente segue exatamente como estava.",
    "",
    recursos.length ? `O plano libera:\n- ${recursos.join("\n- ")}` : "",
    temFlow
      ? "\nE o Omniflow acrescenta:\n" +
        "- Captação automática de leads pelos portais e redes\n" +
        "- Funil de vendas de sete etapas, do lead ao fechamento\n" +
        "- Minutas contratuais preenchidas e assinatura digital\n" +
        "- Conferência do jurídico e do financeiro antes de fechar\n" +
        "- Comissão calculada e dividida no fechamento"
      : "",
    "",
    `Painel:  ${base}/login`,
    `Vitrine: ${vitrineUrl({ urlVitrine, base, slug })}`,
    "",
    "A cobrança é automática. Para cancelar ou trocar o cartão, é só responder este e-mail.",
  ]
    .filter((l) => l !== "")
    .join("\n");

  const html = layoutEmail({
    cena: "manha",
    preheader: `Plano ${plano} ativo. Nada do que você montou se perdeu.`,
    conteudo: [
      etiqueta("Assinatura confirmada"),
      titulo("A casa agora é sua"),
      paragrafo(
        `A ${forte(imobiliaria)} deixou de ser um teste. Tudo que você montou continua exatamente onde estava.`,
      ),
      dados(
        [
          { rotulo: "Plano", valor: plano },
          temFlow ? { rotulo: "Módulos", valor: "Omnimob e Omniflow" } : null,
          { rotulo: "Valor", valor: valorRotulo },
          proximaCobranca ? { rotulo: "Próxima cobrança", valor: proximaCobranca } : null,
        ].filter(Boolean),
      ),
      mantidos.length
        ? paragrafo(`Seguem com você: ${forte(mantidos.join(", "))}.`)
        : "",
      recursos.length ? paragrafo("O que este plano libera:") + itens(recursos) : "",
      botao("Ir para o painel", `${base}/login`),
      aviso(
        "A cobrança é automática. Para cancelar ou trocar o cartão, é só responder este e-mail.",
      ),
    ].join(""),
    rodape: "Obrigado por confiar na Omnimob.",
  });

  return { subject, body, html };
}

// ─── 6. Teste vencido (vai para o cliente) ───────────────────────────────────

export function emailTrialExpirado({ imobiliaria, slug, diasAteRemover, base, urlVitrine, eraTeste = true }) {
  /* O mesmo e-mail serve aos dois desfechos — teste que acabou e plano que
     venceu —, mudando só o nome do que acabou. São a mesma mensagem para quem
     lê: "você perdeu o acesso, nada foi apagado, tem 30 dias".

     O que NÃO pode acontecer é falar de "período de teste" para quem estava
     pagando: a frase é falsa, e uma mensagem que erra o fato básico perde a
     credibilidade justo quando precisa dela para trazer o cliente de volta. */
  const oQueAcabou = eraTeste ? "O período de teste" : "A assinatura";
  const subject = eraTeste
    ? `O teste da ${imobiliaria} venceu, mas ainda dá para recuperar`
    : `A assinatura da ${imobiliaria} venceu, mas ainda dá para recuperar`;

  const body = [
    `${oQueAcabou} da ${imobiliaria} chegou ao fim e o ambiente foi desativado.`,
    "",
    "Enquanto isso, ninguém da sua equipe consegue entrar no painel.",
    "",
    `Nada foi apagado ainda: imóveis, fotos, leads e a vitrine continuam guardados por mais ${diasAteRemover} dias.`,
    "Se você assinar um plano dentro desse prazo, tudo volta exatamente como estava.",
    "",
    `Para reativar, entre com seu login de sempre: ${base}/login`,
    "Quem responde pela conta cai direto na tela de assinatura: o painel continua fechado até o pagamento passar.",
    "",
    "Depois desse prazo o ambiente é removido e não há como recuperar.",
    "Se precisar de mais tempo ou quiser conversar sobre o plano, é só responder este e-mail.",
  ].join("\n");

  const html = layoutEmail({
    cena: "entardecer",
    preheader: `Seus dados ficam guardados por ${diasAteRemover} dias. Dá para recuperar.`,
    conteudo: [
      etiqueta(eraTeste ? "Teste encerrado" : "Acesso suspenso"),
      titulo(eraTeste ? "Seu teste venceu, mas nada foi apagado" : "Sua assinatura venceu, mas nada foi apagado"),
      paragrafo(
        `${oQueAcabou} da ${forte(imobiliaria)} chegou ao fim e o ambiente foi desativado. ` +
          "Ninguém da sua equipe consegue entrar no painel enquanto isso.",
      ),
      aviso(
        `Imóveis, fotos, leads e a vitrine continuam guardados por mais ${forte(`${diasAteRemover} dias`)}. Assinando dentro desse prazo, tudo volta exatamente como estava.`,
        { atencao: true },
      ),
      /* O botão manda para o LOGIN, e isso já foi um beco sem saída: a conta
         vencida perdia o painel, o pagamento morava no painel, e o login
         recusava. Hoje quem responde pela conta entra numa sessão de escopo
         reduzido e cai direto na tela de assinatura — ver `ContaSuspensaPage`
         e `authMiddleware`. Sem isso este botão levaria a pessoa a uma porta
         trancada, que é o pior lugar para terminar um e-mail de recuperação. */
      botao("Assinar e recuperar meu ambiente", `${base}/login`),
      nota(`Use seu login de sempre. Quem responde pela conta cai direto na tela de assinatura; o resto do painel continua fechado até o pagamento passar.`),
      divisor(),
      nota(`Passado esse prazo o ambiente é removido, e aí não há como recuperar. Precisa de mais tempo? Responda este e-mail que a gente resolve.`),
    ].join(""),
    rodape: `Vitrine: ${vitrineUrl({ urlVitrine, base, slug })}`,
  });

  return { subject, body, html };
}

// ─── 7. Pesquisa do teste (vai para o time) ──────────────────────────────────

/* A pessoa disse, dentro do painel e durante o teste, o que está achando.

   O aviso NÃO sai a cada resposta: quem clicou "estou amando" e seguiu
   trabalhando não é assunto para ninguém às 3 da tarde. A rota só chama isto
   quando há o que fazer — dificuldade relatada, comentário escrito, ou o
   pedido de mais prazo, que é uma objeção de compra em forma de botão. */
export function emailPesquisaTrial({
  imobiliaria, slug, autor, sentimento, escolha, comentario, diasRestantes, base, emailContato,
}) {
  const ROTULO_SENTIMENTO = {
    AMANDO: "Está amando",
    NEUTRO: "Vai indo",
    DIFICIL: "Está com dificuldade",
  };
  const ROTULO_ESCOLHA = {
    ASSINAR: "Foi para a tela de assinatura",
    ESTENDER: "Pediu mais prazo de teste",
    DEPOIS: "Deixou para depois",
    FECHOU: "Fechou sem responder",
  };

  const dificuldade = sentimento === "DIFICIL";
  const subject = dificuldade
    ? `Omnimob · ${imobiliaria} está com dificuldade no teste`
    : escolha === "ESTENDER"
      ? `Omnimob · ${imobiliaria} pediu mais prazo de teste`
      : `Omnimob · resposta da pesquisa: ${imobiliaria}`;

  const linhas = [
    { rotulo: "Imobiliária", valor: imobiliaria },
    { rotulo: "Slug", valor: slug, mono: true },
    { rotulo: "Respondeu", valor: autor || "não identificado" },
    { rotulo: "Como está sendo", valor: ROTULO_SENTIMENTO[sentimento] || "não disse" },
    { rotulo: "O que escolheu", valor: ROTULO_ESCOLHA[escolha] || escolha },
    ...(diasRestantes != null ? [{ rotulo: "Dias de teste", valor: String(diasRestantes) }] : []),
    ...(emailContato ? [{ rotulo: "E-mail", valor: emailContato, mono: true }] : []),
  ];

  const body = [
    dificuldade
      ? "Uma imobiliária em teste relatou dificuldade no painel."
      : "Resposta da pesquisa que aparece durante o teste.",
    "",
    ...linhas.map((l) => `${l.rotulo}: ${l.valor}`),
    ...(comentario ? ["", "O que ela escreveu:", comentario] : []),
    "",
    dificuldade
      ? "Vale um contato hoje: dificuldade não relatada vira teste que vence em silêncio."
      : "",
  ].join("\n");

  const html = layoutEmail({
    preheader: dificuldade
      ? `${imobiliaria} travou em alguma parte do teste.`
      : `${imobiliaria} respondeu a pesquisa do teste.`,
    conteudo: [
      etiqueta(dificuldade ? "Dificuldade no teste" : "Pesquisa do teste"),
      titulo(
        dificuldade
          ? "Alguém está travando durante o teste"
          : escolha === "ESTENDER"
            ? "Pediu mais tempo antes de decidir"
            : "Resposta da pesquisa do painel",
      ),
      paragrafo(
        dificuldade
          ? `A ${forte(imobiliaria)} disse, dentro do painel, que está com dificuldade. `
            + "O teste continua correndo: o contato precisa sair antes do vencimento."
          : `A ${forte(imobiliaria)} respondeu a pesquisa que aparece durante o teste.`,
      ),
      dados(linhas),
      ...(comentario
        ? [divisor(), etiqueta("O que ela escreveu"), citacao(comentario)]
        : []),
      ...(base ? [botao("Abrir o painel super-admin", `${String(base).replace(/\/+$/, "")}/admin`)] : []),
      divisor(),
      nota(`Aviso automático: sai só quando há dificuldade, comentário escrito ou pedido de mais prazo.`),
    ].join(""),
    rodape: "Aviso interno da plataforma Omnimob.",
  });

  return { subject, body, html };
}

/* Recuperação de senha.

   O texto evita prometer que a conta existe: quem pede a recuperação vê sempre
   a mesma resposta na tela, e o e-mail só chega para quem tem cadastro. Dizer
   aqui "sua conta está ativa" transformaria o e-mail no confirmador que a tela
   se recusou a ser. */
export function emailRecuperarSenha({ nome, link, imobiliaria }) {
  const subject = "Redefinir sua senha da Omnimob";

  const body = [
    `Olá, ${nome}.`,
    "",
    `Recebemos um pedido para redefinir a senha do seu acesso${imobiliaria ? ` na ${imobiliaria}` : ""}.`,
    "",
    "Abra o link abaixo para escolher uma nova senha:",
    link,
    "",
    "O link vale por 1 hora e só pode ser usado uma vez.",
    "Se não foi você quem pediu, ignore esta mensagem. Sua senha continua a mesma.",
  ].join("\n");

  const html = layoutEmail({
    preheader: "Escolha uma nova senha para o seu acesso.",
    conteudo: [
      etiqueta("Redefinir senha"),
      titulo("Escolha uma nova senha"),
      paragrafo(
        `Olá, ${forte(nome)}. Recebemos um pedido para redefinir a senha do seu acesso${
          imobiliaria ? ` na ${forte(imobiliaria)}` : ""
        }.`,
      ),
      botao("Criar nova senha", link),
      linkDeReserva(link),
      aviso(
        `Este link vale por ${forte("1 hora")} e só funciona uma vez. ` +
          "Se não foi você quem pediu, é só ignorar. Sua senha continua a mesma.",
      ),
    ].join(""),
  });

  return { subject, body, html };
}

/* Convite para operar a plataforma (super-admin).

   O MESMO mecanismo do link de redefinir senha: um JWT curto com a impressão
   digital da senha atual — que, numa conta recém-criada, é vazia. Definir a
   senha muda a impressão e o link morre sozinho. Sem tabela de convites, sem
   lixo para limpar. Vale 24 horas em vez de 1: quem é convidado não está
   esperando o e-mail na frente da tela, como quem acabou de pedir a
   recuperação. */
/* O convite de USUÁRIO de uma imobiliária: o administrador cadastrou a pessoa
   no painel e ela precisa criar a senha pelo link. Irmão do convite do
   super-admin, com o nome da imobiliária no lugar da plataforma. */
export function emailConviteUsuario({ nome, link, convidadoPor, imobiliaria, cargo }) {
  const subject = `Seu acesso ao painel da ${imobiliaria}`;

  const body = [
    `Olá, ${nome}.`,
    "",
    `${convidadoPor} criou um acesso para você no painel da ${imobiliaria}${cargo ? `, com o cargo ${cargo}` : ""}.`,
    "",
    "Abra o link abaixo para criar a sua senha e entrar:",
    link,
    "",
    "O link vale por 24 horas e só pode ser usado uma vez.",
    "Se você não esperava este convite, ignore esta mensagem.",
  ].join("\n");

  const html = layoutEmail({
    preheader: `Crie a sua senha para entrar no painel da ${imobiliaria}.`,
    conteudo: [
      etiqueta("Seu acesso"),
      titulo("Você foi convidado"),
      paragrafo(
        `Olá, ${forte(nome)}. ${forte(convidadoPor)} criou um acesso para você no painel da ${forte(imobiliaria)}${
          cargo ? `, com o cargo ${forte(cargo)}` : ""
        }.`,
      ),
      botao("Criar minha senha", link),
      linkDeReserva(link),
      aviso(
        `Este link vale por ${forte("24 horas")} e só funciona uma vez. ` +
          "Se você não esperava este convite, é só ignorar.",
      ),
    ].join(""),
  });

  return { subject, body, html };
}

export function emailConviteSuperAdmin({ nome, link, convidadoPor, cargo }) {
  const subject = "Seu acesso ao painel da Omnimob";

  const body = [
    `Olá, ${nome}.`,
    "",
    `${convidadoPor} criou um acesso para você no painel da plataforma Omnimob${cargo ? `, com o cargo ${cargo}` : ""}.`,
    "",
    "Abra o link abaixo para definir a sua senha e entrar:",
    link,
    "",
    "O link vale por 24 horas e só pode ser usado uma vez.",
    "Se você não esperava este convite, ignore esta mensagem.",
  ].join("\n");

  const html = layoutEmail({
    preheader: "Defina a sua senha para entrar no painel da plataforma.",
    conteudo: [
      etiqueta("Painel da plataforma"),
      titulo("Você foi convidado"),
      paragrafo(
        `Olá, ${forte(nome)}. ${forte(convidadoPor)} criou um acesso para você no painel da plataforma Omnimob${
          cargo ? `, com o cargo ${forte(cargo)}` : ""
        }.`,
      ),
      botao("Definir minha senha", link),
      linkDeReserva(link),
      aviso(
        `Este link vale por ${forte("24 horas")} e só funciona uma vez. ` +
          "Se você não esperava este convite, é só ignorar.",
      ),
    ].join(""),
  });

  return { subject, body, html };
}

/* O suporte respondeu um chamado.

   Traz o texto da resposta INTEIRO, e não só "há uma resposta": quem abriu o
   chamado costuma ler no celular, e um e-mail que obriga a entrar no painel
   para saber o que foi dito é um e-mail que fica para depois. O link leva à
   conversa, para responder. Um por resposta do suporte; anotação de sistema
   não avisa (ver `services/chamados.js`). */
/* `titulo` do chamado vira `assunto` aqui dentro: `titulo` é o helper de
   layout importado no topo, e sombreá-lo chamaria uma string como função. */
export function emailRespostaChamado({ nome, imobiliaria, numero, titulo: assunto, autor, texto, link }) {
  const subject = `Chamado #${numero}: ${assunto}`;

  const body = [
    `Olá, ${nome}.`,
    "",
    `${autor}, do suporte da Omnimob, respondeu o chamado #${numero} (${assunto})${imobiliaria ? ` da ${imobiliaria}` : ""}:`,
    "",
    texto,
    "",
    "Para responder, abra a conversa no painel:",
    link,
  ].join("\n");

  const html = layoutEmail({
    preheader: `${autor} respondeu: ${String(texto).slice(0, 90)}`,
    conteudo: [
      etiqueta(`Chamado #${numero}`),
      titulo(assunto),
      paragrafo(
        `Olá, ${forte(nome)}. ${forte(autor)}, do suporte da Omnimob, respondeu${
          imobiliaria ? ` o chamado da ${forte(imobiliaria)}` : ""
        }:`,
      ),
      citacao(texto),
      botao("Abrir a conversa", link),
      linkDeReserva(link),
      aviso("Responda pelo painel, e não a este e-mail: é lá que o suporte lê."),
    ].join(""),
  });

  return { subject, body, html };
}

// ─── 7b. Chamado interno — a equipe pedindo ao desenvolvimento ───────────────

/* Aberto pela equipe da Omnimob de dentro da conta de um cliente. Vai para o
   desenvolvimento, que não vive no painel de suporte. Os prints vão como LINK
   (são URLs do Cloudinary): é a primeira coisa que quem investiga abre, e o
   painel pode estar do outro lado de um login. */
const CATEGORIA_CHAMADO = {
  duvida: "Dúvida de uso",
  problema: "Algo não funciona",
  cobranca: "Plano e cobrança",
  sugestao: "Sugestão",
  outro: "Outro",
};

export function emailChamadoInterno({ numero, titulo: assunto, descricao, categoria, abertoPor, interno = true, imobiliaria, rota, prints = [], link }) {
  const tipo = interno ? "Chamado interno" : "Chamado";
  const subject = `[Omnimob · ${tipo}] #${numero}: ${String(assunto).slice(0, 90)} (${imobiliaria})`;
  const linhas = [
    { rotulo: "Aberto por", valor: abertoPor || "equipe" },
    { rotulo: "Cliente", valor: imobiliaria },
    { rotulo: "Tipo", valor: CATEGORIA_CHAMADO[categoria] || categoria },
    ...(rota ? [{ rotulo: "Tela", valor: rota, mono: true }] : []),
  ];

  const body = [
    `${tipo} #${numero}: ${assunto}`,
    "",
    ...linhas.map((l) => `${l.rotulo}: ${l.valor}`),
    "",
    "O que aconteceu:",
    descricao,
    ...(prints.length ? ["", "Imagens:", ...prints] : []),
    "",
    `Responder no painel: ${link}`,
  ].join("\n");

  const html = layoutEmail({
    preheader: `${abertoPor || "A equipe"} abriu um ${tipo.toLowerCase()}: ${String(descricao).slice(0, 90)}`,
    conteudo: [
      etiqueta(`${tipo} #${numero}`),
      titulo(assunto),
      dados(linhas),
      citacao(descricao),
      prints.length
        ? paragrafo(prints.map((u, i) => `<a href="${esc(u)}" style="color:${COR.roxo};">Imagem ${i + 1}</a>`).join(" &middot; "))
        : "",
      botao("Responder no painel", link),
    ].join(""),
  });

  return { subject, body, html };
}

// ─── 8. Relatório mensal da imobiliária ──────────────────────────────────────

/* Vai para quem assina Profissional ou Premium, no começo de cada mês, com o
   fechamento do mês anterior.

   Não é só informação: é o e-mail que faz o plano LEMBRAR de si. Uma assinatura
   que nunca escreve some da cabeça de quem paga, e some primeiro na hora de
   cortar custo. Por isso ele fecha com o caminho para o painel — a mensagem
   quer terminar dentro do produto, não nela mesma. */
export function emailRelatorioMensal({ imobiliaria, relatorio, base }) {
  const r = relatorio;
  const painel = `${String(base || "").replace(/\/+$/, "")}/`;
  const subject = `Omnimob · ${imobiliaria}: seu ${r.periodo.rotulo} em números`;

  const conversao = r.conversao === null ? "" : `${r.conversao.toLocaleString("pt-BR")}%`;
  const sinal = (v) => (v > 0 ? `+${v}` : String(v));
  const compara =
    r.variacaoVisitas === null
      ? "Primeiro mês com movimento registrado."
      : `${sinal(r.variacaoVisitas)}% de visitas em relação ao mês anterior.`;

  const body = [
    `${imobiliaria}, ${r.periodo.rotulo}`,
    "",
    `Visitas à vitrine: ${r.visitas}`,
    `Leads recebidos:   ${r.leads}`,
    `Vendas no mês:     ${r.vendas}`,
    `Imóveis ativos:    ${r.imoveisAtivos}`,
    conversao ? `Conversão:         ${conversao} das visitas viraram lead` : "",
    "",
    compara,
    "",
    r.destaques.length ? "Imóveis mais vistos:" : "",
    ...r.destaques.map((d, i) => `  ${i + 1}. ${d.title}${d.local ? ` (${d.local})` : ""}: ${d.visitas} visitas`),
    "",
    `Painel: ${painel}`,
  ]
    .filter((l) => l !== "")
    .join("\n");

  const html = layoutEmail({
    preheader: `${r.visitas} visitas e ${r.leads} leads em ${r.periodo.rotulo}.`,
    conteudo: [
      etiqueta("Relatório mensal"),
      titulo(`${imobiliaria} em ${r.periodo.rotulo}`),
      paragrafo(compara),
      dados(
        [
          { rotulo: "Visitas à vitrine", valor: String(r.visitas) },
          { rotulo: "Leads recebidos", valor: String(r.leads) },
          { rotulo: "Vendas no mês", valor: String(r.vendas) },
          { rotulo: "Imóveis ativos", valor: String(r.imoveisAtivos) },
          conversao ? { rotulo: "Visitas que viraram lead", valor: conversao } : null,
        ].filter(Boolean),
      ),
      r.destaques.length
        ? divisor() +
          paragrafo(forte("Imóveis mais vistos no mês")) +
          itens(
            r.destaques.map(
              (d) => `${d.title}${d.local ? `, ${d.local}` : ""}: ${d.visitas} visitas`,
            ),
          )
        : "",
      botao("Abrir o painel", painel),
    ].join(""),
    rodape: "Você recebe este resumo porque sua assinatura inclui relatório mensal.",
  });

  return { subject, body, html };
}

// ─── 11. O plano vence em breve ──────────────────────────────────────────────

/**
 * Aviso de vencimento, mandado ANTES de a conta cair.
 *
 * ── POR QUE ELE EXISTE ──
 * Enquanto tudo era cartão, ele não fazia falta: a assinatura renova sozinha, e
 * quem precisava saber de algo era só quem tinha o cartão recusado. Com o Pix,
 * NADA renova sozinho — Pix Automático não existe para nós —, então o cliente
 * precisa voltar e pagar de novo. No anual, uma vez por ano; no mensal, doze.
 * Sem este e-mail, o desfecho normal de um cliente satisfeito é a conta vencer
 * em silêncio e o painel fechar na cara dele.
 *
 * ── O TOM ──
 * Não é cobrança, é lembrete — e a diferença aparece na primeira linha. Quem
 * recebe isto está EM DIA e não fez nada de errado; tratar como inadimplente
 * quem ainda nem venceu é a forma mais rápida de transformar um lembrete em
 * motivo de cancelamento.
 *
 * @param {{ imobiliaria: string, dias: number, vence: Date, plano?: string,
 *           renovaSozinho?: boolean, base?: string }} args
 *        `renovaSozinho` muda a mensagem INTEIRA: quem paga no cartão só
 *        precisa conferir se o cartão continua válido; quem paga no Pix precisa
 *        entrar e gerar o código. Mandar o texto do Pix para quem tem cartão
 *        faria a pessoa achar que a assinatura dela parou de funcionar.
 */
export function emailVencimentoProximo({ imobiliaria, dias, vence, plano, renovaSozinho = false, base = "" }) {
  const raiz = String(base || "").replace(/\/+$/, "");
  const quando = dias <= 0 ? "hoje" : dias === 1 ? "amanhã" : `em ${dias} dias`;
  /* O FUSO é obrigatório aqui. Sem ele a data sai no fuso do SERVIDOR, que em
     produção é UTC — e um vencimento às 21h de Brasília seria impresso como o
     dia seguinte, contradizendo a contagem de dias que decidiu mandar este
     e-mail (`diasAte`, em `avisoVencimento.js`, conta em São Paulo). O cliente
     leria "vence em 7 dias" ao lado de uma data que fica a 8. */
  const data = vence
    ? new Date(vence).toLocaleDateString("pt-BR", {
        timeZone: "America/Sao_Paulo",
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
    : "";
  const nomePlano = NOME_PLANO[plano] || plano || "";

  const subject = renovaSozinho
    ? `A assinatura da ${imobiliaria} renova ${quando}`
    : `O plano da ${imobiliaria} vence ${quando}`;

  const acao = renovaSozinho
    ? [
        "Não precisa fazer nada: a cobrança é automática, no cartão cadastrado.",
        "Se o cartão mudou de número ou está perto de expirar, vale conferir antes: é o motivo mais comum de uma renovação falhar.",
      ]
    : [
        "Seu plano não renova sozinho: para continuar, é preciso entrar no painel e gerar um Pix.",
        "Leva menos de um minuto, e o acesso continua sem interrupção nenhuma.",
      ];

  const body = [
    `O plano ${nomePlano ? `${nomePlano} ` : ""}da ${imobiliaria} vence ${quando}${data ? ` (${data})` : ""}.`,
    "",
    ...acao,
    "",
    raiz ? `Cobrança: ${raiz}${CAMINHO_COBRANCA}` : "",
    "",
    "Se algo mudou por aí (plano, forma de pagamento, dados da nota), é só responder este e-mail.",
  ]
    .filter((l) => l !== undefined)
    .join("\n");

  const html = layoutEmail({
    cena: "entardecer",
    preheader: renovaSozinho
      ? `Renovação automática ${quando}. Só confira o cartão.`
      : `Vence ${quando}, e não renova sozinho.`,
    conteudo: [
      etiqueta(renovaSozinho ? "Renovação próxima" : "Vencimento próximo"),
      titulo(
        renovaSozinho
          ? `Sua assinatura renova ${quando}`
          : `Seu plano vence ${quando}`,
      ),
      paragrafo(
        `O plano ${nomePlano ? `${forte(nomePlano)} ` : ""}da ${forte(imobiliaria)} vence ` +
          `${esc(quando)}${data ? `, ${esc(data)}` : ""}.`,
      ),
      renovaSozinho
        ? aviso(
            "Não precisa fazer nada: a cobrança sai sozinha no cartão cadastrado. " +
              "Só vale conferir se ele não mudou de número nem está perto de expirar.",
          )
        : aviso(
            "Seu plano não renova sozinho. " +
              "Para continuar, entre no painel e gere um Pix. Leva menos de um minuto, e o acesso segue sem interrupção.",
            { atencao: true },
          ),
      raiz
        ? botao(
            renovaSozinho ? "Conferir minha assinatura" : "Gerar meu Pix agora",
            `${raiz}${CAMINHO_COBRANCA}`,
          )
        : "",
      paragrafo(
        "Se algo mudou por aí (plano, forma de pagamento, dados da nota), é só responder este e-mail.",
      ),
      raiz ? linkDeReserva(`${raiz}${CAMINHO_COBRANCA}`) : "",
    ],
  });

  return { subject, body, html };
}

/* ── Lead novo ────────────────────────────────────────────────────────────────
   Sai na hora em que o contato chega (`avisoDeLeadPorEmail.js`). O texto vem de
   um visitante: o layout escapa, e o assunto perde as quebras de linha. */
export function emailLeadNovo({ imobiliaria, nome, telefone, email, mensagem, imovel, responsavel, base = "" }) {
  const raiz = String(base || "").replace(/\/+$/, "");
  const link = raiz ? `${raiz}/relatorios?ver=leads` : "";
  const quem = String(nome || "").replace(/\s+/g, " ").trim().slice(0, 80) || "Alguém";
  const subject = `Lead novo: ${quem}${imovel ? `, ${imovel.replace(/\s+/g, " ").slice(0, 80)}` : ""}`;

  // DDD + número, com ou sem o 55 na frente; outro formato fica sem o botão.
  const digitos = String(telefone || "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  const whatsapp = /^\d{10,11}$/.test(digitos) ? `https://wa.me/55${digitos}` : "";

  const linhas = [
    { rotulo: "Nome", valor: nome },
    { rotulo: "Telefone", valor: telefone, mono: true },
    { rotulo: "E-mail", valor: email, mono: true },
    { rotulo: "Imóvel", valor: imovel },
    { rotulo: "Mensagem", valor: mensagem },
    { rotulo: "Responsável", valor: responsavel || "Ninguém ainda" },
  ].filter((l) => l.valor);

  const body = [
    `Chegou um lead novo na ${imobiliaria}.`,
    "",
    ...linhas.map((l) => `${l.rotulo}: ${l.valor}`),
    "",
    whatsapp ? `Chamar no WhatsApp: ${whatsapp}` : "",
    link ? `Ver os leads: ${link}` : "",
  ].join("\n").trim();

  const html = layoutEmail({
    preheader: `${quem} quer falar com a ${imobiliaria}.`,
    conteudo: [
      etiqueta("Lead novo"),
      titulo("Tem alguém esperando o seu contato"),
      paragrafo(`Chegou um lead novo na ${forte(imobiliaria)}.`),
      dados(linhas),
      whatsapp ? botao("Chamar no WhatsApp", whatsapp) : "",
      // Um dourado só: sem WhatsApp, este é o principal.
      link ? botao("Ver os leads", link, { vazado: Boolean(whatsapp) }) : "",
    ].join(""),
  });

  return { subject, body, html };
}

/* ── Leads parados ────────────────────────────────────────────────────────────
   Um e-mail por imobiliária, com a lista de quem está esquecido. Vai para o
   e-mail da casa e para os corretores responsáveis — ver `leadsParados.js`.
   O link leva à lista já FILTRADA por parados: quem abre o e-mail quer agir,
   não procurar. */
const CAMINHO_LEADS_PARADOS = "/relatorios?ver=leads&parados=1";

export function emailLeadsParados({ imobiliaria, horas, leads, base = "" }) {
  const raiz = String(base || "").replace(/\/+$/, "");
  const n = leads.length;
  const plural = n === 1 ? "lead está parado" : "leads estão parados";
  const prazo = horas >= 48 && horas % 24 === 0 ? `${horas / 24} dias` : `${horas} horas`;

  const subject = n === 1
    ? `1 lead sem atendimento há mais de ${prazo}, ${imobiliaria}`
    : `${n} leads sem atendimento há mais de ${prazo}, ${imobiliaria}`;

  const descreve = (l) => {
    const desde = l.horas >= 48 ? `há ${Math.floor(l.horas / 24)} dias` : `há ${l.horas}h`;
    return [
      l.nome,
      l.contato ? `(${l.contato})` : "",
      l.imovel ? `· ${l.imovel}` : "",
      l.responsavel ? `· ${l.responsavel}` : "· sem responsável",
      `· parado ${desde}`,
    ].filter(Boolean).join(" ");
  };

  const body = [
    `${n} ${plural} na ${imobiliaria}: ninguém registrou contato, nota nem mudança de estágio há mais de ${prazo}.`,
    "",
    ...leads.map((l) => `• ${descreve(l)}`),
    "",
    raiz ? `Ver os leads parados: ${raiz}${CAMINHO_LEADS_PARADOS}` : "",
    "",
    "Este aviso sai uma vez por lead. Se alguém mexer nele e ele parar de novo, você recebe outro.",
    `O prazo de ${prazo} é ajustável em Configurações.`,
  ]
    .filter((l) => l !== undefined)
    .join("\n");

  const html = layoutEmail({
    cena: "entardecer",
    preheader: `${n} ${plural} há mais de ${prazo}.`,
    conteudo: [
      etiqueta("Leads parados"),
      titulo(n === 1 ? "Um lead está esperando" : `${n} leads estão esperando`),
      paragrafo(
        `Na ${forte(imobiliaria)}, ninguém registrou contato, nota nem mudança de estágio ` +
          `nestes leads há mais de ${forte(prazo)}.`,
      ),
      dados(leads.map((l) => ({
        rotulo: l.horas >= 48 ? `${Math.floor(l.horas / 24)} dias` : `${l.horas}h`,
        valor: descreve(l).replace(/· parado .*$/, "").trim(),
      }))),
      raiz ? botao("Ver os leads parados", `${raiz}${CAMINHO_LEADS_PARADOS}`) : "",
      paragrafo(
        "Este aviso sai uma vez por lead: se alguém mexer nele e ele parar de novo, você recebe outro. " +
          `O prazo de ${esc(prazo)} é ajustável em Configurações.`,
      ),
      raiz ? linkDeReserva(`${raiz}${CAMINHO_LEADS_PARADOS}`) : "",
    ],
  });

  return { subject, body, html };
}

/**
 * As Novidades da semana, por e-mail (`services/novidades.js`). Cada pessoa
 * recebe só os títulos que ela alcança — o mesmo corte da apresentação — e o
 * botão abre a apresentação inteira dentro do painel.
 */
/* O relatório que a própria pessoa agendou. As primeiras linhas no corpo; o
   resto no painel, porque planilha de mil linhas não é e-mail. */
const LINHAS_NO_EMAIL = 30;
export function emailRelatorioAgendado({ nome, imobiliaria, relatorio, periodo, base = "" }) {
  const br = (d) => d.split("-").reverse().join("/");
  const quando = periodo.de === periodo.ate ? br(periodo.de) : `${br(periodo.de)} a ${br(periodo.ate)}`;
  const { colunas, linhas } = relatorio;
  const mostradas = linhas.slice(0, LINHAS_NO_EMAIL).map((l) => l.map((v, i) => formatarCelula(v, colunas[i].tipo).slice(0, 120)));
  const sobra = linhas.length - mostradas.length;
  const link = base ? `${base.replace(/\/+$/, "")}/relatorios` : "";
  const vazio = "Nada aconteceu neste período.";
  const mais = sobra > 0 ? `Mais ${sobra.toLocaleString("pt-BR")} linha(s) no painel.` : "";
  const cel = (t, tag) => `<${tag} align="left" style="padding:7px 9px;border-bottom:1px solid ${COR.linha};font-family:Arial,sans-serif;font-size:13px;color:${tag === "th" ? COR.apagado : COR.forte};">${esc(t)}</${tag}>`;
  const tabela = `<div style="overflow-x:auto;margin:0 0 20px;"><table cellpadding="0" cellspacing="0" border="0" width="100%"><tr>${colunas.map((c) => cel(c.titulo, "th")).join("")}</tr>${mostradas.map((l) => `<tr>${l.map((v) => cel(v, "td")).join("")}</tr>`).join("")}</table></div>`;
  return {
    subject: `${relatorio.titulo}: ${quando} (${imobiliaria})`,
    body: [`Olá, ${nome}.`, `${relatorio.titulo} da ${imobiliaria}, ${quando}.`, "", ...(mostradas.length ? [colunas.map((c) => c.titulo).join(" | "), ...mostradas.map((l) => l.join(" | "))] : [vazio]), mais, "", link, "Para parar de receber, cancele em Relatórios."].join("\n"),
    html: layoutEmail({
      preheader: `${linhas.length} linha(s), ${quando}.`,
      conteudo: [
        etiqueta("Relatório agendado"), titulo(relatorio.titulo),
        paragrafo(`Olá, ${esc(nome)}. Estes são os dados da ${forte(imobiliaria)} de ${forte(quando)}.`),
        mostradas.length ? tabela : paragrafo(vazio),
        mais ? paragrafo(mais) : "",
        link ? botao("Abrir no painel", link) : "",
        nota("Para parar de receber, cancele em Relatórios."),
      ],
    }),
  };
}

export function emailNovidades({ nome, titulo: tituloDaSemana, versao, itens: lista, link }) {
  const subject = `${tituloDaSemana}: o que mudou na Omnimob`;
  const body = [
    `Olá, ${nome}.`,
    "",
    `${tituloDaSemana}${versao ? ` (versão ${versao})` : ""}:`,
    "",
    ...lista.map((i) => `• ${i.titulo}: ${i.onde}`),
    "",
    `Veja a apresentação com o passo a passo de cada uma: ${link}`,
  ].join("\n");

  const html = layoutEmail({
    preheader: `${lista.length} ${lista.length === 1 ? "novidade" : "novidades"} no seu painel.`,
    conteudo: [
      etiqueta(`Novidades${versao ? ` · versão ${versao}` : ""}`),
      titulo(tituloDaSemana),
      paragrafo(`Olá, ${forte(nome)}. Isto é o que mudou no painel para você:`),
      dados(lista.map((i) => ({ rotulo: i.rotulo, valor: `${i.titulo}: ${i.onde}` }))),
      botao("Ver a apresentação", link),
      linkDeReserva(link),
    ],
  });

  return { subject, body, html };
}

/* ════════════════════════════════════════════════════════════════════════════
   Os avisos automáticos. Quem decide a hora: `emailsAgendados.js` (o que depende
   do relógio) e `avisosPorEmail.js` (o que acontece na hora de um evento).
   ════════════════════════════════════════════════════════════════════════════ */

const FUSO = "America/Sao_Paulo";
const semBarra = (base) => String(base || "").replace(/\/+$/, "");
const reais = (v) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataPorExtenso = (d) => new Date(d).toLocaleDateString("pt-BR", { timeZone: FUSO, day: "2-digit", month: "long", year: "numeric" });
const horaDe = (d) => new Date(d).toLocaleTimeString("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" });
const emQuantosDias = (dias) => (dias <= 0 ? "hoje" : dias === 1 ? "amanhã" : `em ${dias} dias`);

/* Assunto de e-mail é uma linha só, e estes trazem texto digitado por alguém. */
const umaLinha = (texto, max = 80) => String(texto || "").replace(/\s+/g, " ").trim().slice(0, max);

/** O corpo em texto puro: parágrafos, os pares e, no fim, o link. */
const emTexto = (...partes) => partes.flat().filter((p) => p !== null && p !== undefined && p !== false).join("\n");
const pares = (linhas) => linhas.map((l) => `${l.rotulo}: ${l.valor}`);

/** Três dias antes de o teste acabar. Um só: o painel já mostra a contagem. */
export function emailTesteAcabando({ imobiliaria, dias, vence, imoveis = 0, diasGuardados, base = "" }) {
  const quando = emQuantosDias(dias);
  const link = `${semBarra(base)}/configuracoes?ver=cobranca`;
  const montado = imoveis ? `${imoveis === 1 ? "O imóvel que você cadastrou continua" : `Os ${imoveis} imóveis que você cadastrou continuam`} no lugar, com a vitrine e os contatos.` : "Tudo que você montou continua no lugar.";
  const depois = `Se preferir não contratar, não há nada a cancelar. O acesso fecha na data, e guardamos os seus dados por mais ${diasGuardados} dias.`;
  return {
    subject: `O teste da ${umaLinha(imobiliaria)} termina ${quando}`,
    body: emTexto(`O teste da ${imobiliaria} termina ${quando} (${dataPorExtenso(vence)}).`, "", `Para continuar, escolha um plano. ${montado}`, link, "", depois),
    html: layoutEmail({
      cena: "entardecer",
      preheader: "Escolha um plano para continuar de onde parou.",
      conteudo: [
        etiqueta("Fim do teste"),
        titulo(`Seu teste termina ${quando}`),
        paragrafo(`O teste da ${forte(imobiliaria)} vai até ${forte(dataPorExtenso(vence))}. Para continuar, é só escolher um plano. ${montado}`),
        botao("Ver os planos", link),
        aviso(esc(depois)),
      ],
    }),
  };
}

/** Dois dias de teste e nenhum imóvel: quem travou no começo não volta sozinho. */
export function emailPrimeiroImovel({ imobiliaria, base = "", urlVitrine }) {
  const link = `${semBarra(base)}/imoveis/novo`;
  const passos = ["Título, preço e endereço", "As fotos, do celular ou do computador", "Salvar como ativo: ele aparece na vitrine na hora"];
  return {
    subject: `Falta o primeiro imóvel da ${umaLinha(imobiliaria)}`,
    body: emTexto(`A vitrine da ${imobiliaria} já está no ar, mas ainda vazia.`, "", "Para o primeiro anúncio, você só precisa de:", ...passos.map((p) => `- ${p}`), "", `Cadastrar: ${link}`, urlVitrine ? `Sua vitrine: ${urlVitrine}` : null, "", "Já tem os imóveis em outro sistema? Dá para importar tudo de uma vez, em Imóveis."),
    html: layoutEmail({
      cena: "manha",
      preheader: "A sua vitrine está no ar, esperando o primeiro anúncio.",
      conteudo: [
        etiqueta("Primeiros passos"),
        titulo("Vamos pôr o primeiro imóvel na vitrine?"),
        paragrafo(`A vitrine da ${forte(imobiliaria)} já está no ar, mas ainda vazia. Para o primeiro anúncio, você só precisa de:`),
        itens(passos),
        botao("Cadastrar um imóvel", link),
        urlVitrine ? botao("Ver minha vitrine", urlVitrine, { vazado: true }) : "",
        nota("Já tem os imóveis em outro sistema? Dá para importar tudo de uma vez, em Imóveis."),
      ],
    }),
  };
}

/** O plano que não renova sozinho venceu, e o acesso ainda vale por alguns dias. */
export function emailPlanoVencido({ imobiliaria, vence, acessoAte, base = "" }) {
  const link = `${semBarra(base)}${CAMINHO_COBRANCA}`;
  const ate = dataPorExtenso(acessoAte);
  return {
    subject: `O plano da ${umaLinha(imobiliaria)} venceu: o acesso vai até ${ate}`,
    body: emTexto(`O plano da ${imobiliaria} venceu em ${dataPorExtenso(vence)}. Ele não renova sozinho.`, "", `O acesso continua normal até ${ate}. Depois disso, sem o pagamento, o painel é suspenso. Nada é apagado nesse momento.`, "", `Para continuar, gere um Pix em Cobrança e pagamentos: ${link}`, "", "Se você já pagou, desconsidere."),
    html: layoutEmail({
      cena: "entardecer",
      preheader: `O acesso continua até ${ate}.`,
      conteudo: [
        etiqueta("Plano vencido"),
        titulo("Seu plano venceu, e o acesso continua por alguns dias"),
        paragrafo(`O plano da ${forte(imobiliaria)} venceu em ${forte(dataPorExtenso(vence))}. Ele não renova sozinho: para continuar, é preciso gerar um Pix.`),
        aviso(`O acesso continua normal até ${forte(ate)}. Depois disso, sem o pagamento, o painel é suspenso. Nada é apagado nesse momento.`, { atencao: true }),
        botao("Gerar meu Pix agora", link),
        nota("Leva menos de um minuto. Se você já pagou, desconsidere este e-mail."),
      ],
    }),
  };
}

/** A última semana antes de a faxina apagar a conta. Depois disto não há volta. */
export function emailUltimoAviso({ imobiliaria, dias, removidoEm, base = "" }) {
  const link = `${semBarra(base)}/login`;
  const data = dataPorExtenso(removidoEm);
  return {
    subject: `Último aviso: os dados da ${umaLinha(imobiliaria)} serão apagados ${emQuantosDias(dias)}`,
    body: emTexto(`O acesso da ${imobiliaria} está suspenso, e os dados serão apagados a partir de ${data}.`, "", "Isso inclui imóveis, fotos, clientes, contatos e a vitrine. Depois de apagados, não há como recuperar.", "", `Para manter tudo, entre com o seu login de sempre e escolha um plano: ${link}`, "", "Se não quiser continuar, não precisa fazer nada. Este é o último aviso."),
    html: layoutEmail({
      cena: "entardecer",
      preheader: `A partir de ${data}, não há como recuperar.`,
      conteudo: [
        etiqueta("Último aviso"),
        titulo(`Seus dados serão apagados ${emQuantosDias(dias)}`),
        paragrafo(`O acesso da ${forte(imobiliaria)} está suspenso. A partir de ${forte(data)}, apagamos imóveis, fotos, clientes, contatos e a vitrine.`),
        aviso("Depois de apagados, não há como recuperar.", { atencao: true }),
        botao("Manter meus dados", link),
        nota("Entre com o seu login de sempre e escolha um plano: tudo volta como estava. Se não quiser continuar, não precisa fazer nada."),
      ],
    }),
  };
}

const TIPO_DE_COMPROMISSO = { VISITA: "Visita", REUNIAO: "Reunião", VISTORIA: "Vistoria", OUTRO: "Compromisso" };
const comQuem = (c) => [c.cliente?.nome || c.lead?.name, c.property?.title, c.property?.address].filter(Boolean).join(", ");

/** De manhã, para quem tem compromisso no dia. */
export function emailAgendaDoDia({ nome, imobiliaria, compromissos, base = "" }) {
  const link = `${semBarra(base)}/agenda`;
  const n = compromissos.length;
  const linhas = compromissos.map((c) => ({
    rotulo: `${horaDe(c.inicio)} às ${horaDe(c.fim)}`,
    valor: [`${TIPO_DE_COMPROMISSO[c.tipo] || "Compromisso"}: ${c.titulo}`, comQuem(c)].filter(Boolean).join(". "),
  }));
  const resumo = n === 1 ? "1 compromisso hoje" : `${n} compromissos hoje`;
  return {
    subject: `${resumo}, a partir das ${horaDe(compromissos[0].inicio)}`,
    body: emTexto(`Bom dia, ${nome}. Você tem ${resumo} na ${imobiliaria}:`, "", ...pares(linhas), "", `Abrir a agenda: ${link}`),
    html: layoutEmail({
      cena: "manha",
      preheader: linhas.map((l) => `${l.rotulo} ${l.valor}`).join(" · ").slice(0, 140),
      conteudo: [
        etiqueta("Agenda do dia"),
        titulo(`Você tem ${resumo}`),
        paragrafo(`Bom dia, ${forte(nome)}. Este é o seu dia na ${forte(imobiliaria)}:`),
        dados(linhas),
        botao("Abrir a agenda", link),
      ],
      rodape: "Você recebe este resumo só nos dias em que tem compromisso.",
    }),
  };
}

/** Alguém marcou um compromisso na agenda de OUTRA pessoa. */
export function emailCompromissoMarcado({ nome, quem, compromisso: c, base = "" }) {
  const link = `${semBarra(base)}/agenda`;
  const dia = new Date(c.inicio).toLocaleDateString("pt-BR", { timeZone: FUSO, weekday: "long", day: "2-digit", month: "long" });
  const linhas = [
    { rotulo: "Quando", valor: `${dia}, das ${horaDe(c.inicio)} às ${horaDe(c.fim)}` },
    { rotulo: "O quê", valor: `${TIPO_DE_COMPROMISSO[c.tipo] || "Compromisso"}: ${c.titulo}` },
    { rotulo: "Com", valor: c.cliente?.nome || c.lead?.name },
    { rotulo: "Imóvel", valor: [c.property?.title, c.property?.address].filter(Boolean).join(", ") },
    { rotulo: "Observação", valor: c.observacao },
  ].filter((l) => l.valor);
  return {
    subject: `Na sua agenda: ${umaLinha(c.titulo)}, ${dia}`,
    body: emTexto(`Olá, ${nome}. ${quem} marcou um compromisso para você:`, "", ...pares(linhas), "", `Abrir a agenda: ${link}`),
    html: layoutEmail({
      preheader: `${dia}, às ${horaDe(c.inicio)}.`,
      conteudo: [
        etiqueta("Agenda"),
        titulo("Marcaram um compromisso para você"),
        paragrafo(`Olá, ${forte(nome)}. ${forte(quem)} colocou este compromisso na sua agenda:`),
        dados(linhas),
        botao("Abrir a agenda", link),
      ],
    }),
  };
}

const CONTAS_NO_EMAIL = 15;

/** Segunda de manhã: o que está vencido e o que vence até domingo. */
export function emailContasDaSemana({ imobiliaria, contas, hoje, totais, base = "" }) {
  const link = `${semBarra(base)}/financeiro`;
  const diaMes = (d) => new Date(d).toLocaleDateString("pt-BR", { timeZone: "UTC", day: "2-digit", month: "2-digit" });
  const vencidas = contas.filter((c) => c.vencimento.toISOString().slice(0, 10) < hoje).length;
  const linhas = contas.slice(0, CONTAS_NO_EMAIL).map((c) => ({
    rotulo: `${c.vencimento.toISOString().slice(0, 10) < hoje ? "Venceu" : "Vence"} ${diaMes(c.vencimento)}`,
    valor: `${c.tipo === "PAGAR" ? "Pagar" : "Receber"} ${reais(c.valor)}: ${c.descricao}`,
  }));
  const sobra = contas.length - linhas.length;
  const mais = sobra > 0 ? `E mais ${sobra} no painel.` : null;
  const resumo = [{ rotulo: "A pagar", valor: reais(totais.PAGAR) }, { rotulo: "A receber", valor: reais(totais.RECEBER) }];
  const atraso = vencidas ? (vencidas === 1 ? "1 conta já venceu." : `${vencidas} contas já venceram.`) : null;
  return {
    subject: `Contas da semana: ${reais(totais.PAGAR)} a pagar, ${reais(totais.RECEBER)} a receber`,
    body: emTexto(`As contas em aberto da ${imobiliaria} até domingo:`, "", ...pares(resumo), atraso, "", ...pares(linhas), mais, "", `Abrir o financeiro: ${link}`),
    html: layoutEmail({
      cena: "manha",
      preheader: atraso || "O que vence até domingo.",
      conteudo: [
        etiqueta("Financeiro"),
        titulo("As contas desta semana"),
        paragrafo(`O que está em aberto na ${forte(imobiliaria)} até domingo:`),
        dados(resumo),
        atraso ? aviso(forte(atraso), { atencao: true }) : "",
        dados(linhas),
        mais ? nota(mais) : "",
        botao("Abrir o financeiro", link),
      ],
      rodape: "Vai para quem cuida do financeiro, nas segundas em que há conta em aberto.",
    }),
  };
}

const MEIO_DE_PAGAMENTO = { pix: "Pix", boleto: "Boleto", cartao: "Cartão" };

/** O comprovante de cada pagamento do plano. */
export function emailPagamentoRecebido({ imobiliaria, valor, meio, plano, periodo, cobreAte, reciboUrl, base = "" }) {
  const link = `${semBarra(base)}${CAMINHO_COBRANCA}`;
  const linhas = [
    { rotulo: "Valor", valor: reais(valor) },
    { rotulo: "Forma", valor: MEIO_DE_PAGAMENTO[meio] },
    { rotulo: "Plano", valor: plano ? `${NOME_PLANO[plano] || plano}${periodo ? `, ${periodo === "anual" ? "anual" : "mensal"}` : ""}` : null },
    { rotulo: "Pago até", valor: cobreAte ? dataPorExtenso(cobreAte) : null },
  ].filter((l) => l.valor);
  return {
    subject: `Pagamento recebido: ${reais(valor)} (${umaLinha(imobiliaria)})`,
    body: emTexto(`Recebemos o pagamento da ${imobiliaria}. Obrigado!`, "", ...pares(linhas), "", reciboUrl ? `Recibo: ${reciboUrl}` : null, `Todos os pagamentos: ${link}`),
    html: layoutEmail({
      cena: "manha",
      preheader: `${reais(valor)}. O plano está em dia.`,
      conteudo: [
        etiqueta("Pagamento"),
        titulo("Recebemos o seu pagamento"),
        paragrafo(`O plano da ${forte(imobiliaria)} está em dia. Obrigado!`),
        dados(linhas),
        reciboUrl ? botao("Ver o recibo", reciboUrl) : "",
        botao("Ver todos os pagamentos", link, { vazado: Boolean(reciboUrl) }),
      ],
    }),
  };
}

/** A cobrança automática foi recusada. */
export function emailPagamentoRecusado({ imobiliaria, valor, base = "" }) {
  const link = `${semBarra(base)}${CAMINHO_COBRANCA}`;
  const quanto = Number(valor) > 0 ? ` de ${reais(valor)}` : "";
  return {
    subject: `A cobrança do plano da ${umaLinha(imobiliaria)} não passou`,
    body: emTexto(`Tentamos fazer a cobrança${quanto} do plano da ${imobiliaria}, e ela foi recusada.`, "", "O mais comum é cartão vencido, trocado ou sem limite. Vale conferir com o banco.", "", `Resolva em Cobrança e pagamentos: ${link}`, "", "Sem o pagamento, o acesso ao painel pode ser suspenso. Se você já resolveu, desconsidere."),
    html: layoutEmail({
      cena: "entardecer",
      preheader: "Vale conferir o cartão para o acesso não parar.",
      conteudo: [
        etiqueta("Pagamento"),
        titulo("A cobrança do seu plano não passou"),
        paragrafo(`Tentamos fazer a cobrança${esc(quanto)} do plano da ${forte(imobiliaria)}, e ela foi recusada. O mais comum é cartão vencido, trocado ou sem limite.`),
        botao("Resolver o pagamento", link),
        aviso("Sem o pagamento, o acesso ao painel pode ser suspenso. Se você já resolveu, desconsidere este e-mail.", { atencao: true }),
      ],
    }),
  };
}

/** Quem cancelou precisa disto por escrito. */
export function emailCancelamento({ imobiliaria, validoAte, base = "" }) {
  const data = validoAte ? dataPorExtenso(validoAte) : "o fim do período já pago";
  const link = `${semBarra(base)}/suporte`;
  return {
    subject: `Assinatura cancelada: ${umaLinha(imobiliaria)}`,
    body: emTexto(`O cancelamento da assinatura da ${imobiliaria} está confirmado. Não haverá novas cobranças.`, "", `Você continua usando tudo até ${data}. Depois disso, o painel e a vitrine saem do ar.`, "", "Antes dessa data, vale baixar uma cópia dos seus dados em Configurações.", "", `Mudou de ideia, ou não foi você? Fale com a gente: ${link}`),
    html: layoutEmail({
      cena: "entardecer",
      preheader: `Você usa tudo até ${data}, sem novas cobranças.`,
      conteudo: [
        etiqueta("Assinatura"),
        titulo("Cancelamento confirmado"),
        paragrafo(`A assinatura da ${forte(imobiliaria)} foi cancelada, e não haverá novas cobranças. Você continua usando tudo até ${forte(data)}.`),
        aviso("Depois disso, o painel e a vitrine saem do ar. Antes dessa data, vale baixar uma cópia dos seus dados em Configurações.", { atencao: true }),
        botao("Falar com a gente", link, { vazado: true }),
        nota("Mudou de ideia, ou não foi você quem cancelou? Abra um chamado."),
      ],
    }),
  };
}

/** Aviso de segurança: a senha mudou. */
export function emailSenhaAlterada({ nome, imobiliaria, quando = new Date(), base = "" }) {
  const link = `${semBarra(base)}/recuperar-senha`;
  const em = `${dataPorExtenso(quando)}, às ${horaDe(quando)}`;
  return {
    subject: "A sua senha da Omnimob foi alterada",
    body: emTexto(`Olá, ${nome}.`, "", `A senha do seu acesso${imobiliaria ? ` na ${imobiliaria}` : ""} foi alterada em ${em}.`, "", "Se foi você, não precisa fazer nada.", `Se não foi, escolha outra senha agora: ${link}`, "Avise também o administrador da sua imobiliária."),
    html: layoutEmail({
      preheader: "Se foi você, não precisa fazer nada.",
      conteudo: [
        etiqueta("Segurança"),
        titulo("A sua senha foi alterada"),
        paragrafo(`Olá, ${forte(nome)}. A senha do seu acesso${imobiliaria ? ` na ${forte(imobiliaria)}` : ""} foi alterada em ${forte(em)}. Se foi você, não precisa fazer nada.`),
        aviso("Se não foi você, escolha outra senha agora e avise o administrador da sua imobiliária.", { atencao: true }),
        botao("Não fui eu", link, { vazado: true }),
      ],
    }),
  };
}

/** Um lead que já existia mudou de dono. */
export function emailLeadRepassado({ nome, quem, lead, imovel, base = "" }) {
  const link = `${semBarra(base)}/relatorios?ver=leads`;
  const deQuem = umaLinha(lead.name) || "Um contato";
  const linhas = [
    { rotulo: "Nome", valor: lead.name },
    { rotulo: "Telefone", valor: lead.phone, mono: true },
    { rotulo: "E-mail", valor: lead.email, mono: true },
    { rotulo: "Imóvel", valor: imovel },
    { rotulo: "Mensagem", valor: lead.message },
  ].filter((l) => l.valor);
  return {
    subject: `Agora é com você: ${deQuem}${imovel ? `, ${umaLinha(imovel)}` : ""}`,
    body: emTexto(`Olá, ${nome}. ${quem} passou um lead para você:`, "", ...pares(linhas), "", `Ver os leads: ${link}`),
    html: layoutEmail({
      preheader: `${quem} passou este contato para você.`,
      conteudo: [
        etiqueta("Lead"),
        titulo("Este lead agora é seu"),
        paragrafo(`Olá, ${forte(nome)}. ${forte(quem)} passou este contato para você:`),
        dados(linhas),
        botao("Ver os leads", link),
      ],
    }),
  };
}

/** O aviso técnico de `avisoDeErro.js`, para a equipe. */
export function emailErro({ origem, mensagem, linhas, pilha }) {
  const onde = origem === "navegador" ? "no navegador" : "no servidor";
  return {
    subject: `[Omnimob] Erro ${onde}: ${umaLinha(mensagem)}`,
    body: emTexto(...pares(linhas), "", mensagem, "", pilha),
    html: layoutEmail({
      preheader: umaLinha(mensagem, 140),
      conteudo: [
        etiqueta(`Erro ${onde}`),
        titulo(umaLinha(mensagem, 160) || "Erro sem mensagem"),
        dados(linhas),
        `<pre style="margin:0 0 22px;padding:16px 18px;border-radius:12px;background:${COR.superficie2};color:${COR.forte};font-family:Consolas,Menlo,monospace;font-size:12px;line-height:1.55;white-space:pre-wrap;word-break:break-word;">${esc(pilha)}</pre>`,
      ],
      rodape: "Aviso interno da plataforma Omnimob.",
    }),
  };
}
