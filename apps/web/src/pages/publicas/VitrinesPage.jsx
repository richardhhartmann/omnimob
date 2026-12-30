import { useEffect, useState } from "react";
import { PaginaPublica } from "../../components/PaginaPublica.jsx";
import { acervo, NA_RUA, Rua } from "../../components/publicas/Rua.jsx";
import { api } from "../../api";

/* ────────────────────────────────────────────────────────────────────────────
   Vitrines publicadas.

   A única página deste conjunto que não poderia ser escrita: ela é lida do
   banco. Cada loja da rua é uma imobiliária que está no ar agora, com o número
   real de imóveis ativos e a foto do último anúncio publicado.

   É a resposta para a pergunta que toda landing de SaaS deixa sem resposta
   ("mas fica bom mesmo?") e é o tipo de prova que nenhuma página gerada
   consegue inventar, porque exige clientes de verdade.

   ── POR QUE AS LOJAS LEVAM PARA FORA ──

   Cada uma abre a vitrine da imobiliária no domínio dela. Perder a visita para
   o cliente é o ponto: quem chegou aqui está avaliando o resultado, e ver o
   resultado inteiro convence mais do que qualquer captura de tela nossa.
   ──────────────────────────────────────────────────────────────────────────── */

export function VitrinesPage() {
  const [estado, setEstado] = useState("carregando"); // carregando | pronto | erro
  const [vitrines, setVitrines] = useState([]);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let vivo = true;
    setEstado("carregando");
    api.listarVitrinesPublicas()
      .then((r) => {
        if (!vivo) return;
        setVitrines(r.vitrines || []);
        setEstado("pronto");
      })
      .catch(() => { if (vivo) setEstado("erro"); });
    return () => { vivo = false; };
  }, [tentativa]);

  const outras = vitrines.slice(NA_RUA);

  return (
    <PaginaPublica titulo="Vitrines feitas na Omnimob" descricao="Vitrines digitais publicadas por imobiliárias que usam a Omnimob. Veja resultados reais antes de decidir.">
      {/* `data-topo` fica fora do que se remonta quando os dados chegam: o cabeçalho procura estes trechos uma vez só. */}
      <div data-topo="ceu">
        <Rua key={estado} estado={estado} vitrines={vitrines} aoTentar={() => setTentativa((n) => n + 1)} />
      </div>

      <div data-topo="folha">
        {outras.length ? (
          <section className="pp-outras">
            <h2>Mais portas abertas</h2>
            <ul>
              {outras.map((v) => (
                <li key={v.slug}><a href={v.endereco} target="_blank" rel="noreferrer"><strong>{v.nome}</strong>{acervo(v)}</a></li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="pp-balcao">
          <h2>Por trás do balcão</h2>
          <dl>
            <div>
              <dt>O que se vê é o que vai ao ar</dt>
              <dd>Todas saíram do mesmo editor. Cabeçalho, destaque, grade de imóveis, depoimento, mapa e botão são arrastados para o lugar. Cores, letras e textos são da imobiliária.</dd>
            </div>
            <div>
              <dt>Um acervo só</dt>
              <dd>A vitrine lê os mesmos imóveis do painel. Imóvel novo entra na página e no arquivo que os portais buscam, de uma vez.</dd>
            </div>
            <div>
              <dt>Endereço e marca da imobiliária</dt>
              <dd>A vitrine nasce num endereço da Omnimob e, a partir do plano Profissional, pode ir para o domínio próprio. O logo no alto é o dela; o nosso nome só assina uma linha embaixo do rodapé.</dd>
            </div>
          </dl>
        </section>
      </div>
    </PaginaPublica>
  );
}
