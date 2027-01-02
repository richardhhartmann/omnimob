// Placeholders de carregamento (skeleton) com shimmer, usados enquanto os GETs
// das páginas de listagem não retornam. O shimmer vem da classe .skeleton-block
// (definida em styles.css).

export function Skeleton({ width = "100%", height = 14, radius = 8, style }) {
  return <div className="skeleton-block" style={{ width, height, borderRadius: radius, flexShrink: 0, ...style }} />;
}

// Linha de KPIs/estatísticas (topo de Clientes, Leads…).
export function SkeletonStats({ count = 4, minWidth = 190 }) {
  return (
    <div className="ui-numeros" style={{ display: "grid", gridTemplateColumns: `repeat(auto-fit, minmax(${minWidth}px, 1fr))`, gap: "16px", marginBottom: "24px" }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="glass-panel" style={{ padding: "18px 20px", display: "flex", alignItems: "center", gap: "14px" }}>
          <Skeleton width={40} height={40} radius={11} />
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "9px", minWidth: 0 }}>
            <Skeleton width="65%" height={9} />
            <Skeleton width="40%" height={18} />
          </div>
        </div>
      ))}
    </div>
  );
}

// Lista de linhas em glass-panel (Clientes, Usuários, Leads, Cargos).
export function SkeletonListRows({ count = 5 }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="glass-panel" style={{ display: "flex", alignItems: "center", gap: "14px", padding: "16px 18px" }}>
          <Skeleton width={42} height={42} radius="50%" />
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "9px", minWidth: 0 }}>
            <Skeleton width={`${38 + (i % 3) * 8}%`} height={13} />
            <Skeleton width={`${55 + (i % 2) * 10}%`} height={10} />
          </div>
          <Skeleton width={72} height={24} radius={999} style={{ opacity: 0.7 }} />
          <Skeleton width={34} height={34} radius={9} />
        </div>
      ))}
    </div>
  );
}

// Cadastro aberto para EDITAR enquanto os dados não chegam. No lugar do
// formulário vazio, que se confunde com o de criar.
export function SkeletonFormulario({ campos = 5 }) {
  return (
    <section className="glass-panel" role="status" aria-label="Carregando o cadastro" style={{ display: "grid", gap: "20px" }}>
      {Array.from({ length: campos }).map((_, i) => (
        <div key={i} style={{ display: "grid", gap: "9px" }}>
          <Skeleton width={90 + (i % 3) * 30} height={11} />
          <Skeleton height={42} radius={10} />
        </div>
      ))}
    </section>
  );
}

// Grade de cards (Portfólio de imóveis).
export function SkeletonCards({ count = 6, minWidth = 320 }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${minWidth}px, 1fr))`, gap: "24px" }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="glass-panel" style={{ padding: 0, overflow: "hidden" }}>
          <Skeleton width="100%" height={180} radius={0} />
          <div style={{ padding: "18px", display: "flex", flexDirection: "column", gap: "12px" }}>
            <Skeleton width="80%" height={15} />
            <Skeleton width="50%" height={11} />
            <div style={{ display: "flex", gap: "8px", marginTop: "2px" }}>
              <Skeleton width={54} height={20} radius={6} />
              <Skeleton width={54} height={20} radius={6} />
              <Skeleton width={54} height={20} radius={6} />
            </div>
            <Skeleton width="45%" height={20} style={{ marginTop: "4px" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── Relatórios ─────────────────────────────────────────────────────────────
   Três formatos, um por tela de Relatórios. Cada um imita o ESQUELETO do que
   vai chegar — a fileira de números, as barras do funil, as linhas da tabela —
   e não um retângulo genérico: skeleton que não tem a forma do conteúdo é só
   uma tela cinza piscando, e o olho não ganha nada em ficar olhando para ela.

   Vieram no lugar de "Somando o período…" e "Somando o mês…". Texto de espera
   diz que algo acontece; o skeleton diz o que vem, e o layout não pula quando
   os dados chegam. */

/** Fileira de números (relatório mensal, totais do funil e das comissões). */
export function SkeletonNumeros({ count = 4 }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "26px" }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} style={{ display: "flex", flexDirection: "column", gap: "8px", minWidth: "104px" }}>
          <Skeleton width={`${52 + (i % 3) * 14}px`} height={24} />
          <Skeleton width={`${76 + (i % 2) * 22}px`} height={10} />
        </div>
      ))}
    </div>
  );
}

/** Relatório mensal: números + a lista de imóveis mais vistos. */
export function SkeletonRelatorioMensal() {
  return (
    <div style={{ display: "grid", gap: "20px" }}>
      <SkeletonNumeros count={5} />
      <Skeleton width="46%" height={11} />
      <div style={{ display: "grid", gap: "9px" }}>
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <Skeleton width={12} height={10} />
            <Skeleton width={`${44 + (i % 3) * 12}%`} height={12} />
            <Skeleton width={58} height={10} style={{ marginLeft: "auto" }} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Funil: as três barras que estreitam, e os totais embaixo. */
export function SkeletonFunil() {
  // As larguras caem de propósito — o esqueleto já tem a forma de um funil.
  const larguras = ["100%", "62%", "28%"];
  return (
    <div style={{ display: "grid", gap: "22px" }}>
      <div style={{ display: "grid", gap: "12px" }}>
        {larguras.map((w, i) => (
          <div key={i}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
              <Skeleton width={`${108 + i * 6}px`} height={11} />
              <Skeleton width={64} height={11} />
            </div>
            <Skeleton width={w} height={10} radius={999} />
          </div>
        ))}
      </div>
      <div style={{ paddingTop: "16px", borderTop: "1px solid var(--linha-07, rgba(255,255,255,0.07))" }}>
        <SkeletonNumeros count={3} />
      </div>
    </div>
  );
}

/** Comissões: totais + tabela por corretor. */
export function SkeletonComissoes({ linhas = 4 }) {
  return (
    <div style={{ display: "grid", gap: "20px" }}>
      <SkeletonNumeros count={3} />
      <div style={{ display: "grid", gap: "6px" }}>
        {Array.from({ length: linhas }).map((_, i) => (
          <div
            key={i}
            style={{
              display: "grid", gridTemplateColumns: "1fr 80px 130px 130px", gap: "10px",
              alignItems: "center", padding: "12px", borderRadius: "9px",
              background: "var(--sup-03, rgba(255,255,255,0.03))", border: "1px solid var(--linha-06, rgba(255,255,255,0.06))",
            }}
          >
            <Skeleton width={`${46 + (i % 3) * 14}%`} height={12} />
            <Skeleton width={26} height={11} style={{ marginLeft: "auto" }} />
            <Skeleton width={84} height={11} style={{ marginLeft: "auto" }} />
            <Skeleton width={78} height={11} style={{ marginLeft: "auto" }} />
          </div>
        ))}
      </div>
    </div>
  );
}

/* Texto de espera o leitor de tela lê; bloco cinza, não. */
const ESPERA = { role: "status", "aria-label": "Carregando" };

/** Tabela: o cabeçalho e as linhas, no mesmo painel da `TabelaDaLista`. */
export function SkeletonTabela({ linhas = 6 }) {
  return (
    <div {...ESPERA} className="glass-panel" style={{ padding: 0, overflow: "hidden" }}>
      {Array.from({ length: linhas + 1 }).map((_, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: "4%", padding: i ? "15px 16px" : "12px 16px", borderTop: i ? "1px solid var(--linha-06, rgba(255,255,255,0.06))" : 0 }}>
          <div style={{ flex: 1, display: "grid", gap: "8px" }}>
            <Skeleton width={i ? `${52 + (i % 3) * 14}%` : 70} height={i ? 13 : 9} />
            {i ? <Skeleton width={`${30 + (i % 2) * 12}%`} height={9} /> : null}
          </div>
          {[14, 12, 10].map((w) => <Skeleton key={w} width={`${w}%`} height={i ? 12 : 9} />)}
        </div>
      ))}
    </div>
  );
}

/** Painéis empilhados, com título e linhas (fontes, fila, fichas). */
export function SkeletonPaineis({ count = 3, linhas = 2 }) {
  return (
    <div {...ESPERA} style={{ display: "grid", gap: "12px" }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="glass-panel" style={{ padding: "18px 20px", display: "grid", gap: "13px" }}>
          <Skeleton width={`${30 + (i % 3) * 8}%`} height={14} />
          {Array.from({ length: linhas }).map((_, j) => <Skeleton key={j} width={`${88 - ((i + j) % 3) * 16}%`} height={11} />)}
        </div>
      ))}
    </div>
  );
}

/** Blocos soltos, para dentro de um cartão ou de uma janela. */
export function SkeletonLinhas({ count = 3, height = 44 }) {
  return (
    <div {...ESPERA} style={{ display: "grid", gap: "10px", width: "100%" }}>
      {Array.from({ length: count }).map((_, i) => <Skeleton key={i} height={height} radius={10} />)}
    </div>
  );
}

/** A linha do tempo do Registro de Atividade, com as classes dela. */
export function SkeletonLinhaDoTempo({ count = 8 }) {
  return (
    <div {...ESPERA} className="aud-dia">
      <div className="aud-dia__titulo"><Skeleton width={150} height={11} /></div>
      <div className="aud-lista">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="aud-item">
            <Skeleton width={29} height={29} radius="50%" style={{ marginTop: 6 }} />
            <div className="aud-item__corpo">
              <div className="aud-item__linha" style={{ background: "none" }}>
                <Skeleton width={`${38 + (i % 4) * 9}%`} height={14} style={{ margin: "3px 0" }} />
                <Skeleton width={56} height={11} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** A ficha pública de um imóvel: o palco da foto e as seções. */
export function SkeletonFichaPublica() {
  return (
    <div style={{ display: "grid", gap: "28px" }}>
      <Skeleton height="min(520px, 62vw)" radius={18} />
      <SkeletonPaineis count={2} linhas={3} />
    </div>
  );
}

/* A vitrine antes de saber de quem ela é: sem marca nem cor, só a forma.
   `data-tema` liga o brilho do tema claro, o mesmo do painel. */
export function SkeletonVitrine({ ficha = false, claro = false }) {
  return (
    <main {...ESPERA} data-tema={claro ? "claro" : undefined} style={{ minHeight: "100vh", background: claro ? "#f8fafc" : "#0f172a" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "20px 24px" }}>
        <Skeleton width={150} height={30} />
        <Skeleton width={110} height={36} radius={999} />
      </div>
      <div style={{ maxWidth: "1200px", margin: "0 auto", padding: "32px 24px 80px", display: "grid", gap: "36px" }}>
        {ficha ? <SkeletonFichaPublica /> : (
          <>
            <div style={{ display: "grid", gap: "16px", justifyItems: "center", padding: "40px 0" }}>
              <Skeleton width="min(520px, 80%)" height={40} />
              <Skeleton width="min(360px, 60%)" height={16} />
            </div>
            <SkeletonCards count={6} minWidth={290} />
          </>
        )}
      </div>
    </main>
  );
}

/* ── Pagamento ──────────────────────────────────────────────────────────────
   O formulário do Stripe é um iframe: ele demora a montar e, até montar, não
   ocupa altura nenhuma. Antes havia um "Carregando o campo seguro…" no lugar —
   texto que diz que algo acontece, mas deixa o botão de pagar saltar para cima
   quando o iframe finalmente aparece.

   Este esqueleto tem a forma do formulário de CARTÃO, que é a aba padrão e a de
   todo mundo: número, validade e código lado a lado, país. O boleto pede outros
   campos, e por um instante o desenho não corresponde — o que se ganha em
   troca, a altura reservada e o layout parado, vale mais do que a precisão de
   meio segundo.

   Usado pelo modal do teste e pela parede de conta suspensa. */
export function SkeletonPagamento() {
  const campo = { display: "flex", flexDirection: "column", gap: "8px" };
  return (
    <div style={{ display: "grid", gap: "16px" }} aria-hidden="true">
      <div style={campo}>
        <Skeleton width={112} height={10} />
        <Skeleton width="100%" height={46} radius={10} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
        <div style={campo}>
          <Skeleton width={96} height={10} />
          <Skeleton width="100%" height={46} radius={10} />
        </div>
        <div style={campo}>
          <Skeleton width={118} height={10} />
          <Skeleton width="100%" height={46} radius={10} />
        </div>
      </div>
      <div style={campo}>
        <Skeleton width={38} height={10} />
        <Skeleton width="100%" height={46} radius={10} />
      </div>
    </div>
  );
}
