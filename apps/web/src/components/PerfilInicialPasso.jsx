import { HorarioAtendimento } from "./HorarioAtendimento.jsx";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api";
import { formatCep, formatCpfCnpj, formatCreci, formatPhone, onlyDigits } from "../utils/masks";
import { uploadLogoWithBackgroundRemoval } from "../utils/uploadToCloudinary";
import { semMouse } from "../utils/noCelular";
import { SelectCustom } from "./SelectCustom.jsx";
import { SkeletonLinhas } from "./Skeleton";

/* ────────────────────────────────────────────────────────────────────────────
   Segundo passo das boas-vindas: a ficha da imobiliária.

   POR QUE AQUI, e não só nas Configurações: estes dados são o que a vitrine
   pública mostra ao visitante — nome, contato, endereço, cores, logo. Um
   ambiente recém-criado tem tudo em branco, e a primeira coisa que a pessoa faz
   é abrir a vitrine e ver uma página sem marca nenhuma. Perguntar agora, com
   três campos já preenchidos pelo cadastro do teste, é mais barato que pedir
   depois que ela se decepcionou com a página vazia.

   SÓ É OBRIGATÓRIO o que a vitrine não pode deixar de ter (ver `OBRIGATORIOS`).
   Quem acabou de entrar num teste raramente tem o CNPJ e o CRECI na ponta da
   língua, e travar a porta de entrada num campo desses é trocar um cadastro
   completo por uma desistência.

   Tudo cai em `PUT /api/tenants/me/configuracao` — a mesma rota da tela de
   Configurações, com o mesmo schema. Não há campo aqui que não exista lá.
   ──────────────────────────────────────────────────────────────────────────── */

const UFS = [
  "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT",
  "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
];

/* O telefone do cadastro pode vir com o código do país (o fluxo do teste aceita
   "5511999999999"), e a máscara de 11 dígitos leria o "55" como DDD — saía
   "(55) 11999-9999". Tiramos o DDI só quando o número tem 12 ou 13 dígitos:
   com 11 o "55" inicial é DDD de verdade, o de Santa Maria. */
function telefoneLocal(valor) {
  const d = onlyDigits(valor);
  const semDdi = (d.length === 12 || d.length === 13) && d.startsWith("55") ? d.slice(2) : d;
  return formatPhone(semDdi);
}

const VAZIO = {
  name: "", slogan: "", cnpj: "", creci: "", whatsapp: "", telefone: "", email: "",
  cep: "", endereco: "", cidade: "", estado: "", logoUrl: "",
  primaryColor: "#6366f1", secondaryColor: "#d4af37",
  /* Tema do painel para a imobiliária inteira. Escuro por padrão: é o que o
     produto sempre foi, e a primeira tela não é hora de surpreender ninguém. */
  temaImobiliaria: "escuro",
  /* Uma faixa já montada, e não uma lista vazia: o horário mais comum de
     imobiliária é justamente este, e quem concordar só confere. Pedir que a
     pessoa clique em "adicionar" antes de digitar qualquer coisa é atrito no
     campo mais chato da tela. */
  horarioAtendimento: [{ dias: "Segunda a sexta", abre: "09:00", fecha: "18:00", fechado: false }],
};

/** `aoNomear` recebe o nome a cada tecla: é ele que acende na placa da loja, ao lado. */
export function PerfilInicialPasso({ tenantSlug, aoConcluir, aoNomear, voltar, children }) {
  const [form, setForm] = useState(VAZIO);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [cepBuscando, setCepBuscando] = useState(false);
  const [logoSubindo, setLogoSubindo] = useState(false);
  const arquivoRef = useRef(null);
  const corpoRef = useRef(null);

  /* Nome, e-mail e telefone já vieram do formulário do teste e estão gravados
     no tenant desde o provisionamento — então não perguntamos de novo: lemos e
     mostramos preenchidos, para a pessoa só conferir. */
  useEffect(() => {
    if (!tenantSlug) return;
    api
      .getTenantProfile(tenantSlug)
      .then((t) => {
        setForm({
          name: t.name || "",
          slogan: t.slogan || "",
          cnpj: formatCpfCnpj(t.cnpj),
          creci: t.creci || "",
          whatsapp: telefoneLocal(t.whatsapp),
          telefone: telefoneLocal(t.telefone),
          email: t.email || "",
          cep: t.cep ? formatCep(t.cep) : "",
          endereco: t.endereco || "",
          cidade: t.cidade || "",
          estado: t.estado || "",
          logoUrl: t.logoUrl || "",
          primaryColor: t.primaryColor || "#6366f1",
          temaImobiliaria: t.temaImobiliaria || "escuro",
          horarioAtendimento: Array.isArray(t.horarioAtendimento) && t.horarioAtendimento.length
            ? t.horarioAtendimento
            : VAZIO.horarioAtendimento,
          secondaryColor: t.secondaryColor || "#d4af37",
        });
      })
      .catch(() => {})
      .finally(() => setCarregando(false));
  }, [tenantSlug]);

  function set(campo, valor) {
    setForm((f) => ({ ...f, [campo]: valor }));
  }

  /* CEP completo busca o resto do endereço. Só preenche o que está VAZIO: quem
     já corrigiu a rua na mão não pode ver a correção ser desfeita por uma
     consulta que rodou depois. */
  async function buscarCep(valor) {
    const limpo = onlyDigits(valor);
    if (limpo.length !== 8) return;
    setCepBuscando(true);
    try {
      const r = await fetch(`https://viacep.com.br/ws/${limpo}/json/`);
      const d = await r.json();
      if (d?.erro) return;
      setForm((f) => ({
        ...f,
        endereco: f.endereco || d.logradouro || "",
        cidade: f.cidade || d.localidade || "",
        estado: f.estado || d.uf || "",
      }));
    } catch {
      /* sem internet ou ViaCEP fora: a pessoa preenche na mão */
    } finally {
      setCepBuscando(false);
    }
  }

  /* Veio do nosso upload (Cloudinary), e não de um endereço colado. */
  const logoEnviado = /res\.cloudinary\.com\//i.test(form.logoUrl || "");

  async function enviarLogo(evento) {
    const arquivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!arquivo) return;
    setLogoSubindo(true);
    setErro("");
    try {
      const { url } = await uploadLogoWithBackgroundRemoval(arquivo);
      set("logoUrl", url);
    } catch (e) {
      setErro(e?.message || "Não consegui enviar a imagem. Tente outra.");
    } finally {
      setLogoSubindo(false);
    }
  }

  /* ── O que é obrigatório, e por quê cada um ────────────────────────────────
     Estes seis são o que a VITRINE precisa para não ir ao ar pela metade: sem
     nome ela não tem título, sem contato o visitante não fecha negócio, sem
     endereço o mapa não existe e sem horário o selo de "aberto agora" some.

     O resto continua opcional de propósito. Logo, CRECI, CNPJ, cores e tema são
     coisas que a pessoa pode não ter à mão no primeiro minuto, e travar o
     começo por causa deles empurraria todo mundo para o "Preencher depois" —
     que é exatamente o que este trabalho quer deixar de ser o caminho fácil. */
  const OBRIGATORIOS = [
    ["name", "Nome da imobiliária"],
    ["slogan", "Slogan"],
    ["whatsapp", "Contato (WhatsApp)"],
    ["email", "E-mail"],
    ["endereco", "Endereço"],
  ];

  const faltando = useMemo(() => {
    const vazios = OBRIGATORIOS.filter(([campo]) => !String(form[campo] || "").trim()).map(([c]) => c);
    /* Horário é lista, não texto: "preenchido" significa ter ao menos uma faixa
       com dia descrito. Uma linha em branco recém-adicionada não conta. */
    const temHorario = (form.horarioAtendimento || []).some((f) => String(f?.dias || "").trim());
    if (!temHorario) vazios.push("horarioAtendimento");
    return new Set(vazios);
  }, [form]);

  const rotuloDoQueFalta = OBRIGATORIOS.filter(([c]) => faltando.has(c)).map(([, r]) => r)
    .concat(faltando.has("horarioAtendimento") ? ["Horário de atendimento"] : []);

  async function salvar() {
    if (faltando.size) {
      setErro(`Preencha para continuar: ${rotuloDoQueFalta.join(", ")}.`);
      corpoRef.current?.querySelector(".is-faltando :is(input, button)")?.focus();
      return;
    }
    setSalvando(true);
    setErro("");
    try {
      await api.updateTenantConfiguracao(tenantSlug, {
        ...form,
        // O banco guarda só os dígitos; a máscara é coisa da tela.
        cnpj: onlyDigits(form.cnpj),
        cep: onlyDigits(form.cep),
        estado: form.estado.toUpperCase().slice(0, 2),
        creci: form.creci.trim(),
        // Faixa sem dia descrito não vai ao banco: existe na tela porque a
        // pessoa acabou de clicar em "adicionar" e ainda não digitou.
        horarioAtendimento: (form.horarioAtendimento || []).filter((f) => String(f?.dias || "").trim()),
      });
      aoConcluir?.(form);
    } catch (e) {
      setErro(e?.message || "Não foi possível salvar agora. Você pode preencher depois em Configurações.");
      setSalvando(false);
    }
  }

  if (carregando) {
    return <div className="lm-corpo">{children}<SkeletonLinhas count={5} /></div>;
  }

  const ocupado = salvando || logoSubindo;

  return (
    <>
    <div className="lm-corpo" ref={corpoRef}>
      {children}
      <div className="pi-grade">
        <Campo rotulo="Nome da imobiliária" largo obrigatorio faltando={faltando.has("name")}>
          <input value={form.name} onChange={(e) => { set("name", e.target.value); aoNomear?.(e.target.value); }} maxLength={120} disabled={ocupado} />
        </Campo>

        <Campo rotulo="Slogan" dica="Aparece embaixo do nome na vitrine." largo obrigatorio faltando={faltando.has("slogan")}>
          <input value={form.slogan} onChange={(e) => set("slogan", e.target.value)} placeholder="O seu próximo endereço começa aqui" maxLength={120} disabled={ocupado} />
        </Campo>

        <Campo rotulo="CNPJ ou CPF">
          <input value={form.cnpj} onChange={(e) => set("cnpj", formatCpfCnpj(e.target.value))} placeholder="CPF, se você é autônomo" inputMode="numeric" disabled={ocupado} />
        </Campo>

        {/* Da PESSOA JURÍDICA quando há uma: é ele que precisa constar dos
            anúncios da imobiliária — ver a nota no rodapé deste passo. */}
        <Campo rotulo="CRECI" dica="Da imobiliária. Se você é autônomo, o seu.">
          <input value={form.creci} onChange={(e) => set("creci", formatCreci(e.target.value))} placeholder="12345-J/SP" disabled={ocupado} />
        </Campo>

        <Campo rotulo="Contato (WhatsApp)" obrigatorio faltando={faltando.has("whatsapp")}>
          <input value={form.whatsapp} onChange={(e) => set("whatsapp", formatPhone(e.target.value))} placeholder="(11) 99999-9999" inputMode="tel" disabled={ocupado} />
        </Campo>

        <Campo rotulo="Telefone fixo">
          <input value={form.telefone} onChange={(e) => set("telefone", formatPhone(e.target.value))} placeholder="(11) 3333-3333" inputMode="tel" disabled={ocupado} />
        </Campo>

        <Campo rotulo="E-mail" largo obrigatorio faltando={faltando.has("email")}>
          <input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="contato@imobiliaria.com.br" disabled={ocupado} />
        </Campo>

        <Campo rotulo="CEP" dica={cepBuscando ? "Buscando o endereço…" : "Preenche o resto sozinho."}>
          <input
           
            value={form.cep}
            onChange={(e) => { const v = formatCep(e.target.value); set("cep", v); buscarCep(v); }}
            placeholder="00000-000"
            inputMode="numeric"
            disabled={ocupado}
          />
        </Campo>

        <Campo rotulo="Cidade">
          <input value={form.cidade} onChange={(e) => set("cidade", e.target.value)} disabled={ocupado} />
        </Campo>

        <Campo rotulo="Endereço" largo obrigatorio faltando={faltando.has("endereco")}>
          <input value={form.endereco} onChange={(e) => set("endereco", e.target.value)} placeholder="Rua, número e complemento" disabled={ocupado} />
        </Campo>

        <Campo rotulo="UF">
          {/* Lista fechada: UF é o campo que mais recebe "São Paulo" por
              extenso, e a vitrine imprime o que vier. */}
          <SelectCustom
            value={form.estado}
            onChange={(v) => set("estado", v)}
            disabled={ocupado}
            placeholder="—"
            ariaLabel="Estado"
            options={[{ value: "", label: "—" }, ...UFS.map((uf) => ({ value: uf, label: uf }))]}
          />
        </Campo>

        <Campo rotulo="Logotipo" dica="Cole um endereço https ou envie um arquivo." largo grupo>
          <div className="pi-logo">
            <span className="pi-logo__previa">
              {form.logoUrl
                ? <img src={form.logoUrl} alt="" onError={(e) => { e.currentTarget.style.opacity = 0; }} />
                : <span className="pi-logo__vazio">{(form.name || "D").charAt(0).toUpperCase()}</span>}
            </span>
            {/* Arquivo enviado: o que a pessoa vê é "enviado", e não o
                endereço do Cloudinary. A URL continua no formulário — é o que
                a vitrine grava —, mas é infraestrutura nossa, não informação
                para o cliente ler. Endereço colado por ela continua visível:
                é dela. */}
            {logoEnviado ? (
              <span className="pi-logo__enviado">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg>
                Imagem enviada
              </span>
            ) : (
              <input
                className="pi-logo__url"
                value={form.logoUrl}
                onChange={(e) => set("logoUrl", e.target.value.trim())}
                placeholder="https://…/logo.png"
                disabled={ocupado}
              />
            )}
            <button type="button" className="lp-botao lp-botao--vazado" onClick={() => arquivoRef.current?.click()} disabled={ocupado}>
              {logoSubindo ? "Enviando…" : logoEnviado ? "Trocar" : "Enviar"}
            </button>
            {logoEnviado ? (
              <button type="button" className="lp-botao lp-botao--vazado" onClick={() => set("logoUrl", "")} disabled={ocupado} aria-label="Remover o logotipo">
                Remover
              </button>
            ) : null}
            <input ref={arquivoRef} type="file" accept="image/*" onChange={enviarLogo} hidden />
          </div>
        </Campo>

        {/* Cores do PAINEL. As da vitrine são escolhidas no editor dela, com
            a opção de herdar estas. */}
        <Campo rotulo="Cor primária" dica="Do painel. A vitrine pode herdar ou ter as suas." grupo>
          <Cor valor={form.primaryColor} aoMudar={(v) => set("primaryColor", v)} desabilitado={ocupado} />
        </Campo>

        <Campo rotulo="Cor secundária" grupo>
          <Cor valor={form.secondaryColor} aoMudar={(v) => set("secondaryColor", v)} desabilitado={ocupado} />
        </Campo>

        {/* O tema padrão de quem trabalha aqui. Perguntado JÁ na primeira tela
            porque é a hora em que a pessoa está decidindo como a casa dela vai
            ser — e porque quem entrar depois herda esta escolha sem precisar
            fazer a sua. Quem preferir outro troca no próprio perfil, e essa
            preferência individual não é sobrescrita. */}
        {/* Horário de atendimento. Obrigatório porque a vitrine mostra o selo
            de "aberto agora" a partir daqui — sem faixa nenhuma, o bloco de
            horários da página publicada fica mudo. */}
        <Campo
          rotulo="Horário de atendimento"
          grupo
          dica="A vitrine calcula sozinha se você está aberto agora."
          largo
          obrigatorio
          faltando={faltando.has("horarioAtendimento")}
        >
          <HorarioAtendimento
            valor={form.horarioAtendimento}
            aoMudar={(faixas) => set("horarioAtendimento", faixas)}
            desabilitado={ocupado}
          />
        </Campo>

        {/* O tema do PAINEL saiu daqui. A pergunta vinha logo antes da escolha
            do modelo da vitrine, e lia como "tema da vitrine" — e o modelo
            escolhido no passo seguinte é quem define esse. O do painel
            continua escuro por padrão e se troca nas Configurações. */}
      </div>

      <p className="lm-nota">
        O <strong>CRECI</strong> passa a aparecer na sua vitrine e nos anúncios gerados
        aqui. A legislação brasileira exige que o número conste da publicidade imobiliária — sem
        ele, a página vai ao ar sem a identificação que a fiscalização procura.
      </p>

      {erro ? <p className="lm-erro" role="alert">{erro}</p> : null}
    </div>

      <div className="lm-pe">
        {voltar}
        {/* Desligado enquanto faltar campo, com o motivo no `title`. O clique
            ainda é validado dentro do `salvar` — o botão desligado orienta,
            não protege: o Enter num campo passaria por cima dele. No toque
            não há `title`: o botão fica ligado e leva ao campo que falta. */}
        <button
          type="button"
          className="lp-botao"
          onClick={salvar}
          disabled={ocupado || (faltando.size > 0 && !semMouse())}
          title={faltando.size ? `Falta preencher: ${rotuloDoQueFalta.join(", ")}` : undefined}
        >
          {salvando ? "Salvando…" : "Continuar"}
        </button>
      </div>
    </>
  );
}

/* `grupo`: o campo tem mais de um controle dentro. Num `<label>`, clicar no rótulo apertaria o primeiro deles. */
function Campo({ rotulo, dica, largo, grupo, obrigatorio, faltando, children }) {
  const Caixa = grupo ? "div" : "label";
  return (
    <Caixa className={`lm-campo${largo ? " pi-largo" : ""}${faltando ? " is-faltando" : ""}`} role={grupo && "group"} aria-label={grupo && rotulo}>
      {/* O asterisco marca o obrigatório ANTES de a pessoa tentar salvar.
          Descobrir a exigência só no erro é o que faz alguém preencher meia
          tela, apanhar, e ter de reler tudo procurando o que faltou. */}
      <span>{rotulo}{obrigatorio ? <b aria-hidden="true"> *</b> : null}</span>
      {children}
      {dica ? <small>{dica}</small> : null}
    </Caixa>
  );
}

/* Amostra clicável + hex digitável. O <input type="color"> nativo fica invisível
   por cima do quadrado: o seletor do sistema abre no clique, e quem prefere
   colar o hexadecimal da marca digita ao lado. */
function Cor({ valor, aoMudar, desabilitado }) {
  const valido = /^#[0-9a-fA-F]{6}$/.test(valor);
  return (
    <span className="pi-cor">
      <span className="pi-cor__amostra" style={{ background: valido ? valor : "#6366f1" }}>
        <input type="color" value={valido ? valor : "#6366f1"} onChange={(e) => aoMudar(e.target.value)} disabled={desabilitado} />
      </span>
      <input
        className="pi-cor__hex"
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        placeholder="#6366f1"
        maxLength={7}
        disabled={desabilitado}
      />
    </span>
  );
}

export default PerfilInicialPasso;
