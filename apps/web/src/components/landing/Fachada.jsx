import "./fachada.css";

const FOLHAS = ["imovel-1", "mini-varanda", "sala-p", "mini-quarto", "imovel-2", "mini-banheiro"];

/* A letra da placa encolhe com o nome; do 17º caractere em diante ele já ocupa duas linhas. */
const corpoDaPlaca = ({ length }) => (length > 16 ? Math.min(36, 968 / length) : Math.min(42, 600 / length));

/** A frente de uma loja, dentro de um `.lm-loja`: a do teste, no modal, e as da rua das vitrines. `letras` acende a
 *  placa letra a letra; o que se vê pelo vidro vem em `children`. */
export const Fachada = ({ nome, letras, endereco, children }) => (
  <>
    <span className="lm-parede" />
    <span className="lm-placa" style={{ fontSize: corpoDaPlaca(nome) }}>
      <span>{letras ? [...nome].map((letra, i) => <i key={i}>{letra}</i>) : nome}</span>
    </span>
    <svg className="lm-lampadas" viewBox="0 0 376 60" width="376" height="60">
      <linearGradient id="lm-facho" x2="0" y2="1"><stop stopColor="#ffd994" stopOpacity="0.5" /><stop offset="1" stopColor="#ffd994" stopOpacity="0" /></linearGradient>
      {[64, 188, 312].map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <path className="lm-facho" d="M-12 26-58 112H58L12 26z" fill="url(#lm-facho)" />
          <path d="M-1.6 0h3.2v13h-3.2zM-5 12H5l9 14h-28z" fill="#0d0a1c" />
        </g>
      ))}
    </svg>
    <div className="lm-vidros">{children}</div>
    <span className="lm-toldo" />
    <span className="lm-babado" style={{ fontSize: Math.min(14.5, 800 / endereco.length) }}>{endereco}</span>
  </>
);

/** A loja que ainda vai abrir: a vitrine montada e a porta à espera da chave. */
export const Interior = ({ porta = "Falta só a chave" }) => (
  <>
    <div className="lm-vitrine">
      {FOLHAS.map((foto) => <span key={foto}><img src={`/landing/${foto}.webp`} alt="" loading="lazy" /></span>)}
    </div>
    <div className="lm-entrada"><span>{porta}</span></div>
  </>
);
