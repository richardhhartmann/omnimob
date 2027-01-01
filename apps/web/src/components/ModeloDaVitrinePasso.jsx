import { useState } from "react";
import { api } from "../api";
import { BUILDER_TEMPLATES } from "./builder/data/templates";
import { PreviaDoModelo } from "./builder/data/PreviaDoModelo.jsx";
import { normalizeShowcaseConfig } from "../utils/showcaseConfig";
import { traduzirParaPuck } from "../puck/traduzirConfig";

/* ────────────────────────────────────────────────────────────────────────────
   O passo do MODELO da vitrine, no assistente de boas-vindas.

   Toda conta nascia com a mesma vitrine — a montagem padrão — e a maioria
   nunca abria o editor para trocar. Aqui a escolha é OBRIGATÓRIA: não há
   "pular", e o "Continuar" só acende com um cartão marcado. Não é rigidez por
   gosto: escolher um modelo é o primeiro gesto de posse sobre a página, e é
   ele que faz a pessoa entender que a vitrine é dela e se edita.

   Os modelos são os MESMOS do editor (`builder/data/templates.jsx`), e é o
   mesmo `config` que a gaveta "Modelos de página" aplica lá. Uma lista própria
   aqui divergiria no primeiro modelo novo. "Em branco" é a montagem mínima:
   cabeçalho, grade de imóveis e rodapé, sem peça nenhuma — para quem prefere
   montar do zero.

   A gravação é a MESMA da vitrine: `PUT /me` com o `showcaseConfig`, já com o
   documento do editor novo (`puck`) traduzido do modelo — o que a primeira
   publicação faria. Sem ele a página ia ao ar pelo formato de coordenadas, que
   no celular copia as posições do computador: duas peças espremidas lado a lado
   e texto colado na borda até alguém publicar pelo editor.
   ──────────────────────────────────────────────────────────────────────────── */

export const MODELO_EM_BRANCO = {
  id: "em-branco",
  name: "Em branco",
  desc: "Só cabeçalho, imóveis e rodapé — você monta o resto",
  primaryColor: "#6366f1",
  secondaryColor: "#d4af37",
  config: { appearanceMode: "dark", widgets: [], hiddenBlocks: ["title", "highlights"] },
};

/** O `showcaseConfig` gravado para um modelo escolhido, a partir do atual. */
export function configDoModelo(atual, modelo) {
  const base = normalizeShowcaseConfig(atual);
  const { puck, ...semPuck } = base;
  /* `modeloEscolhido` é a marca de que este passo foi cumprido: é por ela que
     a recepção seguinte (teste → assinante) não pede a escolha de novo. */
  const novo = { ...semPuck, ...modelo.config, modeloEscolhido: modelo.id };
  return { ...novo, puck: traduzirParaPuck(novo).data };
}

export function ModeloDaVitrinePasso({ tenantSlug, configAtual, aoConcluir, aoAtualizarTenant, voltar, children }) {
  const [escolhido, setEscolhido] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const modelos = [...BUILDER_TEMPLATES, MODELO_EM_BRANCO];

  async function aplicar() {
    const modelo = modelos.find((m) => m.id === escolhido);
    if (!modelo) return;
    setSalvando(true);
    setErro("");
    try {
      const campos = {
        showcaseConfig: configDoModelo(configAtual, modelo),
        primaryColor: modelo.primaryColor,
        secondaryColor: modelo.secondaryColor,
      };
      await api.updateTenantProfile(tenantSlug, campos);
      aoAtualizarTenant?.(campos);
      aoConcluir?.(modelo);
    } catch (e) {
      setErro(e.message || "Não foi possível aplicar o modelo. Tente de novo.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <>
    <div className="lm-corpo">
      {children}
      <div className="mod-grade" role="radiogroup" aria-label="Modelo da vitrine">
        {modelos.map((m) => {
          const ativo = escolhido === m.id;
          return (
            <button
              key={m.id}
              type="button"
              className={`mod-cartao${ativo ? " is-ativo" : ""}`}
              role="radio"
              aria-checked={ativo}
              onClick={() => setEscolhido(m.id)}
              disabled={salvando}
            >
              {m.id === "em-branco" ? (
                <div className="mod-vazio" aria-hidden="true"><span>+</span></div>
              ) : (
                <PreviaDoModelo tpl={m} altura={170} />
              )}
              <strong>{m.name}</strong>
              <em>{m.desc}</em>
            </button>
          );
        })}
      </div>

      {/* O caminho de volta, dito antes de a pessoa decidir: a escolha não é
          para sempre, e saber disso é o que tira o medo de escolher. */}
      <p className="lm-nota">
        Dá para trocar de modelo e mudar cada peça quando quiser: no painel, abra
        <strong> Vitrine › Editar página</strong>. Lá também está a lista completa de modelos.
      </p>

      {erro ? <p className="lm-erro" role="alert">{erro}</p> : null}
    </div>

      {/* Sem cartão marcado o botão fica desligado, com o motivo no `title`; o
          rótulo não muda, para ser o mesmo dos outros passos. */}
      <div className="lm-pe">
        {voltar}
        <button
          type="button"
          className="lp-botao"
          onClick={aplicar}
          disabled={!escolhido || salvando}
          title={escolhido ? undefined : "Escolha um modelo para continuar"}
        >
          {salvando ? "Aplicando…" : "Continuar"}
        </button>
      </div>
    </>
  );
}
