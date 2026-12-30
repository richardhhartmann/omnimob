import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, X } from "@phosphor-icons/react";
import { api } from "../api";
import { enderecoVisivel } from "../utils/enderecoVitrine";
import { formatPhone } from "../utils/masks";
import { planoLiberaDominio } from "../utils/planos";
import { Omniflow } from "./landing/Escrita.jsx";
import { ToggleDoFlow } from "./ToggleDoFlow.jsx";
import { provedorDoEmail } from "../utils/provedorEmail";
import { slugify, motivoLocal, MOTIVO_SLUG } from "../utils/slug";
import { useDialogo } from "./landing/dialogo.js";
import { Loja } from "./landing/Loja.jsx";
import { LojaCheia, LojaNova } from "./landing/Perfis.jsx";
import "./landing/modais.css";

/* ────────────────────────────────────────────────────────────────────────────
   Teste grátis com auto-atendimento — a ÚNICA porta de entrada da landing.

   Não existe mais "assinar sem testar": quem quer a Omnimob testa primeiro, e
   assina de dentro do painel. Isso simplifica a promessa da página (um botão,
   um caminho) e tira do ar o fluxo em que alguém digitava o cartão antes de
   ver o produto.

   O ambiente NÃO nasce aqui: este passo só dispara um link de confirmação por
   e-mail. O tenant é criado quando a pessoa abre esse link (TrialConfirmarPage),
   o que prova a posse do endereço — sem isso, qualquer um criaria ambientes em
   nome de terceiros.

   TRÊS PASSOS, e o do meio é o único obrigatório:

     perfil   → está abrindo a imobiliária agora ou já tem uma rodando?
     dados    → nome, e-mail, telefone, plano
     migração → só para quem já tem: o que existe hoje e como trazer para cá

   O passo de perfil abre o modal porque a resposta muda o resto da conversa.
   Quem está começando não tem nada para importar e o caminho curto é o certo.
   Quem já opera tem uma base inteira em outro sistema, e o medo de perdê-la é
   o que trava a decisão — perguntar isso ANTES do cadastro é o que permite
   responder a esse medo em vez de ignorá-lo.
   ──────────────────────────────────────────────────────────────────────────── */

/* As duas portas têm o mesmo peso de propósito: a escolha é do cliente, e nenhum
   dos caminhos é o recomendado. */
const PERFIS = [
  { chave: "nova", Cena: LojaNova, titulo: "Estou abrindo agora", texto: "Quero cadastrar os primeiros imóveis e pôr o site no ar." },
  { chave: "existente", Cena: LojaCheia, titulo: "Já tenho uma imobiliária", texto: "Tenho carteira e clientes em outro sistema ou em planilhas." },
];

const VAZIO = { plano: "", imobiliaria: "", email: "", telefone: "", website: "" };

const MIGRACAO_VAZIA = { sistemaAtual: "", itens: [], volume: "", formato: "", observacao: "" };

/* O que a imobiliária pode querer trazer. A lista espelha o que a Omnimob tem
   hoje: prometer importação de contrato ou financeiro seria vender módulo que
   ainda não existe. */
const ITENS_MIGRACAO = [
  { valor: "imoveis",  rotulo: "Imóveis e fotos" },
  { valor: "clientes", rotulo: "Clientes" },
  { valor: "leads",    rotulo: "Leads" },
  { valor: "usuarios", rotulo: "Usuários e cargos" },
];

const VOLUMES = ["Até 50", "51 a 200", "201 a 500", "Mais de 500"].map((v) => ({ valor: v, rotulo: v }));

/* Como os dados podem sair de lá. É a pergunta que decide o custo da migração,
   e por isso ela é feita agora e não na primeira reunião. "Não sei" é resposta
   legítima e a mais comum — quem cuida disso costuma ser o fornecedor antigo. */
const FORMATOS = [
  { valor: "planilha",   rotulo: "Possuo planilha ou CSV" },
  { valor: "exportacao", rotulo: "Consigo exportar do sistema atual" },
  { valor: "api",        rotulo: "Meu sistema possui API" },
  { valor: "nao_sei",    rotulo: "Não sei como exportar" },
];

/* Quanto tempo sem digitar antes de perguntar ao servidor se o endereço está
   livre. Curto o bastante para a resposta chegar antes de a pessoa passar para
   o campo seguinte, longo o bastante para não consultar letra por letra. */
const ESPERA_SLUG = 450;

const SLUG_VAZIO = { valor: "", estado: "vazio", mensagem: "" };

// Ao lado do endereço. O estado "vazio" não diz nada de propósito: quem mal
// começou a digitar não tem o que ser avisado.
const SELO_SLUG = {
  vazio: null,
  checando: "verificando…",
  livre: <span><Check size="1em" weight="bold" aria-hidden="true" />disponível</span>,
  indisponivel: <span><X size="1em" weight="bold" aria-hidden="true" />indisponível</span>,
  erro: "não verificado",
};

function validar(form) {
  const erros = {};
  /* O plano é OBRIGATÓRIO. O teste passou a valer o plano escolhido — quem não
     escolhe não tem o que testar, e um default silencioso entregaria Premium a
     quem pediu Básico e frustraria o contrário. */
  if (!form.plano) erros.plano = "Escolha o plano que você quer testar.";
  if (form.imobiliaria.trim().length < 2) erros.imobiliaria = "Informe o nome da imobiliária.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) erros.email = "E-mail inválido.";
  return erros;
}

/* No celular, o passo dos dados vira três telas, uma pergunta em cada: o teclado come metade da altura. São os mesmos
   campos do computador, e o CSS mostra só a parte da vez. */
const PARTES = [
  { titulo: "Que nome vai na placa?", campos: ["imobiliaria"] },
  { titulo: "Para onde mandamos a chave?", campos: ["email"] },
  { titulo: "Qual plano você quer testar?", campos: ["plano"] },
];
const noCelular = () => window.matchMedia("(max-width: 899px)").matches;

const Erro = ({ children }) => (children ? <span className="lm-erro">{children}</span> : null);

/** Escolhas em ficha. Clicar de novo desmarca: nada aqui é obrigatório. */
const Fichas = ({ rotulo, opcoes, marcada, aoTocar }) => (
  <div className="lm-fichas" role="group" aria-label={rotulo}>
    <span aria-hidden="true">{rotulo}</span>
    {opcoes.map((o) => (
      <button key={o.valor} type="button" aria-pressed={marcada(o.valor)} onClick={() => aoTocar(o.valor)}>{o.rotulo}</button>
    ))}
  </div>
);

export function TrialModal({ aberto, aoFechar, planos = [], planoDesejado = "", temFlow = false, alternarFlow }) {
  const [passo, setPasso] = useState("perfil");
  const [parte, setParte] = useState(0);           // a tela dos dados, no celular
  const [perfil, setPerfil] = useState("");        // "nova" | "existente"
  const [form, setForm] = useState(VAZIO);
  const [migracao, setMigracao] = useState(MIGRACAO_VAZIA);
  const [erros, setErros] = useState({});
  const [criando, setCriando] = useState(false);
  const [enviado, setEnviado] = useState(false);   // link de confirmação a caminho
  const [falha, setFalha] = useState("");
  /* Endereço da vitrine, derivado do nome da imobiliária.
     estado: "vazio" | "checando" | "livre" | "indisponivel" | "erro" */
  const [slug, setSlug] = useState(SLUG_VAZIO);
  const caixa = useDialogo(aberto);
  const nomeRef = useRef(null);
  const emailRef = useRef(null);
  const tituloRef = useRef(null);

  // Antes da pintura: o modal reaberto não pode mostrar, nem por um quadro, onde a pessoa tinha parado.
  useLayoutEffect(() => {
    if (!aberto) return;
    setPasso("perfil");
    setParte(0);
    setPerfil("");
    setForm({ ...VAZIO, plano: planoDesejado || "" });
    setMigracao(MIGRACAO_VAZIA);
    setErros({});
    setEnviado(false);
    setFalha("");
    setCriando(false);
    setSlug(SLUG_VAZIO);
  }, [aberto, planoDesejado]);

  /* ── Endereço da vitrine ────────────────────────────────────────────────
     O slug nasce do nome da imobiliária, e dois tenants não podem dividir o
     mesmo. Descobrir isso só na criação do ambiente seria tarde: ou a pessoa
     ganharia um endereço com sufixo que ela não escolheu, ou o cadastro
     falharia depois de tudo preenchido. Aqui o conflito aparece enquanto o
     nome ainda está sendo digitado, que é quando ele custa um clique.

     O que dá para julgar sem rede (tamanho, caracteres, nomes reservados) é
     julgado na hora; só o "esse já é de alguém" precisa do servidor, e essa
     pergunta espera a digitação parar. A resposta anterior é abortada a cada
     tecla, então uma consulta lenta nunca sobrescreve uma mais nova. */
  const nomeDigitado = form.imobiliaria;
  useEffect(() => {
    if (!aberto) return undefined;

    const bruto = nomeDigitado.trim();
    const valor = slugify(bruto);

    // Ainda no começo da digitação: mostra o endereço se formando, sem cobrar
    // nada de quem mal começou a escrever.
    if (bruto.length < 2) {
      setSlug({ valor, estado: "vazio", mensagem: "" });
      return undefined;
    }

    const motivo = motivoLocal(bruto);
    if (motivo) {
      setSlug({ valor, estado: "indisponivel", mensagem: MOTIVO_SLUG[motivo] });
      return undefined;
    }

    setSlug({ valor, estado: "checando", mensagem: "" });

    const controle = new AbortController();
    const timer = setTimeout(() => {
      api
        .verificarSlugOmnimob(bruto, { signal: controle.signal })
        .then((r) =>
          setSlug({
            valor: r.slug || valor,
            estado: r.disponivel ? "livre" : "indisponivel",
            mensagem: r.mensagem || "",
          }),
        )
        .catch((erro) => {
          if (erro.name === "AbortError") return;
          // Sem resposta não dá para afirmar nada — e travar o cadastro por
          // causa de uma consulta que caiu seria pior que deixar seguir: o
          // servidor confere de novo no envio.
          setSlug({ valor, estado: "erro", mensagem: "" });
        });
    }, ESPERA_SLUG);

    return () => {
      clearTimeout(timer);
      controle.abort();
    };
  }, [aberto, nomeDigitado]);

  const tela = enviado ? "pronto" : passo;
  // Nos dados o foco entra direto no primeiro campo; nos outros passos, no título, para ele ser lido.
  useEffect(() => {
    if (aberto) (tela === "dados" ? [nomeRef, emailRef, tituloRef][parte] : tituloRef).current.focus();
  }, [aberto, tela, parte]);

  const provedor = provedorDoEmail(form.email); // o atalho da tela de confirmação
  const planoEscolhido = planos.find((p) => p.key === form.plano);
  // Quanto a porta da loja já subiu: um terço por campo obrigatório.
  const erguida = tela === "perfil" ? 0 : 1 - Object.keys(validar(form)).length / 3;
  const hora = { perfil: 5.35, dados: 5.5 + 0.55 * erguida, migracao: 6.2, pronto: 6.45 }[tela];

  function definir(campo, valor) {
    setForm((f) => ({ ...f, [campo]: valor }));
    setErros((e) => (e[campo] ? { ...e, [campo]: undefined } : e));
  }

  // Trocar de plano no meio não desliga o Omniflow que a pessoa já tinha ligado.
  function escolherPlano(chave) {
    if (planoEscolhido) alternarFlow?.(chave, planoEscolhido.comFlow);
    definir("plano", chave);
  }

  const contar = (campo) => (e) => setMigracao((m) => ({ ...m, [campo]: e.target.value }));
  const escolher = (campo) => (valor) => setMigracao((m) => ({ ...m, [campo]: m[campo] === valor ? "" : valor }));

  function alternarItem(valor) {
    setMigracao((m) => ({
      ...m,
      itens: m.itens.includes(valor) ? m.itens.filter((i) => i !== valor) : [...m.itens, valor],
    }));
  }

  function escolherPerfil(qual) {
    setPerfil(qual);
    setParte(0);
    setPasso("dados");
  }

  /* Avança do cadastro. Para quem está abrindo a imobiliária o teste sai daqui
     mesmo; para quem já tem uma, ainda falta a conversa sobre a base atual. */
  function seguirDosDados(evento) {
    evento.preventDefault();
    const achados = validar(form);
    const ultima = PARTES.length - 1;
    // No celular só se cobra o que já foi perguntado; se faltar algo de uma tela anterior, volta para ela.
    const falta = noCelular() ? PARTES.findIndex((p, n) => n <= parte && p.campos.some((c) => achados[c])) : -1;
    if (noCelular() && falta < 0 && parte < ultima) {
      setErros({});
      setParte(parte + 1);
      return;
    }
    setErros(achados);
    if (Object.keys(achados).length) {
      if (falta >= 0) setParte(falta);
      requestAnimationFrame(() => caixa.current.querySelector("[aria-invalid='true']").focus());
      return;
    }
    if (perfil === "existente") {
      setFalha("");
      setPasso("migracao");
      return;
    }
    criar();
  }

  /* `comMigracao` distingue "enviou o formulário de migração" de "pulou": pular
     não pode mandar um objeto vazio, que na caixa de entrada do time viraria
     uma migração pedida sem nenhum dado. */
  async function criar(comMigracao = false) {
    setCriando(true);
    setFalha("");
    try {
      await api.criarTrialOmnimob({
        imobiliaria: form.imobiliaria.trim(),
        email: form.email.trim(),
        telefone: form.telefone.trim(),
        website: form.website,
        perfil: perfil || "nova",
        planoDesejado: form.plano,
        comFlow: Boolean(temFlow && planoEscolhido?.comFlow),
        migracao: comMigracao
          ? {
              sistemaAtual: migracao.sistemaAtual.trim(),
              itens: migracao.itens,
              volume: migracao.volume,
              formato: migracao.formato || undefined, // o servidor recusa o cadastro inteiro se vier ""
              observacao: migracao.observacao.trim(),
            }
          : undefined,
      });
      setEnviado(true);
    } catch (erro) {
      /* O servidor confere o endereço de novo na hora do envio, e ele pode ter
         sido levado por outra imobiliária entre a digitação e o clique. Quando
         é isso, o erro pertence ao campo do nome — volta para lá em vez de
         virar um aviso genérico no rodapé da etapa de migração. */
      if (erro.body?.code === "SLUG_INDISPONIVEL") {
        setSlug({ valor: erro.body.slug || slug.valor, estado: "indisponivel", mensagem: erro.message });
        setPasso("dados");
        setParte(0);
        nomeRef.current?.focus(); // quem vem da migração recebe o foco pela troca de passo
        return;
      }
      setFalha(erro.message || "Não foi possível criar o ambiente agora.");
    } finally {
      setCriando(false);
    }
  }

  // No celular cada parte dos dados conta como um passo.
  const celular = noCelular();
  const total = (perfil === "existente" ? 3 : 2) + (celular ? 2 : 0);
  const atual = tela === "migracao" ? total : 2 + (celular ? parte : 0);
  const titulo = (texto) => <h2 id="tm-titulo" ref={tituloRef} tabIndex={-1}>{texto}</h2>;

  /* Clicar fora não fecha (é o padrão do `<dialog>`): aqui dentro a pessoa está digitando
     dados de cadastro, e um clique por engano apagaria tudo. Sai pelo × ou pelo Esc. */
  return (
    <dialog ref={caixa} className={`lm lm--${tela}`} data-parte={tela === "dados" ? parte : undefined} aria-labelledby="tm-titulo" onClose={aoFechar}>
      <Loja
        visivel={aberto}
        hora={hora}
        erguida={erguida}
        nome={form.imobiliaria.trim()}
        endereco={enderecoVisivel(slug.valor)}
        caixas={tela === "migracao" || enviado ? ITENS_MIGRACAO.filter((i) => migracao.itens.includes(i.valor)).map((i) => i.rotulo) : []}
      />

      <div className="lm-lado">
        <button type="button" className="lm-fechar" onClick={aoFechar} aria-label="Fechar"><X size="1.4em" weight="bold" /></button>
        {tela === "dados" || tela === "migracao" ? <span className="lm-qual" style={{ "--feito": atual / total }}>Passo {atual} de {total}</span> : null}

        {tela === "perfil" ? (
          <div className="lm-passo" key="perfil">
            <div className="lm-corpo">
              {titulo("Como está a sua imobiliária hoje?")}
              <p>A resposta só muda os próximos passos.</p>
              <div className="lm-portas">
                {PERFIS.map((p) => (
                  <button key={p.chave} type="button" onClick={() => escolherPerfil(p.chave)}>
                    <p.Cena />
                    <span><b>{p.titulo}</b>{p.texto}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {tela === "dados" ? (
          <form className="lm-passo" key="dados" onSubmit={seguirDosDados} noValidate>
            <div className="lm-corpo">
              {titulo(PARTES[celular ? parte : 0].titulo)}

              <div className="lm-parte">
              <label className="lm-campo lm-campo--nome">
                <span>Nome da imobiliária</span>
                <input
                  ref={nomeRef}
                  value={form.imobiliaria}
                  onChange={(e) => definir("imobiliaria", e.target.value)}
                  placeholder="Imobiliária Centro"
                  autoComplete="organization"
                  maxLength={120}
                  aria-invalid={Boolean(erros.imobiliaria) || slug.estado === "indisponivel"}
                  aria-describedby="tm-endereco"
                />
                <Erro>{erros.imobiliaria}</Erro>
              </label>
              <p className={`lm-endereco is-${slug.estado}`} id="tm-endereco" aria-live="polite">
                {slug.valor ? <><b>{enderecoVisivel(slug.valor)}</b> {SELO_SLUG[slug.estado]}</> : "O endereço do seu site sai desse nome."}
                {slug.mensagem ? <><br />{slug.mensagem}</> : null}
              </p>
              </div>

              <div className="lm-parte">
              <div className="lm-dupla">
                <label className="lm-campo">
                  <span>E-mail</span>
                  <input
                    ref={emailRef}
                    type="email"
                    value={form.email}
                    onChange={(e) => definir("email", e.target.value)}
                    placeholder="voce@imobiliaria.com.br"
                    autoComplete="email"
                    maxLength={160}
                    aria-invalid={Boolean(erros.email)}
                  />
                  <Erro>{erros.email}</Erro>
                </label>
                <label className="lm-campo">
                  <span>Telefone <i>(opcional)</i></span>
                  <input
                    inputMode="tel"
                    value={form.telefone}
                    onChange={(e) => definir("telefone", formatPhone(e.target.value))}
                    placeholder="(11) 99999-9999"
                    autoComplete="tel"
                  />
                </label>
              </div>
              <p className="lm-nota lm-so-celular">O link que abre o seu teste chega nesse e-mail. Não pedimos cartão.</p>
              </div>

              <div className="lm-parte">
              <fieldset className="lm-planos">
                <legend>Plano do teste</legend>
                {planos.map((p) => (
                  <label key={p.key}>
                    <input type="radio" name="tm-plano" checked={form.plano === p.key} onChange={() => escolherPlano(p.key)} aria-invalid={Boolean(erros.plano)} />
                    <span><b>{p.name}</b>{p.carregando ? "…" : `${p.price}${p.per}`}</span>
                  </label>
                ))}
              </fieldset>
              {temFlow && planoEscolhido ? (
                <ToggleDoFlow compacto id="tm-flow" nome={<Omniflow />} ligado={planoEscolhido.comFlow} extra={planoEscolhido.extra} aoAlternar={(on) => alternarFlow(form.plano, on)} />
              ) : null}
              {erros.plano ? <Erro>{erros.plano}</Erro> : (
                <p className="lm-nota">
                  {planoEscolhido ? planoEscolhido.desc : "Você testa o que vai contratar: os recursos são os do plano escolhido."}
                  {planoLiberaDominio(form.plano) && planoEscolhido ? " Inclui usar o domínio próprio da imobiliária." : null}
                </p>
              )}
              </div>

              <input className="lm-isca" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={(e) => definir("website", e.target.value)} />
              {falha ? <p className="lm-erro" role="alert">{falha}</p> : null}
            </div>
            <div className="lm-pe">
              <button type="button" className="lp-botao lp-botao--vazado" onClick={() => (parte ? setParte(parte - 1) : setPasso("perfil"))} disabled={criando}>Voltar</button>
              <button type="submit" className="lp-botao" disabled={criando || slug.estado === "indisponivel" || slug.estado === "checando"}>
                {criando ? "Preparando ambiente…" : slug.estado === "checando" ? "Verificando endereço…" : atual < total ? "Continuar" : "Começar o teste"}
              </button>
            </div>
          </form>
        ) : null}

        {tela === "migracao" ? (
          <form className="lm-passo" key="migracao" onSubmit={(e) => { e.preventDefault(); criar(true); }}>
            <div className="lm-corpo">
              {titulo("O que vem com você?")}
              <p>Tudo aqui é opcional. Um especialista responde no seu e-mail com o melhor caminho para importar a base.</p>
              <Fichas rotulo="Quero trazer" opcoes={ITENS_MIGRACAO} marcada={(v) => migracao.itens.includes(v)} aoTocar={alternarItem} />
              <Fichas rotulo="Quantos imóveis, mais ou menos?" opcoes={VOLUMES} marcada={(v) => migracao.volume === v} aoTocar={escolher("volume")} />
              <Fichas rotulo="Como os dados podem sair de lá?" opcoes={FORMATOS} marcada={(v) => migracao.formato === v} aoTocar={escolher("formato")} />
              <div className="lm-dupla">
                <label className="lm-campo">
                  <span>Que sistema você usa hoje?</span>
                  <input value={migracao.sistemaAtual} onChange={contar("sistemaAtual")} placeholder="O nome dele, ou “planilhas”" maxLength={120} />
                </label>
                <label className="lm-campo">
                  <span>Mais alguma coisa?</span>
                  <textarea value={migracao.observacao} onChange={contar("observacao")} placeholder="Prazos, o que não pode parar…" maxLength={500} />
                </label>
              </div>
              {falha ? <p className="lm-erro" role="alert">{falha}</p> : null}
            </div>
            <div className="lm-pe">
              <button type="button" className="lp-botao lp-botao--vazado" onClick={() => setPasso("dados")} disabled={criando}>Voltar</button>
              <button type="button" className="lp-botao lp-botao--vazado" onClick={() => criar(false)} disabled={criando}>Pular por enquanto</button>
              <button type="submit" className="lp-botao" disabled={criando}>{criando ? "Preparando ambiente…" : "Começar o teste"}</button>
            </div>
          </form>
        ) : null}

        {tela === "pronto" ? (
          <div className="lm-passo" key="pronto">
            <div className="lm-corpo">
              {titulo("A chave está no seu e-mail.")}
              <p>Mandamos o link para <b>{form.email.trim()}</b>. Quando você abrir, o ambiente da <b>{form.imobiliaria.trim()}</b> nasce na hora.</p>
              <p>O link vale por 30 minutos. Se ele não aparecer logo, confira a caixa de spam.</p>
              {perfil === "existente" ? <p>Um especialista responde nesse mesmo e-mail para combinar a importação da sua base.</p> : null}
              <div className="lp-botoes">
                {provedor ? <a className="lp-botao" href={provedor.url} target="_blank" rel="noreferrer" onClick={aoFechar}>Abrir {provedor.nome}</a> : null}
                <button type="button" className={`lp-botao${provedor ? " lp-botao--vazado" : ""}`} onClick={aoFechar}>Entendi</button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </dialog>
  );
}
