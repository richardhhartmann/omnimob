import { useState } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";

/* A comissão que o visitante calcula com os números dele. O desenho é um prédio: a fachada é o preço inteiro,
   as janelas acesas são a comissão, e a luz delas se abre na divisão. */

const EXEMPLO = { porcentagem: "6", preco: "890.000", partes: ["40", "60"] };
const PARTES = ["Rafael Nunes, corretor", "Casa Aurora, imobiliária"];
const JANELAS = [1e4, 2e4, 5e4, 1e5, 2e5, 5e5, 1e6]; // quanto vale cada uma, em reais: a fachada nunca passa de 120

export const comPontos = (n) => n.toLocaleString("pt-BR");
export const numero = (texto) => Number(texto.replace(/\./g, "").replace(",", "."));

/** A mesma regra do produto (`api/src/services/flow/comissoes.js`), em reais cheios: a parte da casa é o resto, e a soma sempre fecha. */
export function dividir(preco, porcentagem, doCorretor) {
  const total = Math.round((preco * porcentagem) / 100);
  const corretor = Math.round((total * doCorretor) / 100);
  return { total, corretor, casa: total - corretor };
}

// O que foi digitado vira o texto do campo. `null` é "isso não entra", e o campo fica como estava.
export const lerPorcentagem = (bruto) => {
  const t = bruto.replace(".", ",").replace(/[^\d,]/g, "");
  return /^\d{0,3}(,\d{0,2})?$/.test(t) && numero(t) <= 100 ? t : null;
};
export const lerPreco = (bruto) => {
  const digitos = bruto.replace(/,.*|\D/g, "");
  return digitos.length > 8 ? null : digitos && comPontos(Number(digitos));
};

function Numero({ texto, exemplo, ler, aoMudar, teclado }) {
  const digitar = (ev) => {
    const campo = ev.target;
    const novo = ler(campo.value) ?? texto;
    // O cursor conta do fim: os pontos de milhar entram pela esquerda. Apagar só um ponto não muda o número, e o cursor pula por ele.
    const pulo = novo === texto && ev.nativeEvent.inputType === "deleteContentBackward" ? 1 : 0;
    const cursor = Math.max(0, novo.length - (campo.value.length - campo.selectionStart) - pulo);
    campo.value = novo; // antes do React, que mandaria o cursor para o fim
    campo.setSelectionRange(cursor, cursor);
    aoMudar(novo);
  };
  return (
    <input
      type="text" inputMode={teclado} autoComplete="off" value={texto} onChange={digitar}
      onBlur={() => { if (!texto) aoMudar(exemplo); }}
      style={{ width: `calc(${Math.max(texto.length, 1)}ch + 26px)` }}
    />
  );
}

export function Comissao() {
  const [porcentagem, setPorcentagem] = useState(EXEMPLO.porcentagem);
  const [preco, setPreco] = useState(EXEMPLO.preco);
  // Um lado da divisão é o que falta ao outro. `lado` é o que foi digitado: 0 é o corretor, 1 é a casa.
  const [parte, setParte] = useState({ lado: 0, texto: EXEMPLO.partes[0] });
  const digitada = numero(parte.texto);
  const partes = parte.lado ? [100 - digitada, digitada] : [digitada, 100 - digitada];
  const [p, valor] = [numero(porcentagem), numero(preco)];
  const { total, corretor, casa } = dividir(valor, p, partes[0]);
  const janela = JANELAS.find((j) => valor / j <= 120);

  return (
    <div className="lp-comissao" style={{ "--fatia": p / 100, "--parte": partes[0] / 100, "--janelas": Math.max(valor / janela, 1), "--letras": comPontos(total).length + 3 }}>
      <p className="lp-comissao__conta">
        <label>Comissão de <Numero texto={porcentagem} exemplo={EXEMPLO.porcentagem} ler={lerPorcentagem} aoMudar={setPorcentagem} teclado="decimal" />%</label>{" "}
        <label>sobre o preço de R$ <Numero texto={preco} exemplo={EXEMPLO.preco} ler={lerPreco} aoMudar={setPreco} teclado="numeric" /></label>
      </p>
      <strong className="lp-comissao__total">R$ <span data-valor={total}>{comPontos(total)}</span></strong>
      <div aria-hidden="true">
        <div className="lp-fachada" />
        <div className="lp-feixe"><span>Cada janela são R$ {janela < 1e6 ? `${janela / 1000} mil` : "1 milhão"} do preço</span></div>
      </div>
      <div className="lp-barra">
        {partes.map((n, lado) => (
          <label key={lado}>
            <span className="lp-so-leitor">Parte {lado ? "da imobiliária" : "do corretor"}</span>
            <Numero texto={lado === parte.lado ? parte.texto : comPontos(n)} exemplo={EXEMPLO.partes[lado]} ler={lerPorcentagem} aoMudar={(texto) => setParte({ lado, texto })} teclado="decimal" />%
          </label>
        ))}
        <i className="lp-barra__puxador"><CaretLeft size={14} weight="bold" /><CaretRight size={14} weight="bold" /></i>
        {/* Quem se arrasta é o controle do navegador, invisível por cima do puxador. Pelo teclado, os dois campos já fazem o mesmo. */}
        <input type="range" min="20" max="80" step="any" tabIndex={-1} aria-hidden="true" value={partes[0]} onChange={(ev) => setParte({ lado: 0, texto: String(Math.round(ev.target.value)) })} />
      </div>
      <output className="lp-partes">
        {[corretor, casa].map((n, lado) => <span key={lado}><b>R$ {comPontos(n)}</b>{PARTES[lado]}</span>)}
      </output>
    </div>
  );
}
