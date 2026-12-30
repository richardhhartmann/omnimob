import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { gsap } from "gsap";
import { MINIMO, useCapacidade } from "../utils/capacidadeDaMaquina";
import { useMarcaDoAcesso } from "../utils/marcaDoAcesso";
import { criarCidade } from "./landing/cidade.js";
import "./landing/base.css";
import "./CascaDeAcesso.css";

/* ────────────────────────────────────────────────────────────────────────────
   A casca das telas de acesso: login, super-admin, senha nova e convites.

   É uma só porque, na tela de entrada, qualquer diferença entre uma e outra parece
   golpe. O que muda é o `tom`:
     · cliente: o prédio da landing no fim da tarde, em roxo e latão;
     · admin: a cidade inteira, de noite, quase sem cor. É a única pista, antes de
       digitar, de que esta não é a porta do cliente.

   A cidade é a mesma da landing (`landing/cidade.js`), vista por recortes de papel.
   Cada letra digitada acende janelas, a senha recusada apaga todas, e quem entra
   mergulha na janela 142. Sem movimento, ela fica parada; no celular, é uma faixa no alto.

   Quando dá para saber a imobiliária antes do login, o logo do canto é o dela.
   ──────────────────────────────────────────────────────────────────────────── */
export function CascaDeAcesso({ tom = "cliente", titulo, descricao, error, aviso, nota, rodape, onSubmit, saindo, children }) {
  const marca = useMarcaDoAcesso(tom === "cliente");
  const form = useRef(null);
  const [letras, setLetras] = useState(0);
  // A cada render, e sem lista: os campos são de cada página, e quem preenche pode ser o navegador.
  useEffect(() => setLetras([...form.current.elements].reduce((n, campo) => n + (campo.value?.length || 0), 0)));

  return (
    <main className={`lp ax ax--${tom}${saindo ? " is-saindo" : ""}`}>
      <Cena tom={tom} letras={letras} error={error} saindo={saindo} />
      <div className="ax-coluna">
        {marca ? (
          /* Sem link: aqui ele levaria o corretor da imobiliária para a página de vendas da Omnimob. */
          <div className="ax-marca">
            {marca.logoUrl ? <img src={marca.logoUrl} alt={marca.nome} /> : <b>{marca.nome}</b>}
            <small>acesso por Omnimob</small>
          </div>
        ) : (
          <Link to="/" className="ax-marca ax-marca--nossa" aria-label="Omnimob, início"><img src="/tipo_header_alt_credito.webp" alt="" /></Link>
        )}

        <form ref={form} className="ax-form" onSubmit={onSubmit}>
          <h1>{titulo}</h1>
          {descricao ? <p>{descricao}</p> : null}
          {/* "Sessão encerrada" é o desfecho de algo que a pessoa pediu, e não uma falha: os dois recados convivem. */}
          {aviso ? <p className="ax-recado" role="status">{aviso}</p> : null}
          {error ? <p className="ax-recado ax-recado--erro" role="alert">{error}</p> : null}
          {children}
          {nota ? <p className="ax-nota">{nota}</p> : null}
          {rodape}
        </form>

        {tom === "cliente" ? (
          <nav className="ax-legal" aria-label="Documentos e contato">
            <Link to="/termos">Termos</Link>
            <Link to="/privacidade">Privacidade</Link>
            <Link to="/contato">Contato</Link>
          </nav>
        ) : null}
      </div>
    </main>
  );
}

export function Campo({ rotulo, dica, ...entrada }) {
  return (
    <label className="ax-campo">
      <span>{rotulo}</span>
      <input {...entrada} />
      {dica ? <small>{dica}</small> : null}
    </label>
  );
}

/** Marca o caminho que funcionou neste computador da última vez (`utils/ultimoAcesso`). É dica: não preenche nem reordena nada. */
export function UltimoUtilizado({ marcado, children }) {
  if (!marcado) return children;
  return (
    <div className="ax-ultimo">
      <small>Usado da última vez</small>
      <div>{children}</div>
    </div>
  );
}

const CEUS = {
  cliente: { hora: 18.9, afasta: 0, passeio: 0.25 },
  admin: { hora: 20, afasta: 1, passeio: 0.6 },
};

/* Os recortes, da cidade para o formulário, numa tela de 860 × 900 que começa no fim da coluna. Cada um cobre tudo à sua esquerda. */
const RECORTES = [
  "M-2000-60H392C395-43 401 11 410 40C419 69 443 95 446 116C449 137 442 157 430 166C418 175 388 160 372 172C356 184 338 216 334 238C330 260 339 287 350 304C361 321 389 323 400 340C411 357 417 380 416 404C415 428 402 460 392 486C382 512 364 534 354 560C344 586 338 616 334 644C330 672 331 704 332 730C333 756 340 777 342 800C344 823 343 843 342 870C341 897 337 945 336 960H-2000ZM256 520C262 519 272 519 276 530C280 541 277 567 280 586C283 605 293 624 294 642C295 660 293 682 284 694C275 706 253 716 238 716C223 716 200 704 194 692C188 680 193 660 200 644C207 628 231 616 238 598C245 580 237 551 240 538C243 525 250 521 256 520Z",
  "M-2000-60H290C294-42 305 18 312 46C319 74 333 91 334 108C335 125 332 138 318 148C304 158 270 155 252 170C234 185 215 214 212 236C209 258 223 281 236 300C249 319 279 331 290 352C301 373 305 402 302 424C299 446 288 464 272 482C256 500 222 509 204 530C186 551 171 579 164 606C157 633 159 661 164 690C169 719 186 751 196 778C206 805 220 820 226 850C232 880 231 942 232 960H-2000ZM250 214C255 210 269 208 278 212C287 216 296 228 303 240C310 252 321 273 322 282C324 291 318 295 312 294C306 293 295 282 287 275C279 268 269 259 262 252C255 245 248 240 246 234C244 228 245 218 250 214Z",
  "M-2000-60H258C254-41 241 24 234 56C227 88 227 113 216 130C205 147 190 152 170 156C150 160 113 145 96 154C79 163 65 193 66 212C67 231 80 255 100 268C120 281 164 272 186 288C208 304 229 337 232 362C235 387 222 415 204 438C186 461 142 477 124 498C106 519 99 542 98 566C97 590 107 614 116 642C125 670 144 699 150 732C156 765 153 802 152 840C151 878 147 940 146 960H-2000ZM56 338C61 332 73 328 84 330C95 332 109 347 122 352C135 357 158 353 164 358C170 363 167 374 160 380C153 386 133 386 122 392C111 398 104 414 96 416C88 418 83 410 76 402C69 394 55 377 52 366C49 355 51 344 56 338Z",
  "M-2000-60H222C223-44 230 9 226 34C222 59 214 79 196 88C178 97 144 79 118 86C92 93 61 103 42 132C23 161 10 218 6 262C2 306 9 348 20 394C31 440 55 493 70 540C85 587 101 631 108 676C115 721 112 765 114 812C116 859 119 935 120 960H-2000Z",
];

function Cena({ tom, letras, error, saindo }) {
  const anda = useCapacidade().nivel !== MINIMO;
  const raiz = useRef(null);
  const tela = useRef(null);
  const cidade = useRef(null);
  // `luz` quase zero, e não zero: o halo da 142 já nasce pintado. Pela primeira vez na saída, ele parava o mergulho por 0,3 s no Windows.
  const estado = useRef({ ...CEUS[tom], fachada: true, com142: true, mergulho: 0, sobe: 0, luz: 0.011, acesas: 0 }).current;
  const desenhar = () => cidade.current.desenhar(estado);
  const acesas = Math.min(1, 0.26 + letras * 0.04);

  useEffect(() => {
    cidade.current = criarCidade(tela.current);
    const observador = new ResizeObserver(() => { cidade.current.medir(2); desenhar(); });
    observador.observe(tela.current);
    return () => { observador.disconnect(); gsap.killTweensOf(estado); };
  }, []);

  useEffect(() => {
    gsap.to(estado, { acesas, duration: anda ? 0.9 : 0.01, onUpdate: desenhar, overwrite: true });
  }, [acesas, anda]);

  useEffect(() => {
    if (error && anda) gsap.to(estado, { keyframes: [{ acesas: 0, duration: 0.12 }, { acesas, duration: 0.8, delay: 0.15 }], onUpdate: desenhar, overwrite: true });
  }, [error]);

  useEffect(() => {
    if (!saindo || !anda) return;
    gsap.timeline({ onUpdate: desenhar }).to(estado, { luz: 1, acesas: 1, duration: 0.25, overwrite: true }).to(estado, { mergulho: 1, duration: 0.88, ease: "power1.in" }, 0.05);
  }, [saindo]);

  // As camadas acompanham o ponteiro, as de perto mais que as de longe; quem amacia é a transição do CSS.
  useEffect(() => {
    if (!anda) return undefined;
    const olhar = (ev) => {
      raiz.current.style.setProperty("--px", (ev.clientX / window.innerWidth - 0.5).toFixed(3));
      raiz.current.style.setProperty("--py", (ev.clientY / window.innerHeight - 0.5).toFixed(3));
    };
    window.addEventListener("pointermove", olhar);
    return () => window.removeEventListener("pointermove", olhar);
  }, [anda]);

  return (
    <div ref={raiz} className={`ax-cena${anda ? " is-animada" : ""}`} aria-hidden="true">
      <canvas ref={tela} />
      {RECORTES.map((d) => <svg key={d} viewBox="0 0 860 900" preserveAspectRatio="none"><path fillRule="evenodd" d={d} /></svg>)}
    </div>
  );
}
