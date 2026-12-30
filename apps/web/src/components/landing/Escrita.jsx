/* A escrita do logo, sem o prédio, no lugar do nome no meio de um texto. Pega a cor e a altura da letra em volta
   (`base.css`), e o nome continua ali por extenso para o leitor de tela, a busca e quem copia a frase. No meio da frase as letras ficam
   juntas, como as do texto; no cabeçalho e no rodapé (`aberta`), espaçadas como no logo, com o espaço largo (`&ensp;`) em volta.
   A pontuação que vem colada vai dentro, para não cair na outra linha. */

import { LETRAS } from "./letras.js";

// O "flow" de `public/omnimob_flow.png`, na medida de `LETRAS`.
const FLOW = "M573.6 129.8C574.3 123.9 577.8 115.9 581.4 110.9C586.1 110.4 591 110.8 595.3 108.1C606.4 100.9 619.7 59.2 624 45.5C618.7 44.3 612.5 45.2 607 44.2C608.6 38.1 611.2 31.6 614.4 26C620.2 24 626.5 25.3 632.3 23.5C635.3 19.7 636.7 15.1 638.8 10.8C645.3 -2.6 655 -14 670.8 -14.5C677.3 -14.8 684.5 -13.9 690.3 -11.3C689.8 -5.5 686.3 2.1 682.6 6.6C679.2 6.4 675.8 5.4 672.3 5.5C662.6 5.7 659 16.4 656.4 24.1L669.9 25L662.4 44.3L649 45.2C645.1 49.8 643.4 56 641.2 61.7C637.9 70.1 634.4 78.5 631.2 87C623.7 107.2 616.1 130.4 590.8 131.8C584.7 132.2 579.2 132.2 573.6 129.8ZM839.2 31.9C832.7 30.4 828 34.3 822.1 36.8C819 33 815.4 28.4 812.6 24.2C818.8 16.3 829 11.7 839.2 12.4C844.8 12.7 850.3 14.7 854.6 18.3C870.9 31.9 859.9 56.7 860 73.9C869.3 62.8 875.8 28.8 893.3 27.7C896.5 27.4 899.8 28 902 30.6C908.6 38.4 904.8 62.4 906.8 73.1C916.1 61 896.1 89.4 907.7 72.4C910 69.1 911.3 64.4 912.9 60.7C921.2 42 929.5 15.6 954 14.8C958.4 14.6 962.5 14.3 966.4 15.7C964.4 21.1 962.4 26.8 959.5 31.7C955.5 32.5 951.7 33.2 948.4 35.9C932.8 48.9 929.4 99.5 903.5 97.4C897 96.9 893.3 92 891.3 86.3C887.9 76.6 890.4 66.2 888.5 56.6C882.3 70.3 878.5 91.4 862.2 96.8C858.2 98.2 853.5 98.2 849.6 96.7C828.3 88.6 851.9 45.2 839.2 31.9ZM762.7 96.6C750.9 92.8 742.8 84 740.6 71.6C739 62.9 740.5 53.8 744.2 45.8C763.2 5.5 830.7 16.8 816.5 65.9C810 88.6 785.2 101.6 762.7 96.6ZM682.5 45.9C678.5 44.7 674.2 44.9 669.9 44.4L677.3 25.9C681.7 24.9 686.3 25.1 690.5 23.5C697.8 11.6 698.2 -4 708.6 -14.5C712.3 -18.2 717 -20.2 722 -21.2C727.4 -22.3 732.7 -21.3 737.5 -18.8C743.1 -15.8 747.1 -11.2 749.2 -5.1C755.8 14.7 738.3 33.1 721.7 40.8C716.8 43.1 711.5 43.9 706.4 45.4C701.8 53.3 695.5 66.9 700.8 75.4C711.6 80 722.4 68.1 731.8 64.2C732.6 67.3 732.8 70.9 733.6 74.2C734.2 77.1 735.4 79.8 736.1 82.6C722.4 98.3 682.8 104.9 677.6 77.9C674.9 64 680.4 58.1 682.5 45.9ZM783.3 76.2C793 71.8 799.3 61.6 795.4 50.8C793.8 46.1 789.7 43 784.9 41.9C757 36 751.9 85.1 783.3 76.2ZM728.9 -1.4C727.4 -1.7 726.5 -2.3 725 -1.9C717.8 0 713.6 15.3 712.7 21.5C718.9 21.9 707.6 22.2 714.1 22C721.3 21.9 735.7 7.6 730.7 0.1C730.2 -0.6 729.4 -0.8 728.9 -1.4Z";

const Escrita = ({ nome, letras, largura, flow = 0, aberta, children }) => {
  const junta = aberta ? 0 : 40; // quanto cada letra chega perto da anterior, e `flow`, a palavra dele do "omni"
  const recuo = junta * (letras.length - 1) + (aberta ? 0 : flow);
  const margem = aberta ? 0 : 8; // a que toda letra de fonte tem do lado
  return (
    <span className="lp-escrita">
      <span className="lp-so-leitor">{nome}</span>
      <svg viewBox={`${-margem} 0 ${largura - recuo + margem} 100`} aria-hidden="true">
        <g>{letras.map((d, n) => <path key={n} d={d} transform={`translate(${-junta * n})`} />)}</g>
        {flow ? <path d={FLOW} transform={`translate(${-recuo})`} /> : null}
      </svg>{children}
    </span>
  );
};
export const Omnimob = (resto) => <Escrita nome="Omnimob" letras={LETRAS} largura={1009} {...resto} />;
export const Omniflow = (resto) => <Escrita nome="Omniflow" letras={LETRAS.slice(0, 4)} largura={967} flow={67} {...resto} />;

const MARCAS = { Omnimob, Omniflow };
/** Um texto com os dois nomes trocados pela escrita. Endereço (`contato@omnimob.app`) fica como está. */
export const comEscrita = (texto, aberta) => texto.split(/(Omnimob|Omniflow)/).map((parte, n) => {
  const Marca = MARCAS[parte];
  return Marca ? <Marca key={n} aberta={aberta} /> : parte;
});
