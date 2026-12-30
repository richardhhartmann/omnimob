import { Link } from "react-router-dom";
import { WHATSAPP_DA_OMNIMOB } from "../../utils/whatsappDaOmnimob";
import { comEscrita } from "./Escrita.jsx";
import { Ondas } from "./Ondas.jsx";

const juntar = (...partes) => partes.filter(Boolean).join(", ");

/** Só avaliação real publicada no super-admin. A página não a desenha abaixo de MINIMO_DA_PAREDE. */
export function Relatos({ relatos }) {
  return (
    <section className="lp-secao lp-relatos" id="relatos" data-topo="folha">
      <Ondas de="latao" />
      <h2>Quem usa conta.</h2>
      <ul>
        {relatos.slice(0, 6).map((r) => (
          <li key={r.chave}>
            <blockquote>{r.relato?.length <= 280 ? r.relato : r.frase}</blockquote>
            <p><strong>{r.nome}</strong>{juntar(r.cargo, r.imobiliaria, r.cidade, r.uf)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

const DUVIDAS = [
  ["Preciso de alguém técnico para montar a vitrine?", "Não. Você arrasta os blocos, troca as cores, sobe um banner e escreve os textos direto na página. O que aparece no editor é o que o visitante vê."],
  ["Já uso outro sistema. Dá para trazer meus imóveis e clientes?", "Dá, e você não vai redigitar nada sozinho. Ao começar o teste, diga que já tem uma imobiliária: perguntamos qual sistema você usa, o que precisa vir junto (imóveis e fotos, clientes, leads, equipe) e como os dados podem sair de lá."],
  ["O que muda de um plano para o outro?", "Imóveis, vitrine, leads, clientes, usuários e relatórios já vêm no Básico. O Profissional acrescenta o envio aos portais, a divulgação no WhatsApp, o tour 360° e o domínio próprio. A inteligência artificial é do Premium."],
  ["Como os leads chegam até mim?", "Quem preenche o contato na vitrine vira um lead no painel, ligado ao imóvel que estava vendo, e você recebe um e-mail na hora. Na tela de cada imóvel dá para acompanhar visualizações, leads e vendas."],
  ["Quem pode acessar o painel da minha imobiliária?", "Só quem você cadastrar. O convite vai por e-mail, e você monta os cargos escolhendo o que cada um abre."],
  ["A vitrine funciona bem no celular?", "Sim. A página se ajusta ao tamanho da tela, e você confere como ela fica no celular antes de publicar. Se quiser, escolhe blocos que só aparecem no celular ou só no computador."],
  ["A Omnimob publica direto no Facebook e no Instagram?", "Ainda não. Essa publicação depende de uma aprovação da Meta e só será anunciada aqui quando estiver liberada para todos. Hoje o imóvel vai para os portais e para o WhatsApp, e o link colado numa postagem mostra a foto e o preço."],
  ["Os dados da minha imobiliária ficam separados dos das outras?", "Ficam. Cada imobiliária tem os próprios imóveis, usuários, leads e vitrine, e não enxerga nada das outras."],
];

export function Duvidas() {
  return (
    <section className="lp-secao lp-duvidas" id="faq" data-topo="folha">
      <div>
        <h2>O que costumam perguntar antes de testar.</h2>
        <p>Ficou outra dúvida? Chame no <a href={WHATSAPP_DA_OMNIMOB} target="_blank" rel="noreferrer">WhatsApp</a> ou <Link to="/contato">escreva para a gente</Link>.</p>
      </div>
      <div className="lp-duvidas__lista">
        {DUVIDAS.map(([pergunta, resposta]) => (
          <details key={pergunta}><summary>{comEscrita(pergunta)}</summary><div><p>{comEscrita(resposta)}</p></div></details>
        ))}
      </div>
    </section>
  );
}
