import { useCallback, useEffect, useState } from "react";
import { useBotaoDeNovo } from "../../utils/registroDeNovo";
import { TeclaDeAtalho } from "../../components/ContextoDeAtalhos.jsx";
import { useOutletContext } from "react-router-dom";
import { Plus, Copy, PencilSimple, Trash, Broadcast, CheckCircle, XCircle, Eye } from "@phosphor-icons/react";
import { api } from "../../api";
import { PageHeader, EmptyState } from "../../components/adminUi";
import { ConviteDeCriacao } from "../../components/ConviteDeCriacao";
import { CANAIS_FLOW, canalRotulo, dataCurta, desdeQuando } from "../../utils/flow";
import { SelectCustom } from "../../components/SelectCustom.jsx";
import { useConfirm } from "../../components/ConfirmModal";
import { SkeletonPaineis } from "../../components/Skeleton";

/* ────────────────────────────────────────────────────────────────────────────
   FONTES DE CAPTAÇÃO — os endereços que os portais chamam.

   ── UMA FONTE POR CANAL, E NÃO UM ENDEREÇO SÓ ──

   É a decisão que molda esta tela inteira. Com um webhook único, vazar a URL do
   ZAP daria a quem a tivesse o poder de injetar lead falso dizendo que veio do
   Facebook. Com uma fonte por canal, revogar o ZAP não derruba o resto — e o
   diagnóstico consegue responder "qual portal parou".

   ── O DIAGNÓSTICO É METADE DA TELA ──

   Toda integração por webhook quebra em silêncio. O portal muda o formato do
   corpo, ninguém avisa, e o sintoma é "paramos de receber leads" descoberto
   três semanas depois. Por isso guardamos o corpo CRU de cada chamada e a tela
   o mostra: sem ele não há como descobrir o que mudou, e os leads daquelas
   semanas estão perdidos.
   ──────────────────────────────────────────────────────────────────────────── */

const NOVA = { nome: "", canal: "ZAP", abrirNegocio: true };

export function CaptacaoPage({ session }) {
  const { confirm, modal } = useConfirm();
  /* O "N" desta tela clica ESTE botao — as telas do Flow nao usam o `BtnNovo`,
     que e quem registra o atalho no resto do painel. Ver `useBotaoDeNovo`. */
  const novoRef = useBotaoDeNovo();
  const tenantSlug = session?.tenant?.slug;
  const showToast = useOutletContext()?.showToast;

  const [fontes, setFontes] = useState([]);
  const [liberado, setLiberado] = useState(true);
  const [eventos, setEventos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [falhou, setFalhou] = useState(false); // sem resposta não dá para dizer que está vazio
  const [criando, setCriando] = useState(false);
  const [nova, setNova] = useState(NOVA); // com `id`, é uma que já existe

  const carregar = useCallback(() => {
    if (!tenantSlug) return;
    Promise.all([
      api.listarFontesCaptacao(tenantSlug),
      api.eventosCaptacao(tenantSlug).catch(() => ({ eventos: [] })),
    ])
      .then(([f, e]) => { setFontes(f.fontes || []); setLiberado(f.liberado); setEventos(e.eventos || []); setFalhou(false); })
      .catch((err) => { setFalhou(true); showToast?.(err.message || "Não consegui carregar.", "error"); })
      .finally(() => setCarregando(false));
  }, [tenantSlug]);

  useEffect(() => { carregar(); }, [carregar]);

  const fechar = () => { setCriando(false); setNova(NOVA); };

  async function criar(e) {
    e.preventDefault();
    if (!nova.nome.trim()) { showToast?.("Dê um nome à fonte.", "error"); return; }
    try {
      const { id, ...campos } = nova;
      if (id) await api.salvarFonteCaptacao(tenantSlug, id, campos);
      else await api.criarFonteCaptacao(tenantSlug, campos);
      fechar();
      showToast?.(id ? "Fonte atualizada. A URL continua a mesma." : "Fonte criada. Copie a URL e cole no painel do portal.");
      carregar();
    } catch (err) {
      showToast?.(err.message || "Não consegui salvar a fonte.", "error");
    }
  }

  async function copiar(texto, oque) {
    try {
      await navigator.clipboard.writeText(texto);
      showToast?.(`${oque} copiado.`);
    } catch {
      /* Área de transferência bloqueada (http, permissão negada). Um prompt com
         o texto selecionável é a saída que sempre funciona — melhor que um
         toast de erro para uma operação que a pessoa consegue fazer à mão. */
      window.prompt(`Copie o ${oque.toLowerCase()}:`, texto);
    }
  }

  /* A coleção INTEIRA vazia — e com o formulário fechado, senão o convite
     brigaria com o formulário que ele mesmo acabou de abrir.

     O plano que não libera a captação NÃO conta como vazio: ali a resposta não
     é "crie a primeira", é o aviso de degrau que já existe logo abaixo. Um
     convite a criar o que o plano não permite é a pior forma de anunciar um
     upgrade. */
  const semNenhuma = !carregando && !falhou && liberado && !criando && fontes.length === 0;

  return (
    <div data-tour="flow-captacao">
      {modal}
      <PageHeader
        title="Fontes de captação"
        subtitle="Cada portal e cada campanha ganha um endereço próprio. O lead entra sozinho, vira negócio e cai na fila do corretor."
        /* Sai em dois casos, e por razões diferentes: com a tela vazia, porque o
           convite logo abaixo já traz o botão dele; com o formulário ABERTO,
           porque "Nova fonte" apontando para um formulário que já está na tela
           não tem para onde levar — ele alternava o mesmo painel, e um botão
           que fecha o que acabou de abrir lê como defeito. Quem desiste usa o
           "Cancelar" do próprio formulário, que é onde a pessoa está olhando.
           Mesma regra que Modelos de minuta já segue com `editando`. */
        action={
          liberado && !semNenhuma && !criando ? (
            <button type="button" ref={novoRef} className="btn-primary" onClick={() => setCriando(true)}>
              <Plus size={15} weight="bold" style={{ marginRight: 6 }} /> Nova fonte
              <TeclaDeAtalho acao="global.novo" className="tecla-atalho--no-botao" />
            </button>
          ) : null
        }
      />

      {!liberado ? (
        <div className="flow-aviso">
          <span className="flow-aviso__icone"><Broadcast size={16} weight="fill" /></span>
          <span>
            A captação automática entra a partir do plano <strong>Profissional</strong>. No seu plano
            atual os negócios continuam sendo criados à mão, e o funil funciona igual.
          </span>
        </div>
      ) : null}

      {criando && liberado ? (
        <form className="glass-panel flow-form" onSubmit={criar} style={{ marginBottom: 18 }}>
          <div className="flow-form__dupla">
            <label className="flow-campo">
              <span>Nome da fonte</span>
              <input
                value={nova.nome}
                onChange={(e) => setNova((n) => ({ ...n, nome: e.target.value }))}
                placeholder="Ex.: ZAP — anúncios de venda"
                autoFocus
              />
            </label>
            <label className="flow-campo">
              <span>Canal</span>
              <SelectCustom
                value={nova.canal}
                onChange={(v) => setNova((n) => ({ ...n, canal: v }))}
                ariaLabel="Canal da fonte"
                options={CANAIS_FLOW.map((c) => ({ value: c.key, label: c.rotulo }))}
              />
            </label>
          </div>
          <label className="flow-check">
            <input
              type="checkbox" className="sw"
              checked={nova.abrirNegocio}
              onChange={(e) => setNova((n) => ({ ...n, abrirNegocio: e.target.checked }))}
            />
            <span>
              Abrir um negócio no funil para cada lead
              {/* Desligar é o caso da campanha de captação de PROPRIETÁRIO —
                  ela encheria o funil de vendas de gente que quer anunciar. */}
              <small>Desligue em campanhas de captação de imóvel: elas trazem quem quer anunciar, não comprar.</small>
            </span>
          </label>
          <div className="flow-form__acoes">
            <button type="submit" className="btn-primary">{nova.id ? "Salvar" : "Criar fonte"}</button>
            <button type="button" className="flow-btn-fantasma" onClick={fechar}>Cancelar</button>
          </div>
        </form>
      ) : null}

      {carregando ? (
        <SkeletonPaineis count={3} linhas={3} />
      ) : criando ? (
        /* ── O formulário fica SOZINHO ─────────────────────────────────────
           Criar uma fonte é escolher um nome e um canal para um portal que
           ainda não existe aqui — a lista das que já existem não ajuda em nada
           nessa decisão, e empurra o formulário para o alto da tela com o
           "Criar fonte" perdido no meio de um monte de cartão.

           O diagnóstico logo abaixo CONTINUA: ele é o oposto, ajuda mesmo —
           quem está cadastrando a fonte do ZAP quer ver se o ZAP já bateu na
           porta. */
        null
      ) : falhou && !fontes.length ? (
        <EmptyState mensagem="As fontes de captação não carregaram." acaoLabel="Tentar de novo" onAcao={() => { setCarregando(true); carregar(); }} />
      ) : semNenhuma ? (
        <ConviteDeCriacao
          plena
          accent="#ec0b5b"
          icone={<Broadcast size={34} weight="duotone" />}
          titulo="Pronto para cadastrar sua primeira fonte de captação?"
          texto="Cada portal e cada campanha ganha um endereço próprio. Você cola essa URL no painel do portal, e o lead passa a entrar sozinho: vira negócio no funil e cai na fila do corretor, sem ninguém digitar nada."
          acaoLabel="Cadastrar fonte"
          onAcao={() => setCriando(true)}
          tourId="flow-captacao-nova"
        />
      ) : fontes.length === 0 ? (
        /* Sobrou o caso do plano sem captação: ali não há o que criar, e o
           aviso de degrau logo acima já explicou por quê. */
        <EmptyState mensagem="Nenhuma fonte cadastrada." />
      ) : (
        <div className="flow-fontes">
          {fontes.map((f) => (
            <article key={f.id} className="glass-panel flow-fonte">
              <header>
                <div>
                  <strong>{f.nome}</strong>
                  <span className="flow-fonte__canal">{canalRotulo(f.canal)}</span>
                </div>
                <label className="flow-fonte__interruptor" title={f.ativa ? "Desativar" : "Ativar"}>
                  <input
                    type="checkbox" className="sw" checked={f.ativa}
                    onChange={async (e) => {
                      try { await api.salvarFonteCaptacao(tenantSlug, f.id, { ativa: e.target.checked }); carregar(); }
                      catch (err) { showToast?.(err.message, "error"); }
                    }}
                  />
                </label>
              </header>

              <div className="flow-fonte__campo">
                <span>URL do webhook</span>
                <code>{f.url}</code>
                <button type="button" onClick={() => copiar(f.url, "Endereço")}><Copy size={13} /></button>
              </div>
              <div className="flow-fonte__campo">
                <span>Segredo de assinatura</span>
                {/* Recuperável, ao contrário da chave de API. Ver o comentário em
                    `GET /flow/captacao/fontes`: ele ASSINA, não autentica
                    sozinho, e quem configura volta semanas depois para
                    reconfigurar. */}
                <code className="is-segredo">{f.segredo}</code>
                <button type="button" onClick={() => copiar(f.segredo, "Segredo")}><Copy size={13} /></button>
              </div>

              <footer>
                <span>
                  {f.totalRecebido} aceito(s) · {f.totalRecusado} recusado(s)
                  {f.ultimoEventoEm ? ` · último ${desdeQuando(f.ultimoEventoEm)}` : " · nunca chamado"}
                </span>
                <span className="flow-fonte__acoes">
                  {!f.abrirNegocio ? <em>só registra lead</em> : null}
                  <button
                    type="button" aria-label={`Editar ${f.nome}`} title="Editar"
                    onClick={() => { setNova({ id: f.id, nome: f.nome, canal: f.canal, abrirNegocio: f.abrirNegocio }); setCriando(true); window.scrollTo(0, 0); }}
                  ><PencilSimple size={13} /></button>
                  <button
                    type="button" className="is-perigo" aria-label={`Remover ${f.nome}`} title="Remover"
                    onClick={async () => {
                      if (!(await confirm(`O portal deixa de conseguir entregar leads por "${f.nome}": a URL para de responder.`, "Remover fonte"))) return;
                      try { await api.removerFonteCaptacao(tenantSlug, f.id); carregar(); }
                      catch (err) { showToast?.(err.message, "error"); }
                    }}
                  ><Trash size={13} /></button>
                </span>
              </footer>
            </article>
          ))}
        </div>
      )}

      {/* ── O diagnóstico ─────────────────────────────────────────────────── */}
      {eventos.length ? (
        <section className="glass-panel flow-bloco" style={{ marginTop: 20 }}>
          <h3>Últimas chamadas recebidas</h3>
          <p className="flow-bloco__nota">
            O corpo cru de cada chamada fica guardado por 90 dias. É ele que responde por que um
            portal parou de entregar lead — sem isso, a resposta seria um palpite.
          </p>
          <ul className="flow-eventos">
            {eventos.map((ev) => (
              <li key={ev.id} className={`is-${ev.status.toLowerCase()}`}>
                <span className="flow-eventos__marca">
                  {ev.status === "ACEITO" ? <CheckCircle size={14} weight="fill" />
                    : ev.status === "DUPLICADO" ? <Eye size={14} />
                    : <XCircle size={14} weight="fill" />}
                </span>
                <span className="flow-eventos__fonte">{ev.fonte?.nome || "—"}</span>
                <span className="flow-eventos__quando">{dataCurta(ev.createdAt)}</span>
                <span className="flow-eventos__status">{ev.erro || ev.status.toLowerCase()}</span>
                <details className="flow-eventos__corpo">
                  <summary>corpo recebido</summary>
                  <pre>{JSON.stringify(ev.payload, null, 2)}</pre>
                </details>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
