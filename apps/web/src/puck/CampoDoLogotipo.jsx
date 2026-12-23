import { useRef, useState } from "react";
import { uploadLogoWithBackgroundRemoval } from "../utils/uploadToCloudinary";

/* O logotipo no inspetor da Página: enviar o arquivo, ou colar um endereço. O
   envio é o mesmo do assistente de boas-vindas (`PerfilInicialPasso`), que
   também tira o fundo da imagem. */
function Logotipo({ value, onChange, readOnly }) {
  const arquivo = useRef(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const atual = typeof value === "string" ? value : "";

  async function enviar(evento) {
    const escolhido = evento.target.files?.[0];
    evento.target.value = ""; // escolher o mesmo arquivo de novo precisa valer
    if (!escolhido) return;
    setEnviando(true);
    setErro("");
    try {
      onChange((await uploadLogoWithBackgroundRemoval(escolhido)).url);
    } catch {
      setErro("Não consegui enviar esta imagem. Tente outra, em PNG ou JPG.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="editor-field puck-alternador banner-origem">
      <span className="puck-alternador__rotulo">Logotipo</span>
      {atual ? <span className="campo-logo__previa"><img src={atual} alt="Logotipo atual" /></span> : null}
      <button type="button" className="campo-logo__enviar" disabled={readOnly || enviando} onClick={() => arquivo.current?.click()}>
        {enviando ? "Enviando…" : atual ? "Trocar imagem" : "Enviar imagem"}
      </button>
      <input ref={arquivo} type="file" accept="image/*" onChange={enviar} hidden />
      <input
        type="url"
        className="editor-input banner-origem__url"
        placeholder="ou cole um endereço https://…"
        aria-label="Endereço do logotipo"
        value={atual}
        disabled={readOnly || enviando}
        onChange={(e) => onChange(e.target.value.trim())}
      />
      {erro ? <p className="puck-alternador__apoio" role="alert">{erro}</p> : null}
    </div>
  );
}

export const campoLogotipo = {
  type: "custom",
  label: "Logotipo",
  render: ({ value, onChange, readOnly }) => <Logotipo value={value} onChange={onChange} readOnly={readOnly} />,
};
