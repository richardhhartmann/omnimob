import { useEffect, useState } from "react";
import { Armchair, CaretLeft, CaretRight } from "@phosphor-icons/react";
import { api } from "../api.js";
import { Modal } from "./Modal.jsx";
import { SelectCustom } from "./SelectCustom.jsx";
import "./MobiliarFoto.css";

/* ────────────────────────────────────────────────────────────────────────────
   "Mobiliar com IA": a foto do cômodo vazio volta com móveis, e a pessoa compara
   as duas puxando a cortina antes de aceitar. É a mesma cena da landing.

   A aceita entra no cadastro como foto NOVA, e a original fica: quem visita o
   imóvel vazio precisa poder ver o imóvel vazio. O aviso "imagem ilustrativa" é
   gravado nos pixels, e não num campo, porque assim ele acompanha a foto na
   vitrine, nos portais e nas redes.
   ──────────────────────────────────────────────────────────────────────────── */

// As chaves são as de `AMBIENTES` e `ESTILOS`, em `api/services/aiService.js`.
const AMBIENTES = [["auto", "O que a foto mostrar"], ["sala", "Sala de estar"], ["jantar", "Sala de jantar"], ["quarto", "Quarto de casal"], ["infantil", "Quarto infantil"], ["escritorio", "Escritório"], ["varanda", "Varanda"]];
const ESTILOS = [["contemporaneo", "Contemporâneo"], ["escandinavo", "Escandinavo"], ["classico", "Clássico"], ["industrial", "Industrial"]];
const opcoes = (lista) => lista.map(([value, label]) => ({ value, label }));

const AVISO = "Imagem ilustrativa: móveis por IA";
const LADO = 2048; // o tamanho em que a IA devolve

function desenhar(src, pintar) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous"; // a foto salva vem do Cloudinary, e sem isto o canvas não deixa ler os pixels
    img.onload = () => {
      const escala = Math.min(1, LADO / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.naturalWidth * escala);
      canvas.height = Math.round(img.naturalHeight * escala);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      pintar?.(ctx, canvas);
      resolve(canvas);
    };
    img.onerror = () => reject(new Error("Não consegui ler esta foto. Baixe o arquivo e envie de novo."));
    img.src = src;
  });
}

function carimbar(ctx, { width, height }) {
  const letra = Math.round(Math.max(width, height) * 0.0155);
  const margem = letra * 1.4;
  ctx.font = `600 ${letra}px "Schibsted Grotesk", system-ui, sans-serif`;
  const largura = ctx.measureText(AVISO).width + letra * 1.6;
  const alto = letra * 2.1;
  ctx.fillStyle = "rgb(11 10 22 / 0.72)";
  ctx.beginPath();
  ctx.roundRect(margem, height - margem - alto, largura, alto, letra * 0.5);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "middle";
  ctx.fillText(AVISO, margem + letra * 0.8, height - margem - alto / 2);
}

export function MobiliarFoto({ foto, tenantSlug, aoUsar, aoFechar }) {
  const [ambiente, setAmbiente] = useState("auto");
  const [estilo, setEstilo] = useState("contemporaneo");
  const [criando, setCriando] = useState(false);
  const [erro, setErro] = useState("");
  const [pronta, setPronta] = useState(null); // { url, file, restantes }
  const [corte, setCorte] = useState(50);
  useEffect(() => () => { if (pronta) URL.revokeObjectURL(pronta.url); }, [pronta]);

  async function mobiliar() {
    setErro("");
    setCriando(true);
    try {
      const original = (await desenhar(foto.previewUrl)).toDataURL("image/jpeg", 0.88);
      const { imagem, restantes } = await api.mobiliarFotoIA(tenantSlug, { imagem: { base64: original, mimeType: "image/jpeg" }, ambiente, estilo });
      const final = await desenhar(`data:${imagem.mimeType};base64,${imagem.base64}`, carimbar);
      const blob = await new Promise((ok) => final.toBlob(ok, "image/jpeg", 0.92));
      const file = new File([blob], "mobiliada-por-ia.jpg", { type: "image/jpeg" });
      setPronta({ file, url: URL.createObjectURL(blob), restantes });
      setCorte(50);
    } catch (e) {
      setErro(e.message || "Não consegui mobiliar agora. Tente de novo em instantes.");
    } finally {
      setCriando(false);
    }
  }

  return (
    <Modal
      aoFechar={aoFechar}
      ocupado={criando}
      largura={760}
      titulo="Mobiliar com IA"
      subtitulo="Para fotos de cômodos vazios. A foto original continua no anúncio."
      adorno={<Armchair size={22} weight="fill" color="var(--accent)" />}
      acoes={<>
        {pronta ? <button type="button" className="btn-secundario" onClick={mobiliar} disabled={criando}>Tentar outra</button> : null}
        {pronta
          ? <button type="button" className="btn-principal" onClick={() => aoUsar(pronta.file)} disabled={criando}>Usar esta foto</button>
          : <button type="button" className="btn-principal" onClick={mobiliar} disabled={criando}>{criando ? "Mobiliando…" : "Mobiliar"}</button>}
      </>}
    >
      <div className={`mob-foto${criando ? " is-criando" : ""}`}>
        <img src={foto.previewUrl} alt="Foto original" />
        {pronta ? (
          <>
            <img className="mob-depois" src={pronta.url} alt="A mesma foto, mobiliada por IA" style={{ clipPath: `inset(0 ${100 - corte}% 0 0)` }} />
            <span className="mob-puxador" style={{ left: `${corte}%` }} aria-hidden="true"><i><CaretLeft size={14} weight="bold" /><CaretRight size={14} weight="bold" /></i></span>
            <input type="range" min="0" max="100" value={corte} onChange={(e) => setCorte(Number(e.target.value))} aria-label="Comparar: à esquerda a mobiliada, à direita a original" />
          </>
        ) : null}
      </div>

      <div className="mob-escolhas">
        <label><span>Ambiente</span><SelectCustom value={ambiente} options={opcoes(AMBIENTES)} onChange={setAmbiente} disabled={criando} ariaLabel="Ambiente" /></label>
        <label><span>Estilo</span><SelectCustom value={estilo} options={opcoes(ESTILOS)} onChange={setEstilo} disabled={criando} ariaLabel="Estilo" /></label>
      </div>
      {erro ? <p className="mob-erro" role="alert">{erro}</p> : null}
      <p className="mob-nota" role="status">
        {criando ? "Escolhendo os móveis. Pode levar até um minuto."
          : pronta ? `Confira se portas, janelas e paredes continuam iguais. ${pronta.restantes === 1 ? "Resta 1 foto" : `Restam ${pronta.restantes} fotos`} neste mês.`
          : "A foto pronta leva o aviso de imagem ilustrativa, porque os móveis não fazem parte do imóvel."}
      </p>
    </Modal>
  );
}
