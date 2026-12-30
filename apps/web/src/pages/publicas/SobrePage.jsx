import { Link } from "react-router-dom";
import { PaginaPublica } from "../../components/PaginaPublica.jsx";
import { Escritorio } from "../../components/publicas/Equipes.jsx";
import { Escolhas, Planta } from "../../components/publicas/Planta.jsx";

/* ────────────────────────────────────────────────────────────────────────────
   Sobre.

   A página que decide se a pessoa confia. E é a mais fácil de errar: quase toda
   página "Sobre" de SaaS é feita de adjetivos (inovadora, completa, robusta) que
   qualquer concorrente poderia assinar sem trocar uma palavra.

   O que não dá para copiar é POSIÇÃO: o que o produto escolheu não fazer, e por
   quê. É disso que esta página é feita, e as escolhas são reais, estão no código:
   não intermediar negócio, não tocar no dinheiro do aluguel, uma imobiliária nunca
   enxergar dado de outra, e o cliente poder sair levando os dados.
   ──────────────────────────────────────────────────────────────────────────── */

export function SobrePage() {
  return (
    <PaginaPublica titulo="Sobre" descricao="Quem é a Omnimob, o que a plataforma escolheu fazer e o que decidiu deixar de fora, e por quê.">
      <Planta />
      <Escolhas />

      <section className="pp-legenda" data-topo="folha">
        <div>
          <header>
            <h2>Como trabalhamos</h2>
            <p>Nada disso vende sozinho. Mas é o que faz diferença no dia em que alguém precisa de resposta.</p>
          </header>
          <section>
            <h3>Feita aqui</h3>
            <p>Desenvolvida no Brasil, em português, para o mercado brasileiro. O CRECI sai na página de cada imóvel, o CEP preenche o endereço sozinho, o WhatsApp é o canal principal de contato, e os portais atendidos são os que a imobiliária de fato usa.</p>
          </section>
          <section>
            <h3>Separação testada</h3>
            <p>Os testes que tentam cruzar os dados de duas imobiliárias rodam a cada mudança no código. Se um deles conseguir, a mudança não entra.</p>
          </section>
          <section>
            <h3>Registro de quem fez o quê</h3>
            <p>Cada coisa criada, alterada ou excluída fica anotada, com o nome da pessoa, o dia e a hora.</p>
          </section>
          <section>
            <h3>Senha que ninguém lê</h3>
            <p>Ela é guardada de forma irreversível. Nem a nossa equipe consegue ver.</p>
          </section>
        </div>
      </section>

      <section className="pp-equipes" data-topo="lilas">
        <h2>Para quem é</h2>
        <ul>
          <li>
            <Escritorio lado={1} zoom={0.62} />
            <h3>Corretor autônomo</h3>
            <p>Que precisa de presença digital própria, sem depender do site da imobiliária em que atua.</p>
          </li>
          <li>
            <Escritorio lado={2} zoom={0.44} />
            <h3>Imobiliária pequena e média</h3>
            <p>Que quer sair da planilha sem entrar num sistema de gestão pesado.</p>
          </li>
          <li>
            <Escritorio lado={3} zoom={0.325} />
            <h3>Equipe em crescimento</h3>
            <p>Que já sente falta de saber de quem é cada lead e o que já foi feito com ele.</p>
          </li>
          <li>
            <div className="pp-terreno"><span>Ainda não construído</span></div>
            <h3>Administração de locação</h3>
            <p>Se a sua operação é principalmente repasse ao proprietário, régua de cobrança e DIMOB, a Omnimob ainda não é a ferramenta certa. Preferimos dizer agora.</p>
          </li>
        </ul>
      </section>

      <section className="pp-entre" data-topo="latao">
        <h2>Pode entrar.</h2>
        <div>
          <p>Dá para testar de graça, sem cartão e sem conversar com ninguém. O ambiente fica pronto em segundos e é seu para mexer à vontade.</p>
          <div className="lp-botoes">
            <Link className="lp-botao" to="/?teste=1">Testar grátis por 14 dias</Link>
            <Link className="lp-botao lp-botao--vazado" to="/vitrines">Ver as vitrines no ar</Link>
            <Link className="lp-botao lp-botao--vazado" to="/contato">Conversar antes</Link>
          </div>
        </div>
      </section>
    </PaginaPublica>
  );
}
