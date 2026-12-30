import { useState } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";

/* A comissão do 142, com as porcentagens que o visitante quiser; o preço é o do imóvel da história, e não muda.
   O desenho é um prédio: a fachada é o preço inteiro, as janelas acesas são a comissão, e a luz delas se abre na divisão. */

const PRECO = 890000;
const JANELA = 10000; // quanto vale cada uma, em reais
const EXEMPLO = { porcentagem: "6", partes: ["40", "60"] };
const PARTES = ["Rafael Nunes, corretor", "Casa Aurora, imobiliária"];

export const comPontos = (n) => n.toLocaleString("pt-BR");
export const numero = (texto) => Number(texto.replace(",", "."));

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

function Porcentagem({ texto, exemplo, aoMudar }) {
  const digitar = (ev) => {
    const campo = ev.target;
    const novo = lerPorcentagem(campo.value) ?? texto;
    const cursor = Math.max(0, novo.length - (campo.value.length - campo.selectionStart)); // conta do fim: o que não entra some antes dele
    campo.value = novo; // antes do React, que mandaria o cursor para o fim
    campo.setSelectionRange(cursor, cursor);
    aoMudar(novo);
  };
  return (
    <input
      type="text" inputMode="decimal" autoComplete="off" value={texto} onChange={digitar}
      onBlur={() => { if (!texto) aoMudar(exemplo); }}
      style={{ width: `calc(${Math.max(texto.length, 1)}ch + 26px)` }}
    />
  );
}

export function Comissao() {
  const [porcentagem, setPorcentagem] = useState(EXEMPLO.porcentagem);
  // Um lado da divisão é o que falta ao outro. `lado` é o que foi digitado: 0 é o corretor, 1 é a casa.
  const [parte, setParte] = useState({ lado: 0, texto: EXEMPLO.partes[0] });
  const digitada = numero(parte.texto);
  const partes = parte.lado ? [100 - digitada, digitada] : [digitada, 100 - digitada];
  const p = numero(porcentagem);
  const { total, corretor, casa } = dividir(PRECO, p, partes[0]);

  return (
    <div className="lp-comissao" style={{ "--fatia": p / 100, "--parte": partes[0] / 100, "--janelas": PRECO / JANELA, "--letras": comPontos(total).length + 3 }}>
      <p className="lp-comissao__conta">
        <label>Comissão de <Porcentagem texto={porcentagem} exemplo={EXEMPLO.porcentagem} aoMudar={setPorcentagem} />%</label>{" "}
        sobre o preço de R$&nbsp;{comPontos(PRECO)}
      </p>
      <strong className="lp-comissao__total">R$ <span data-valor={total}>{comPontos(total)}</span></strong>
      <div aria-hidden="true">
        <div className="lp-fachada" />
        <div className="lp-feixe"><span>Cada janela são R$ {JANELA / 1000} mil do preço</span></div>
      </div>
      <div className="lp-barra">
        {partes.map((n, lado) => (
          <label key={lado}>
            <span className="lp-so-leitor">Parte {lado ? "da imobiliária" : "do corretor"}</span>
            <Porcentagem texto={lado === parte.lado ? parte.texto : comPontos(n)} exemplo={EXEMPLO.partes[lado]} aoMudar={(texto) => setParte({ lado, texto })} />%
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
