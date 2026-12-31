import { useState } from "react";
import { UsersThree, Tag, CheckCircle } from "@phosphor-icons/react";
import { api } from "../api";

/* ────────────────────────────────────────────────────────────────────────────
   PASSO PRÓPRIO: o que a conta já vem sabendo.

   ── POR QUE ELE EXISTE ──

   Sete cargos e dezenove tipos de imóvel nasciam com TODA conta, decididos por
   nós. Para muita imobiliária servem; para a que já tem o próprio arranjo, a
   primeira tarefa no sistema era APAGAR o que veio, um por um — e apagar dá
   mais trabalho do que criar. Agora ela escolhe.

   ── POR QUE UM PASSO, E NÃO UM PEDAÇO DA FICHA ──

   Isto começou embaixo do formulário da imobiliária, e estava errado por dois
   motivos. O primeiro é de leitura: a ficha pergunta o que a EMPRESA é (nome,
   CNPJ, endereço, cores), e aqui a pergunta é o que o SISTEMA deve trazer
   pronto — duas conversas numa tela só. O segundo é de espaço: o seeder tende a
   crescer (modelos de minuta, estágios do funil, motivos de perda), e cada
   acréscimo empurrava um formulário que já é longo.

   ── COMO CRESCER ──

   Acrescente uma entrada em `CATALOGOS`. A `chave` é o campo que o servidor
   espera em `POST /api/tenants/me/catalogos-padrao`; o resto é desenho. Nada
   mais neste arquivo precisa mudar, e o passo tem a mesma cara com dois itens
   ou com seis.
   ────────────────────────────────────────────────────────────────────────── */

export const CATALOGOS = [
  {
    chave: "cargos",
    Icone: UsersThree,
    rotulo: "Cargos da equipe",
    resumo:
      "Seis cargos padrões com as permissões que o nome sugere — de quem só consulta a quem responde pela conta.",
    exemplos: ["Gerente", "Corretor", "Assistente Comercial", "Marketing", "Editor de Vitrine", "Consulta"],
    /* O Administrador não entra na lista: ele não é catálogo, é a PORTA — nasce
       com a conta de qualquer forma, senão ninguém entraria nela. Dizer isso
       aqui evita a pergunta "e o meu cargo, sumiu?". */
    nota: "O Administrador é seu e existe de qualquer forma.",
  },
  {
    chave: "tipos",
    Icone: Tag,
    rotulo: "Tipos de imóvel e atributos",
    resumo:
      "Dezenove tipos, cada um com os atributos que a categoria pede. São eles que o cliente usa para filtrar na sua vitrine.",
    exemplos: ["Casa", "Apartamento", "Terreno", "Sala Comercial", "Galpão", "Chácara"],
    nota: "174 atributos prontos, como Piscina, Churrasqueira e Portaria 24h.",
  },
];

export function CatalogosPasso({ tenantSlug, aoConcluir, voltar, children }) {
  /* Ligados por padrão: até aqui TODA conta nascia com eles, e chegar
     desmarcado seria tirar de quem nunca pediu para tirar. O que muda é poder
     desmarcar. */
  const [marcados, setMarcados] = useState(() =>
    Object.fromEntries(CATALOGOS.map((c) => [c.chave, true])),
  );
  const [criando, setCriando] = useState(false);
  const [erro, setErro] = useState("");

  const algumMarcado = CATALOGOS.some((c) => marcados[c.chave]);

  function alternar(chave) {
    setMarcados((m) => ({ ...m, [chave]: !m[chave] }));
  }

  async function continuar() {
    /* Sem nada marcado não há chamada: seria a viagem inteira ao servidor para
       ele responder "criei zero". */
    if (!algumMarcado) { aoConcluir?.(); return; }
    setCriando(true);
    setErro("");
    try {
      await api.criarCatalogosPadrao(tenantSlug, marcados);
      aoConcluir?.();
    } catch (e) {
      /* Não prende ninguém na porta de entrada: o que falhou é um extra, e as
         duas telas que ele preenche têm o próprio convite para criar à mão. */
      setErro(e?.message || "Não deu para criar agora — dá para seguir e criá-los quando quiser.");
      setCriando(false);
    }
  }

  return (
    <>
    <div className="lm-corpo">
      {children}
      <div className="cat-lista">
        {CATALOGOS.map((c) => (
          <ItemDoCatalogo
            key={c.chave}
            catalogo={c}
            ligado={Boolean(marcados[c.chave])}
            aoAlternar={() => alternar(c.chave)}
            desabilitado={criando}
          />
        ))}
      </div>

      {erro ? <p className="lm-erro" role="alert">{erro}</p> : null}
    </div>

      {/* O que vai acontecer é dito pelas chaves marcadas; o botão só continua. */}
      <div className="lm-pe">
        {voltar}
        <button type="button" className="lp-botao" onClick={continuar} disabled={criando}>
          {criando ? "Criando…" : "Continuar"}
        </button>
      </div>
    </>
  );
}

function ItemDoCatalogo({ catalogo, ligado, aoAlternar, desabilitado }) {
  const { Icone, rotulo, resumo, exemplos, nota } = catalogo;

  return (
    <label className={`cat-item${ligado ? " is-ligado" : ""}`}>
      <input
        type="checkbox"
        className="cat-item__entrada"
        checked={ligado}
        onChange={aoAlternar}
        disabled={desabilitado}
      />

      <span className="cat-item__disco" aria-hidden="true">
        <Icone size="1.6em" weight="duotone" />
      </span>

      <span className="cat-item__texto">
        <span className="cat-item__topo">
          <span className="cat-item__rotulo">{rotulo}</span>
          <span className="cat-item__trilho" aria-hidden="true"><span className="cat-item__bola" /></span>
        </span>
        <span className="cat-item__resumo">{resumo}</span>

        {/* Os exemplos como etiquetas, e não como frase: a pessoa precisa
            RECONHECER o que vem, e uma lista separada por vírgula obriga a ler
            tudo para achar o que interessa. */}
        <span className="cat-item__chips">
          {exemplos.map((e) => <span className="cat-chip" key={e}>{e}</span>)}
          <span className="cat-chip cat-chip--mais">e mais</span>
        </span>

        {nota ? (
          <span className="cat-item__nota">
            <CheckCircle size="1.2em" weight="fill" /> {nota}
          </span>
        ) : null}
      </span>
    </label>
  );
}
