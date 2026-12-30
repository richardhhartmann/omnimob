/* ────────────────────────────────────────────────────────────────────────────
   O ensaio. No Windows, o Chrome compila cada tipo de pintura (uma sombra, um
   degradê, a foto girada) na primeira vez que ele aparece, e a tela para enquanto
   isso, por até 0,3 s. Na página inteira eram 3 s de engasgo, e só na primeira
   visita, que numa página de vendas é quase toda visita.

   Então, enquanto a pessoa lê, uma cópia invisível de cada cena percorre a linha
   do tempo dela. Quando a pessoa rola, o ensaio espera.
   ──────────────────────────────────────────────────────────────────────────── */

/* De quanto em quanto da linha do tempo a cópia posa: a página inteira por alto, que já pega quase tudo, e depois
   de perto. São números quebrados para as peças caírem fora do pixel cheio, como na rolagem. */
const PASSOS = [14.3, 3.7];
const CHEGADA = 2600; // a medição da máquina acaba antes disso
const SOSSEGO = 400; // quanto tempo sem rolar é "parou para ler"

const cenas = [];
let poses = null;
let rolouEm = 0;
const rolou = () => { rolouEm = performance.now(); };

function* percorrer() {
  for (const passo of PASSOS) {
    for (const cena of cenas) {
      cena.palco.style.display = ""; // o roteiro mede as peças
      const { tl } = (cena.montada ??= cena.montar());
      let prontas = false;
      Promise.allSettled([...cena.palco.querySelectorAll("img")].map((i) => i.decode())).then(() => { prontas = true; });
      while (!prontas) yield cena;
      for (let t = 0; t < tl.duration(); t += passo) { tl.time(t); yield cena; }
    }
  }
}

function andar() {
  const lendo = performance.now() - rolouEm > SOSSEGO && !document.querySelector("[data-chegando]"); // a cidade ainda acordando
  const { value: emCena, done } = lendo && cenas.length ? poses.next() : {};
  if (done || !cenas.length) {
    poses = null;
    window.removeEventListener("scroll", rolou);
    [...cenas].forEach((c) => c.cancelar());
    return;
  }
  cenas.forEach((c) => { c.palco.style.display = c === emCena ? "" : "none"; });
  requestAnimationFrame(() => requestAnimationFrame(andar)); // um quadro pinta, o outro só chega com ele pronto
}

/** `copia` é a seção clonada antes de o roteiro esconder as peças; `montar` monta a cena nela. Devolve quem cancela. */
export function ensaiar(copia, montar) {
  const palco = document.createElement("div");
  palco.className = "lp lp-ensaio";
  palco.style.display = "none";
  palco.inert = true;
  copia.removeAttribute("id");
  palco.append(copia);
  document.body.append(palco);
  const cancelar = () => {
    const n = cenas.indexOf(cena);
    if (n < 0) return;
    cenas.splice(n, 1);
    cena.montada?.parar();
    palco.remove();
  };
  const cena = { palco, montar, cancelar };
  cenas.push(cena);
  if (!poses) {
    poses = percorrer();
    window.addEventListener("scroll", rolou, { passive: true });
    setTimeout(andar, CHEGADA);
  }
  return cancelar;
}
