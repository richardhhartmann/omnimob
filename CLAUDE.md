# Omnimob — Contexto para Claude

## O que é o projeto

**Omnimob** é uma plataforma SaaS multi-tenant de gestão imobiliária, escrita inteiramente em Português. Cada **tenant** é uma imobiliária; cada imobiliária tem seus próprios usuários, imóveis, leads e uma página pública de vitrine personalizável.

O produto tem duas faces:
- **Painel admin** — gestão de imóveis, leads, métricas, publicações sociais
- **Vitrine pública** — showcase personalizado por tenant, com editor drag-and-drop

---

## Os dois MÓDULOS

O produto deixou de ser um sistema só. São dois, dentro do mesmo painel:

| | **Omnimob** | **Omniflow** |
|---|---|---|
| responde | o que a imobiliária TEM | o que ela está FECHANDO |
| conteúdo | acervo, vitrine, leads, clientes, equipe, relatórios | captação por webhook, funil de negócios, minuta, assinatura digital, comissão |
| é | tudo que existia antes desta divisão | o módulo novo |
| acento | latão do logo — `#d4af37` no escuro, `#856518` no claro (`var(--accent)`) | rosa `#ec0b5b` (a cor da palavra "flow" na arte) |
| wordmark | `/tipo_header_alt.png` | `/omnimob_flow.png` |

> **Os nomes de tela e os nomes de código divergem de propósito.** O que o
> cliente lê é **Omnimob** e **Omniflow**; o que o código diz continua sendo
> `HUB` e `FLOW` — enum de `Tenant.modulos`, permissão `acessarFlow`, prefixo
> `/api/flow/*`. Não é dívida: o enum é coluna de banco e o prefixo já está
> colado nos integradores do ZAP e do VivaReal de clientes reais
> (`POST /api/captacao/:chave`). Renomear os dois seria uma migração de
> dados mais um aviso a cada portal, e não uma troca de marca. Por isso os
> comentários deste repositório seguem falando de Hub e Flow: eles descrevem o
> código, e é o código que eles precisam acompanhar.

**Três perguntas, e as três precisam ser sim:**

1. A imobiliária CONTRATOU? → `Tenant.modulos` (`HUB`, `FLOW`)
2. Esta pessoa ALCANÇA? → `Cargo.acessarPainel` / `Cargo.acessarFlow`
3. O PLANO libera o recurso? → `RECURSOS_FLOW`

As três produzem telas diferentes de propósito: "fale com o comercial", "peça
ao administrador" e "faça upgrade" são conversas distintas. Colapsá-las numa
mensagem só ("indisponível") foi a primeira tentativa e estava errada.

Existe usuário **só-Hub**, **só-Flow** e **híbrido** — os cargos `Jurídico` e
`Financeiro` do catálogo nascem só-Flow, e existirem prova que o arranjo é
previsto e não efeito colateral de desmarcar caixas.

**A moldura não troca.** `AdminLayout` é UM: `ds-head`, `ds-head--link`,
`ds-foot` e a barra que abre no hover são os mesmos elementos nos dois módulos.
O que muda é o conteúdo da `<nav>` (`components/navegacaoDoPainel.jsx`) e o
acento. Um segundo layout seria a armadilha que o editor de vitrine já caiu duas
vezes.

**Fonte única:** `apps/web/src/utils/modulos.js` (tela) e
`apps/api/src/services/modulos.js` (servidor, que é quem protege). Mesmo arranjo
que `planos.js` tem com `planoMiddleware.js`.

**Ligar o Flow numa conta de dev:** `npm run modulos -- --slug=X --flow --aplicar`
(em `apps/api`). Em produção quem liga é a assinatura — o pacote escolhido vira
`Tenant.modulos` em `fidelizarTrial`.

---

## Monorepo

```
omnimob/
├── apps/
│   ├── api/    ← Express + Prisma + PostgreSQL (porta 4000)
│   └── web/    ← React + Vite (porta 5173)
├── package.json  ← npm workspaces ("apps/*"), script "dev" roda os dois com concurrently
```

**Rodar tudo:** `npm run dev` (raiz)
**Só API:** `npm run dev:api`
**Só web:** `npm run dev:web`

---

## Backend (`apps/api`)

| Item | Detalhe |
|------|---------|
| Framework | Express 4 + ES modules |
| Banco | PostgreSQL (Supabase) |
| ORM | Prisma 6 |
| Auth | JWT (7 dias), bcryptjs |
| Validação | Zod |
| Rate limit | 20 req/15min (auth), 300 req/min (geral) |
| Porta | 4000 (env `PORT`) |

**Entry point:** `apps/api/src/server.js`

**Rotas:**
- `POST /api/auth/login`
- `POST /api/auth/demo` — **o "ver por dentro" da landing**. Sem senha: devolve
  a sessão do Administrador da imobiliária `DEMO_TENANT_SLUG`, com escopo
  `demo` no token (45 min) e `demo: true` no corpo. O `requireAuth` recusa
  **qualquer método que não seja leitura** para esse escopo (403
  `SOMENTE_DEMO`) — a conta é compartilhada por todo visitante, e é o
  servidor que garante que ninguém a altera; esconder botão seria vitrine. No
  painel, `session.demo` troca o convite do tour pelo tour **obrigatório**
  (sem "×", sem Esc), não monta o assistente de boas-vindas nem os tours de
  tela, e mostra a faixa "nada é salvo". Página: `/demo` (`DemoPage`); só
  desktop, porque o tour não roda abaixo de 900px. Teste em `test/demo.test.js`.
  **A demo É o tour**: a sessão vive no `sessionStorage` (morre com a aba), o
  fim do tour só oferece "criar o teste grátis" ou "voltar à página inicial",
  e os dois encerram a sessão — não existe passeio livre pela conta de exemplo.
  O tour bloqueia a interação por ouvinte de CAPTURA no documento, não só pela
  lâmina: apagar a div pelo DevTools não libera a tela. **A imobiliária de
  demonstração não se apaga**: `services/tenantProtegido.js` (o slug de
  `DEMO_TENANT_SLUG` e o literal `demonstracao`) é lido pelo
  `DELETE /api/admin/tenants/:id` (403 `TENANT_PROTEGIDO`, antes do Stripe),
  pela faxina de trials (`slug notIn`) e pela tela, que troca o "Excluir" por
  um selo
- `/api/tenants/*` — perfil, configuração do tenant
- `/api/properties/*` — CRUD de imóveis, imagens, métricas (inclui `POST /:id/ai/gerar`)
- `/api/leads/*` — leads do tenant (dono, estágio do funil, histórico e notas).
  `GET /api/leads?parados=1` filtra os **esquecidos** (regra em
  `services/leadsParados.js`); mover para `PERDIDO` exige `motivoPerda`;
  `POST /api/leads` cadastra à mão quem ligou ou passou na loja (`source: "manual"`);
  `GET /api/leads/funil` é o funil de ATENDIMENTO — até onde cada lead chegou,
  motivos de perda, tempo de 1º retorno, por corretor. É outro funil que o de
  `/api/vendas/resumo` (marketing: visita → lead → venda)
- `/api/auditoria/*` — trilha de quem fez o quê (só leitura; permissão `verAuditoria`)
- `/api/chamados/*` — **o suporte, do lado da imobiliária**: abrir, listar,
  ler a conversa (`GET /:numero`), responder (`POST /:numero/mensagens`) e
  reabrir. Sem `requirePermissao` de propósito — pedir ajuda é de qualquer
  pessoa da equipe. **Cada um vê os seus**; o Administrador vê os da equipe
  com `?todos=1`. `GET /pendentes` (`{ aguardando, novidades }` — o selo
  vermelho do avatar) e `GET /novidades` (o que mudou desde que o dono abriu;
  regra em `Chamado.vistoClienteEm`). `POST /:numero/status` é o "Já resolvi"
  do cliente. Chamado aberto pela equipe dentro da conta (o "Entrar" do
  super-admin, marca `suporte` no token) nasce **interno**: some para o
  cliente e para quem não é Administrador da plataforma, e vai por e-mail para
  `CHAMADOS_INTERNOS_EMAIL`. Porte do sistema de chamados do VYA O número do chamado é sequencial e GLOBAL, então toda
  busca é `findFirst` com o `tenantId`: o #12 de uma imobiliária é vizinho do
  #13 de outra, e o de fora responde 404. A régua de status e o e-mail moram
  em `services/chamados.js`, que o `/api/admin/chamados/*` também usa
- `/api/avaliacoes/*` — **"O que você está achando da Omnimob?"**. `GET /minha`
  diz se é para perguntar (quem decide é o servidor: não para quem já
  respondeu, conta em TRIAL, suporte dentro da conta ou demonstração); `POST /`
  grava a nota (1 a 5), uma por pessoa. A tela pergunta a cada 5 operações, ao
  SAIR da tela onde trabalhou (`utils/pulsoAvaliacao.js`, contador próprio ao
  lado do pulso do trial). Lida na aba Avaliações do super-admin
- `/api/novidades/*` — **as Novidades da semana**, do lado da imobiliária:
  `GET /pendente` (o comunicado que abre sozinho, uma vez por pessoa, nos 14
  dias depois de publicado), `GET /` e `GET /:chave` (Ajuda › Notas de versão)
  e `POST /:chave/visto` (quem viu, até onde, quanto tempo). O servidor corta o
  que cada um vê por `modulo` e `permissao`. `PUT /api/novidades/rascunho/:chave`
  é a porta da rotina de terça, com `Bearer NOVIDADES_TOKEN`, montada ANTES.
  Com a publicação automática ligada (`NovidadeConfig`, chave na aba), o
  rascunho já sai publicado. A aba só EDITA o que a rotina entregou — não há
  "começar a semana à mão" (o rascunho ficava preso à semana errada). Fluxo
  inteiro em `docs/novidades/README.md`
- `/api/comunicados/*` — **o aviso avulso** da Omnimob ("manutenção no
  sábado"), para um cliente ou para todos: `GET /pendente` (o mais antigo que a
  pessoa não viu, ativo e no prazo; nunca para demonstração ou suporte) e
  `POST /:id/visto`. Abre uma vez por pessoa (`ComunicadoAvulso`). Os avisos
  do painel — comunicado, Novidades, pedido de e-mail — fazem FILA pelo
  registro de tour (`utils/tourAtivo.js › quandoSemTour`): o aberto segura os
  outros
- `/api/editor-vitrine/*` — **o rascunho, a publicação e as versões do editor
  de vitrine** (`editarPagina`). O autosave grava um RASCUNHO
  (`RascunhoVitrine`, um por imobiliária) que a vitrine pública não lê; só
  `POST /publicar` leva ao ar, mesclando no `showcaseConfig` QUE ESTÁ NO BANCO
  (e não na cópia de quando a tela abriu) e gravando uma `VersaoVitrine` (teto
  de 30). Cada gravação manda a `versao` do rascunho em que se baseou: a velha
  recebe 409 `CONFLITO_DE_VERSAO` — dois editores abertos não se apagam mais.
  As opções de página e o cadastro passam por lista fechada de chaves.
  `test/editorVitrine.test.js`
- `PUT /api/auth/minha-barra` — **a barra lateral personalizada** da pessoa
  (porte do VYA): seções ("Favoritos") com as telas que ela mais usa e qual
  está ligada, em `Usuario.barraLateral`; volta na sessão como
  `usuario.barraLateral`. O servidor só cobra o formato
  (`services/barraLateral.js`); a regra mora em `utils/barraLateral.js` e o
  editor em `components/PersonalizarBarra.jsx`. A mesma seção vale nos dois
  módulos; a busca, o ícone da tela e o histórico continuam lendo a barra
  inteira. Não existe na demonstração
- `PUT /api/auth/meu-email` — o **pedido de e-mail** (`PedidoDeEmail`, no
  máximo a cada 7 dias): quem está sem e-mail cadastra o próprio. Só
  PREENCHE — trocar um e-mail existente é do administrador, porque é o caminho
  da recuperação de senha. O login e o `/auth/me` passaram a mandar `email`
- `/api/perfis-busca/*` — o que cada cliente procura + cruzamento com o acervo nos dois sentidos
- `/api/catalogos` — **os tipos de contrato, os campos de área e os grupos de
  atributos** que cada imobiliária cria, edita e exclui em Categoria de Imóvel
  (`ItemCatalogo`, `services/catalogosDoImovel.js`; escreve quem tem
  `gerenciarImoveis`). Os de fábrica nascem na primeira leitura. O tipo de
  contrato criado aponta para uma `base` do enum, que é o que portais, busca e
  "/mês" leem (`Property.tipoContrato`, copiado da base). Área criada mora em
  `Property.areasExtras`, pela chave; não vai aos portais. Grupo é guardado
  pelo nome no atributo: renomear leva todos. `Tenant.tiposContrato` só serve
  de semente
- `/api/clientes/*`, `/api/usuarios/*`, `/api/cargos/*` — ERP. **Usuário novo
  nasce sem senha e é ativado por e-mail**: `POST /api/usuarios` exige e-mail e
  manda o convite (link de uso único de 24 h, o mesmo token do "esqueci a
  senha" — `assinarTokenRecuperacao`); `POST /:id/convite` reenvia. O login e
  o `definir-senha` recusam conta sem senha (`precisaAtivar`) — antes, quem
  soubesse o login definia a senha no "primeiro acesso". **O login aceita
  login ou e-mail**; e-mail não é único (o dono de duas imobiliárias), então
  com vários candidatos quem decide a conta é a senha. `test/conviteUsuario.test.js`
- `/api/admin/*` — painel super-admin (tenants, billing); provisionamento via `provisioningService`.
  **Tem cargo**: `CargoSuperAdmin` com permissão por ABA (`verTenants`,
  `verChamados`, `verTutoriais`, `verAvaliacoes`, `verNovidades`,
  `verComunicados`, `verUso`, `verInteressados`, `verEmails`, `verAcessos`,
  `verUsuarios`, `verCargos`, `verAuditoria`, `verSeguranca`) e por AÇÃO (`entrarNoTenant`,
  `editarTenant`, `excluirTenant`, `resolverChamado`, `gerenciarUsuarios`,
  `publicarNovidades`, `encerrarSessoes`). A aba **Versionamento** não tem permissão: todo cargo
  vê. A aba vai no endereço (`/admin?aba=chamados`) e cada aba, depois de
  aberta, fica montada (escondida) — a resposta pela metade não se perde. Catálogo único em
  `services/permissoesSuperAdmin.js`; `requireSuperAdmin` relê cargo e `ativo`
  do banco a cada requisição e cada rota fica atrás de
  `requirePermissaoAdmin("…")`. Super-admin sem cargo não alcança NADA.
  `/api/admin/usuarios/*` e `/api/admin/cargos/*` são a gestão; o convite
  (`POST /usuarios` → e-mail com link de uso único → `POST /api/admin/convite`)
  reaproveita a impressão digital da senha do "esqueci a senha". O
  Administrador da plataforma não é excluído, renomeado, nem perde
  `verUsuarios`/`verCargos`/`gerenciarUsuarios` (`CHAVES_DA_PLATAFORMA`).
  Também: `GET /pessoas` (achar uma pessoa em qualquer imobiliária, com sessões e
  atividade), `GET /telemetria` (quanto cada rota demora e quantas vezes falha),
  `/videoaulas`, `GET /diagnostico/banco` (a distância até o banco, em ms)
- `/api/social/*` — publicação e OAuth Meta (+ webhook em `/api/social/webhook`)
- `/api/ai/*` — geração de conteúdo com IA (Gemini)
- `/api/v1/*` — **a API da imobiliária**, autenticada por CHAVE (não por JWT).
  Leitura e escrita de imóveis, clientes, usuários e leads, em JSON ou XML
  (`?formato=xml`). Escopos por chave; `GET /api/v1/eu` diz o que a chave
  alcança. `/api/chaves-api/*` é a gerência dessas chaves, pelo painel
- `/api/importacao/fonte/*` — importar de uma URL de feed (prévia e execução);
  `/api/importacao/fontes/*` guarda o endereço para reler depois. Substituiu a
  importação por planilha; ver `formatosImportacao.js`
- `/api/webhooks-saida/*` — webhooks de saída (Profissional+). O inverso do
  feed: o evento é nosso, e nós avisamos
- `/api/relatorios/*` — **os relatórios em forma de tabela**, montados uma vez
  em `services/relatorios.js` para quatro leitores: Excel, PDF, e-mail agendado
  e o assistente. `GET /:chave/dados` (o que a tela exporta: a lista FILTRADA
  inteira, e não a página), `GET|PUT /metas` (a meta de venda por corretor; quem
  escreve é `verPainelGestor`), `/agendados` (receber por e-mail todo dia, toda
  segunda ou todo dia 1; só Profissional+). Ver e baixar é de todo plano
- `/api/financeiro/*` — **contas a pagar e a receber** da imobiliária
  (`gerenciarFinanceiro`): parcelas (o centavo que sobra vai na primeira), baixa,
  excluir só esta ou "esta e as próximas", e `GET /fluxo` (mês a mês). É
  controle: nada ali paga nem cobra ninguém
- `GET /api/busca?q=` — **a busca do painel** (Ctrl + K): imóveis,
  clientes, leads, negócios, contratos, compromissos, contas, usuários, cargos e
  chamados numa consulta só (até 20 de cada), sempre com o `tenantId` da sessão e
  só o que o cargo e o módulo abrem (`services/busca.js`; compromisso e chamado
  são os da própria pessoa)
- `/api/agenda/*` — **a agenda da equipe**: visitas, reuniões e vistorias por
  semana ou mês, com aviso de choque de horário (409, e a pessoa pode "marcar
  assim mesmo"). Cada um vê os seus; `verPainelGestor` vê e marca para todos. O
  PEDIDO de visita da vitrine continua sendo um lead: vira compromisso pelo
  botão "Agendar"
- `/api/notificacoes/*` — o aviso de lead novo no navegador (Web Push). O push
  vai **vazio**: quem escreve o texto é o `public/sw.js`, e nenhum dado de
  cliente passa pelo servidor do Google ou da Mozilla. Sem as chaves `VAPID_*`
  a opção some das Preferências
- `/api/videoaulas` — os vídeos da Ajuda (YouTube), cadastrados na aba Videoaulas
  do super-admin e cortados pelo módulo que a imobiliária tem
- `/api/flow/*` — **o Omniflow**. Negócios e funil, documentos, as duas
  validações setoriais, minutas, contratos e assinatura digital, comissões e as
  fontes de captação. Atrás de `requireFlow` (a conta contratou?) e, por rota,
  de `requirePermissao` + `requireRecursoFlow` (o plano libera?)
- `POST /api/captacao/:chave` — **a porta de entrada de lead**, chamada
  pelos PORTAIS. Pública por natureza (quem chama é um robô do ZAP, sem sessão);
  autenticada pela chave no caminho e pelo HMAC do corpo. Montada ANTES do
  `flowRouter` no `server.js`, senão o `requireAuth` dele a engoliria.
  Responde 200 quase sempre — portal que recebe erro desativa a integração
- `GET /api/tenants/me/pagamentos` — **o extrato da imobiliária**: situação de
  hoje, histórico, a última forma usada e o preço de ANTECIPAR, numa chamada só
  (três fariam a página aparecer em pedaços). Atrás de `verConfiguracoes`;
  alimenta a seção "Cobrança e pagamentos" das Configurações. Atrás de
  `verCobranca` — permissão PRÓPRIA, e não `verConfiguracoes`: esta o servidor
  deriva do nome do cargo, então não há caixa para marcar e ninguém consegue
  concedê-la. `verCobranca` nasce ligada no Administrador, pede confirmação para
  ser dada a outro cargo (`PERMISSOES_DE_RISCO`) e **não** abre plano, domínio
  nem cancelamento. Antecipação só
  existe para quem NÃO renova sozinho — oferecê-la a quem tem cobrança
  automática seria convite a pagar duas vezes o mesmo mês
- `POST /api/tenants/me/cobranca-pix` e `GET /me/cobranca-pix/:id` — **o Pix do
  plano, mensal ou anual**, no Mercado Pago. Uma COBRANÇA, não uma assinatura: devolve QR e
  copia-e-cola, não toca no tenant, e quem libera o plano é o pagamento —
  avisado em `POST /api/webhooks/mercadopago` ou visto pela consulta que a tela
  faz enquanto espera. As duas ativam pela MESMA função
- `/api/canais/*` — a central de canais: retrato de onde os imóveis aparecem,
  OAuth e publicação no Mercado Livre, e a ponte de WhatsApp
- `GET /api/tenants/me/exportar` — tudo da imobiliária num JSON, para
  portabilidade e LGPD
- `POST /public/interesse` — o formulário comercial da landing. **Guarda** o
  pedido (`InteresseComercial`) ANTES do e-mail ao comercial: um envio que
  falhava perdia o interesse para sempre. Lido na aba Interessados
- `POST /public/erros` — o relato da sentinela do navegador
  (`utils/sentinelaDeErros.js`); vai, junto com os 500 do Express, para
  `services/avisoDeErro.js`. `GET /public/versao` — a versão no ar
- `/public/*` — showcase público (sem auth); inclui `GET /public/vitrines` (galeria da landing: só cliente pagante que ligou `Tenant.aparecerNasVitrines` em Configurações, e nunca a demonstração) e `GET /public/sitemap.xml`, servido em `omnimob.app/sitemap.xml` por reescrita da Vercel, e `GET /public/:slug/feed.xml` — o feed **VRSync** que ZAP/VivaReal/OLX Imóveis vêm buscar (carga agendada; nós não empurramos nada)
- `/previa/*` — HTML com Open Graph para robôs de prévia (WhatsApp, Facebook, LinkedIn). A Vercel reescreve `/vitrine/*` para cá **só** quando o user-agent é de robô; pessoa continua recebendo o SPA. Ver `previaRoutes.js`. **O Googlebot não passa por aqui** — ele executa JS e recebe o SPA; por isso o JSON-LD (Schema.org) mora no front (`utils/dadosEstruturados.js`), injetado no `<head>` por rota como o `useSeo`
- `/health` — health check real (DB + latência + versão do schema)

**Testes:** `npm test` em `apps/api` (runner nativo do Node, sem dependência
nova). São de **integração, contra o banco de dev** — os três vazamentos entre
imobiliárias que este projeto teve moravam na junção rota + query, e nenhum teste
de função pura os pegaria. Cada arquivo cria imobiliárias descartáveis com slug
`zz-teste-<pid>-` e as apaga no fim; o PID entra no prefixo porque o runner roda
**um processo por arquivo, em paralelo**. E-mail é neutralizado em `test/helpers.js`.

| Arquivo | O que guarda |
|---|---|
| `test/isolamento.test.js` | A pede recurso da B pelo id real → 404 (cargos, tipos, atributos, usuários) |
| `test/recuperacao.test.js` | resposta igual para conta existente/inexistente; link de uso único |
| `test/previa.test.js` | Open Graph com foto e preço; escape de HTML no texto do cliente |
| `test/importacaoFormatos.test.js` | leitura de VRSync/XML/JSON — **não toca no banco**. O risco ali não é vazamento, é INTERPRETAÇÃO: preço lido da tag errada importa quinhentos imóveis errados em silêncio |
| `test/apiPublica.test.js` | A chave de A não enxerga nada de B nem pelo id real; escopo cobrado; senha nunca sai; escrita por chave deixa rastro na trilha; plano abaixo de Profissional recusado |
| `test/documentacaoApi.test.js` | a especificação descreve a API que existe — rota nova sem documentação, ou documentação apontando para rota morta, falha aqui |
| `test/enderecoPublico.test.js` | o endereço oculto some do PAYLOAD, não só da tela. Verifica o texto cru da resposta, o CEP junto, e o feed seguindo a mesma marcação |
| `test/pagamentos.test.js` | o histórico de A não aparece para B, e o mesmo pagamento chegando três vezes é UMA linha. Os dois defeitos são silenciosos: um vaza, o outro faz o cliente achar que foi cobrado três vezes. E o mesmo Pix renova uma vez só: confirmado pelos dois lados ao mesmo tempo, ou consultado de novo depois do seguinte |
| `test/trocaDePagamento.test.js` | quem troca entre cartão e Pix (Stripe e Mercado Pago simulados): a assinatura antiga é encerrada e o fim dela não derruba quem já pagou de outro jeito; quem cancelou não lê que renova sozinho; adiantar o Pix não tira o Omniflow |
| `test/avisoDeLead.test.js` | o e-mail de lead novo: vai para a imobiliária e para o responsável, nunca para os da B; o lead de portal sem imóvel também avisa; o texto do visitante sai escapado |
| `test/emails.test.js` | os e-mails automáticos: todo modelo monta sem buraco e escapa o texto do cliente; o agendado sai uma vez; o link do teste entra direto |
| `test/leadsParados.test.js` | a régua de "lead parado" — recém-chegado não é parado, ganho nunca é, e o evento usado para medir não vaza na resposta. **Não toca no banco** |
| `test/funilLeads.test.js` | lead parado, motivo de perda e funil de atendimento na junção rota + query: A não conta os esquecidos da B; perder sem motivo é 400; a ordem da vitrine (destaque → posição → mais novo) |
| `test/faxina.test.js` | quem a faxina suspende e quem ela apaga: o Pix vencido tem cinco dias de tolerância, e a assinatura no cartão não cai pela data |
| `test/avisoVencimento.test.js` | quem recebe aviso de vencimento e quando — os dois lados do silêncio: avisar de menos deixa a conta cair calada, avisar demais parece defeito de cobrança. **Não toca no banco** |
| `test/mercadoPago.test.js` | a tradução plano → cobrança e a **assinatura do webhook** — um defeito ali vale um ano de plano de graça para quem achar a URL. Não toca no banco |
| `test/mercadoLivre.test.js` | a tradução imóvel → anúncio (limites, tipos, atributos vazios). **Não prova que a integração funciona** — isso exige conta de vendedor |
| `test/suporteChamados.test.js` | a conversa do chamado: B não lê nem escreve no chamado da A pelo número real (404); o corretor não lê o do colega; o ciclo ABERTO → AGUARDANDO_CLIENTE → EM_ATENDIMENTO → RESOLVIDO → reaberto pelos dois lados; novidade acende e apaga ao abrir; chamado interno só pelo token e só para a casa; a conversa some com a imobiliária |
| `test/demo.test.js` | a sessão de demonstração lê tudo e não escreve nada — imóvel, cargo e o próprio progresso do tour recebem 403 `SOMENTE_DEMO`; o token normal da mesma pessoa continua escrevendo. Sem `DEMO_TENANT_SLUG`, 404 |
| `test/superAdminPermissoes.test.js` | cargo "Suporte" recebe 403 no `entrar`/`editar`/`excluir` mesmo chamando a URL; rebaixar vale na requisição seguinte; Administrador não perde as chaves da casa; convite é de uso único; a escrita entra na `Auditoria` com `tenantId` nulo e a aba Auditoria só a lê com `verAuditoria`; o Versionamento abre para todo cargo |
| `test/vitrinesPublicadas.test.js` | a página `/vitrines` só lista quem autorizou: nasce desligado, a demonstração e o teste grátis nunca aparecem, e só quem tem `verConfiguracoes` liga |
| `test/paredeDeRelatos.test.js` | a avaliação que vira depoimento na landing: o servidor só aceita o consentimento que a tela podia oferecer (4+ estrelas, com texto, fora do trial); o "5 estrelas, muito ruim" que a IA marcou não publica; a landing recebe só o que o cartão mostra |
| `test/versao.test.js` | a régua MAIOR.SEMANA.ENTREGA: a semana vira terça 15h01 de Brasília e a entrega recomeça a cada semana. **Não toca no banco** |
| `test/avisoDeErro.test.js` | o aviso de erro agrupa o mesmo defeito e avisa uma vez por hora, com teto. **Não toca no banco** |
| `test/avaliacoes.test.js` | uma avaliação por pessoa; o suporte dentro da conta não avalia pelo cliente; conta em trial não é perguntada; só quem tem `verAvaliacoes` lê |
| `test/novidadesRegra.test.js` | a validação do conteúdo (texto, tipo, permissão, módulo, print só https) e o corte Hub/Flow/permissão. **Não toca no banco** |
| `test/novidades.test.js` | a rotina entra só com a chave e nunca sobrescreve a publicada; revisar não é publicar e a aba não cria semana; só-Hub não vê o Omniflow; o comunicado abre uma vez e o registro de quem viu é de quem viu; a publicação automática só é ligada por quem publica |
| `test/contasEComunicados.test.js` | o comunicado de um cliente não aparece para outro (nem marcado pelo id real) e abre uma vez; o pedido de e-mail só preenche, nunca troca; a sessão aparece no primeiro uso e "encerrar" derruba na requisição seguinte (e só com `encerrarSessoes`); o consumo de IA entra no Controle de Uso |
| `test/editorVitrine.test.js` | o rascunho não aparece no ar antes do "Publicar"; publicar não apaga o que outra tela gravou no `showcaseConfig`; duas abas: a versão velha recebe 409 e não apaga a outra; chave fora da lista (`puck`, `widgets`, `plano`) é recusada; teto de versões; B não abre a versão de A pelo id real |
| `test/barraLateral.test.js` | as seções da barra lateral: a de A não mexe na de B; lixo é recusado sem apagar a que estava; apagar a última seção volta a nulo ("nunca personalizou") |
| `test/listas.test.js` | as listas que vinham cortadas: a busca e os filtros rodam no servidor e alcançam a página seguinte; o total é o da lista filtrada; A não conta os da B |
| `test/busca.test.js` | a busca do painel: nada da outra imobiliária; o corretor só acha o que o cargo abre; o texto digitado não vira SQL nem curinga; sem o Omniflow, negócio e contrato não aparecem |
| `test/relatorios.test.js` | a exportação respeita filtro, permissão do cargo e `exportarDados`; a agenda de envio não manda duas vezes; meta por corretor |
| `test/gestao.test.js` | financeiro e agenda: parcelas que somam o total, baixa, choque de horário, cliente e imóvel de outra imobiliária recusados, cada corretor nos seus compromissos |
| `test/catalogos.test.js` | os catálogos do imóvel: os de fábrica nascem uma vez, o da A não é editado pela B, o que está em uso não some, e renomear o grupo leva os atributos |
| `test/acessoPorCargo.test.js` | horário e IP do cargo valem em TODA requisição e nunca barram o Administrador; `excluirRegistros` cobrado na rota; sessão que cai por inatividade |
| `test/segurancaBasica.test.js` | produção sem `JWT_SECRET` não sobe; senha curta ou óbvia é recusada; o captcha só aparece para quem está errando |
| `test/cacheDaVitrine.test.js` | o cache da vitrine: publicar limpa, a de uma imobiliária não serve a outra |
| `test/trialComFlow.test.js` | o interruptor do Omniflow na landing: o teste pedido com ele nasce com os dois módulos, e sem ele, só com o Omnimob |
| `test/mobiliarFoto.test.js` | "Mobiliar com IA" (o Google é simulado): só no Premium, teto do mês por imobiliária e menor no teste grátis, ambiente e estilo de lista fechada, `store: false`, e o rascunho do raciocínio nunca é devolvido como resultado |
| `test/interessados.test.js` | o interesse da landing é guardado mesmo sem destino de e-mail; a aba lista e marca atendido; a régua do Controle de Uso (ativa, esfriando, parada, nunca) |

**Segurança — o que o token NÃO decide:** `requireAuth` lê o usuário do banco a
cada requisição (ativo? qual cargo?) e ignora o que veio dentro do JWT. Sem
isso, desativar alguém ou rebaixar o cargo dele não surtia efeito nenhum por até
sete dias — a permissão do *cargo* já era relida, mas o *vínculo* da pessoa com
o cargo, não. `requireTenant` recusa imobiliária desativada. Segredo de terceiro
(o token da página do Facebook) é cifrado em repouso por `services/cofre.js`
(AES-256-GCM, chave em `CRYPTO_SECRET`) e nunca sai nas respostas —
`tenantRoutes` filtra por `SEGREDOS_DO_TENANT`. `helmet` carimba os cabeçalhos da
API, e o `vercel.json` os do front.

- **Produção sem `JWT_SECRET` não sobe** (`services/segredos.js`): o valor de
  desenvolvimento está neste repositório, que é público.
- **Senha nova tem no mínimo 8 caracteres** (`services/regraDeSenha.js`); quem
  tem uma antiga mais curta continua entrando.
- **O cargo pode ter horário e IP de entrada** (`services/restricaoDeAcesso.js`),
  cobrados a cada requisição. O Administrador nunca é barrado.
- **`Cargo.excluirRegistros` e `Cargo.exportarDados`** são CAPACIDADES: o que se
  faz dentro das telas que o cargo já abre. Nascem ligadas e ficam fora de
  `PERMISSOES`, porque não abrem tela nenhuma.
- **`Tenant.inatividadeMin`** derruba a sessão parada (nulo = só os sete dias).
- **O IP é o do `CF-Connecting-IP`**, e só no Render (`middlewares/ipDoCliente.js`).
- **Turnstile no login** a partir da terceira senha errada
  (`services/captchaDoLogin.js`); sem as chaves `TURNSTILE_*`, não existe.

**Trilha de auditoria (`services/auditoria.js`):** extensão do Prisma Client
aplicada em `db.js`, mais `AsyncLocalStorage` para saber quem é a pessoa. Roda
na camada de banco de propósito: rota nova entra na trilha sozinha, sem ninguém
lembrar de chamar nada. `create`/`update` guardam os campos enviados; `delete`
lê a linha antes de apagar (senão o log diria "excluiu Property cmc3x9…"). Senha
e token nunca entram — `SEGREDO` casa por nome de campo, não por lista fechada.
`SuperAdmin` e `CargoSuperAdmin` entram com `tenantId` **nulo** (o ator é a
Omnimob, não uma imobiliária) e só quando o contexto diz `plataforma: true` —
o login também escreve em `SuperAdmin` e isso não é "alguém alterou um
usuário". A tela da imobiliária filtra por `tenantId`, então essas linhas
nunca aparecem lá; ainda não há tela que as mostre.

**Isolamento multi-tenant:** `Cargo` e `TipoImovel` já foram tabelas globais —
sem `tenantId`, compartilhadas por todas as imobiliárias, com CRUD aberto na
tela. Hoje as duas têm dono e filtro em toda query. Ao criar modelo novo que o
cliente edita, **comece pelo `tenantId`**: os dois vazamentos passaram meses
invisíveis porque com um cliente só o sintoma não aparece.

**Camada de serviços (`src/services/`):** desacoplada, alinhada à arquitetura-alvo.
- `tenantRegistry.js` — **seam multi-tenant**: resolve onde um tenant vive. Hoje banco único; ponto de troca para schema/banco-por-tenant. Use `getTenantClient()`/`getGlobalPrisma()` em vez de importar `db.js` direto.
- `aiService.js` — Google Gemini 2.5 Flash (via `fetch`), gera descrições/título/hashtags/posts/ads/e-mail.
- `cruzamento.js` — regra única do matching perfil × imóvel, lida nos dois
  sentidos. Elástica de propósito (10% acima do teto de preço, um quarto a
  menos) e marca os aproximados; filtro literal devolve pouco e ensina o
  corretor a não confiar na ferramenta.
- `chavesApi.js` — chaves da API do tenant. Guarda o HASH (SHA-256, não bcrypt —
  o motivo está no arquivo), nunca o texto; ele aparece uma vez e some. A
  autenticação por chave abre o contexto da AUDITORIA (`apiKeyMiddleware`):
  sem isso a escrita por integração não deixava rastro nenhum.
- `sincronizacao.js` — relê uma fonte guardada. A política de ausência
  (desativar o que sumiu do feed) é opt-in, nunca apaga, e ignora leitura
  vazia — um feed quebrado não derruba o acervo. Agendador com
  `SINCRONIZACAO_AUTOMATICA=true`.
- `webhooks.js` — entrega assinada por HMAC, disparada e esquecida (um CRM
  lento não pode atrasar o formulário da vitrine). Desarma sozinho após
  falhas seguidas.
- `documentacaoApi.js` — a especificação OpenAPI, escrita à mão de propósito;
  `test/documentacaoApi.test.js` compara com a tabela de rotas do Express.
- `exportacaoCompleta.js` — tudo da imobiliária num JSON. Sem senha, sem token.
- `formatosImportacao.js` — VRSync, XML da Omnimob e JSON → as linhas que o
  `importacaoService` já sabe importar. `fonteRemota.js` busca a URL com as
  travas de SSRF (o servidor abrindo endereço arbitrário é a forma exata do
  ataque). `copiaDeFotos.js` traz as imagens do sistema antigo para a nossa
  conta do Cloudinary — sem ele o acervo importado depende do servidor que a
  imobiliária está deixando.
- `dadosDaVitrine.js` — o que a vitrine sabe de VERDADE sobre a imobiliária:
  endereço, horários, equipe visível, números do acervo, regiões e filtros.
  Viaja no mesmo payload de `GET /public/:slug`, que a vitrine pública e o
  editor já buscam — endpoint separado faria a página desenhar duas vezes.
  Três regras no cabeçalho do arquivo; a que mais importa é **número que não
  existe é `null`, não zero** (ninguém anuncia "0 imóveis vendidos").
- `feedPortais.js` — monta o XML VRSync. `distribuicaoLeads.js` — roleta de
  corretores por carga, não por sorteio. `cofre.js` — cifragem em repouso.
  `auditoria.js` — a trilha.
- `pagamentos.js` — o histórico de cobrança. UMA porta de entrada
  (`registrarPagamento`), chamada do webhook do Stripe, da aprovação do Pix e da
  ativação manual — três gravações diferentes divergiriam no primeiro campo
  novo. Idempotente por `(provedor, externoId)`, porque o webhook reenvia e a
  tela consulta em paralelo. **Anotar nunca derruba o pagamento**: a função
  engole o próprio erro e devolve `null`, já que roda DEPOIS de o acesso ser
  liberado
- `trialService.acessoAte` — **até quando entra quem já venceu** e paga por Pix:
  vencimento + 5 dias. A faxina, a faixa do painel e o e-mail (`planoVencido`, no
  dia seguinte e na véspera do fim) leem a mesma conta; mudar o prazo muda também
  os Termos
- `avisoVencimento.js` — o lembrete ANTES de a conta cair, em D-7 e D-1. Nasceu
  com o Pix, que não renova sozinho: sem ele o desfecho normal de um cliente
  satisfeito era a conta vencer em silêncio. A trava de reenvio é
  `Tenant.avisoVencimento` (`<vencimento>:<degrau>`), persistente porque o laço
  roda 4× por dia; a data na chave faz o ciclo reabrir sozinho quando o cliente
  paga. Conta em fuso de São Paulo, e não no do servidor — em UTC, às 21h de
  Brasília o dia já virou. Texto diferente para cartão (renova sozinho) e Pix
  (precisa agir)
- `chamados.js` — a conversa do chamado, **regra única para os dois lados**
  (cliente em `chamadoRoutes`, suporte em `adminRoutes`). A régua:
  cliente abre → `ABERTO`; suporte responde → `AGUARDANDO_CLIENTE` (também
  num resolvido); cliente responde → `EM_ATENDIMENTO`; resolver (suporte ou o
  próprio cliente) → `RESOLVIDO` + anotação de SISTEMA; reabrir (ou o cliente
  responder a um resolvido) → `ABERTO` + anotação. Toda fala regrava
  `atualizadoEm`; quem marca o visto passa o `atualizadoEm` explícito, senão o
  `@updatedAt` zeraria a régua das novidades.
  `Chamado.resolvido` continua gravado, DERIVADO do status. O e-mail ao
  cliente sai UMA vez por resposta do suporte (para quem abriu, senão para o
  e-mail da imobiliária), nunca por anotação de sistema; disparado e
  esquecido, com link para `/suporte/:numero`
- `avisoDeLeadPorEmail.js` — **o e-mail de lead novo**, na hora, para a imobiliária e para
  o responsável. Sai de `emitir("lead.criado")`, por onde passa todo lead (vitrine,
  portal e API); o lead de portal sem imóvel reconhecido também avisa
- `avisosPorEmail.js` — os e-mails que saem NA HORA de um acontecimento:
  pagamento recebido ou recusado, cancelamento, senha alterada, lead repassado e
  compromisso marcado. `emailsAgendados.js` — os que saem pelo RELÓGIO (de 30 em
  30 min, sem variável para ligar): teste acabando, primeiro imóvel, último
  aviso, agenda do dia e contas da semana. A trava dos dois é `enviarUmaVez`: a
  chave entra em `EmailAutomatico` ANTES do envio, e a segunda instância não
  repete. O desenho é o da landing (`emailLayout.js`), e
  `node test/exemplosDeEmail.js <pasta>` grava uma folha de cada modelo.
  O e-mail do teste grátis entra direto: o link leva o token do "esqueci a
  senha" (`&convite=1`), válido até o teste acabar, e cai na tela de senha nova
- `leadsParados.js` — **lead aberto em que ninguém encosta há X horas**
  (`Tenant.leadParadoHoras`, padrão 48). "Encostar" é EVENTO no histórico —
  nota, estágio, responsável —, e não `updatedAt`: o próprio aviso grava no
  lead, e zeraria o cronômetro que mede. Encerrado (GANHO/PERDIDO) nunca conta,
  como o "negócio parado" do Flow. Uma regra só para lista, contador, filtro e
  e-mail. O e-mail sai **uma vez por silêncio** (`PropertyLead.avisoParadoEm`)
  para a imobiliária e para os responsáveis; agendador com
  `LEADS_PARADOS_AUTOMATICO=true`, ou `npm run leads-parados -- --aplicar`
- `pagamentoMercadoPago.js` — a cobrança ÚNICA, paga por Pix (mensal ou anual).
  **Nada disso renova sozinho** — Pix Automático não existe para nós —, então a
  tela é obrigada a dizer que não é cobrança automática; no mensal isso se
  repete doze vezes por ano. Não substitui o
  `pagamentoService.js`: a divisão é de natureza (assinatura recorrente lá,
  pagamento avulso aqui), e existe porque conta Stripe brasileira não faz Pix
  recorrente nem parcelado. **Não inventa preço** — o valor sai de
  `valorDoPlano`, que lê o catálogo do Stripe; uma segunda tabela de preços
  envelheceria em silêncio. ⚠ escrito contra a documentação, não verificado
  contra a API real.
- `mercadoLivre.js` — o primeiro portal EMPURRADO. ZAP/VivaReal/OLX vêm buscar
  o XML; o ML exige criar cada anúncio pela API em nome do vendedor, com token
  por tenant e renovação. **Escrito contra a documentação, não verificado contra
  a API real** (exige app registrado + conta de vendedor + pacote contratado);
  os pontos duvidosos estão marcados `REVISAR`. Publicar exige um **pacote de
  anúncios** contratado com o comercial deles — é a causa nº 1 de "conectei e
  não publica", e a tela avisa antes.
- `pontewhatsapp.js` — a ponte NÃO oficial para status. Não hospedamos sessão:
  falamos com um serviço que a imobiliária contrata. A diferença não é técnica,
  é de responsabilidade — hospedar faria a Omnimob operar a violação dos termos
  da Meta em nome de centenas de clientes.
- `versao.js` — **a versão da Omnimob**, MAIOR.SEMANA.ENTREGA tirada do git
  (a régua do VYA): a semana vira toda terça às 15h01 de Brasília (a 1 começou
  em 27/10/2026) e cada PR na `main` é uma entrega. O servidor não tem `.git`:
  o `npm run build` grava `versoes.json` (`scripts/versao.js --gravar`, que
  nunca derruba o deploy) e a imagem Docker recebe `OMNIMOB_VERSAO`. Aparece
  no rodapé e na aba Versionamento do super-admin e em Ajuda › Notas de versão
- `avisoDeErro.js` — o erro do navegador (`POST /public/erros`) e o 500 do
  Express viram e-mail em `CHAMADOS_INTERNOS_EMAIL`, agrupados por impressão
  digital: uma vez por hora por erro, teto de 20 por hora. Memória do processo
- `sessoes.js` — **as sessões do painel**, que até aqui não existiam como
  lista (JWT sem estado, só as REVOGADAS). Registradas no PRIMEIRO USO pelo
  `requireAuth`, a partir do `jti` que todo token já carrega — toda origem
  (senha, Google, demonstração, reativação, suporte) entra sem tocar no
  `montarSessao` —, e o uso regravado no máximo de 5 em 5 min. Encerrar é
  gravar o jti em `SessaoRevogada`. Lidas na aba Contas e acesso
- **"Mobiliar com IA"** (`aiService.mobiliarFoto`, `POST /api/ai/imovel/mobiliar`,
  Premium): a foto do cômodo vazio volta com móveis. **Nada é gravado no
  servidor**: a janela (`components/MobiliarFoto.jsx`) compara as duas com a
  cortina, e a aceita entra no cadastro como foto NOVA — a original fica. O aviso
  "Imagem ilustrativa: móveis por IA" vai gravado nos pixels, para acompanhar a
  foto na vitrine, nos portais e nas redes. A imagem usa outra porta do Google
  (`/v1beta/interactions`), sempre com `store: false`. Custa cerca de US$ 0,05
  por foto; o teto (`MOBILIAS_POR_MES`: 60, ou 10 no teste grátis) é contado em
  `ConsumoIA`. ⚠ ainda não conferido contra o Gemini de verdade
- O **consumo de IA** é anotado num ponto só, `aiService.registrarConsumo`: a
  imobiliária, a pessoa e a rota (sem ids: o "recurso") vêm do contexto da
  auditoria, e os tokens do `usageMetadata` do Gemini (`ConsumoIA`). Rota nova
  de IA entra na conta sozinha
- `controleDeUso.js` — **quem usa, quem esfriou e quem parou**, tirado da
  trilha de auditoria (sem rastreamento novo): última escrita, escritas e
  pessoas em 30 dias, leads, usuários, imóveis ativos e o consumo de IA
  (chamadas e tokens) por imobiliária. Ler não deixa rastro, então "parada" é
  "ninguém cadastrou nem mudou nada"
- `novidades.js` — **as Novidades da semana**: validação do conteúdo, o corte
  por pessoa (`modulo` FLOW = contratou E o cargo alcança; `permissao` = coluna
  do `Cargo`) e o e-mail de cada um com o seu recorte. Porte do
  `modules/dashboard/novidades.py` do VYA; o desenho dos slides é o mesmo do
  PPTX (`web/components/novidades/`)
- `cacheDaVitrine.js` — a resposta pública da vitrine guardada na memória (1 min
  fresca, 5 min tolerada). Quem limpa é a trilha de auditoria: rota nova não
  precisa lembrar.
- `telemetria.js` — duração e falha por rota DECLARADA, gravadas de minuto em
  minuto e guardadas por 60 dias. Aparece no Controle de Uso › Telemetria.
- `chatIA.js` — "Pergunte aos seus dados" (Premium). A IA não vê o banco: ela
  pede um RELATÓRIO, montado pela mesma função do Excel, com a imobiliária da
  sessão e só os que o cargo abre. CPF, e-mail e telefone não vão ao Google.
  ⚠ ainda não conferido contra o Gemini de verdade.
- `relatoriosAgendados.js` — sem variável para ligar nem trava de instância: cada
  envio é TOMADO no banco antes de sair.
- `leads.js`, `imoveis.js`, `vendas.js` — os filtros e resumos que a tela, a
  exportação e a IA leem do mesmo lugar.
- `provisioningService.js`, `migrationService.js`, `healthService.js`, `notificationService.js` (stub).

**Camada do Flow (`src/services/flow/`):**
- `funil.js` — os sete estágios e **a trava do fechamento**. Um lugar só decide
  se um negócio vira GANHO: jurídico validou, financeiro validou, e há contrato
  assinado (esta última só quando o plano tem assinatura digital — cobrar um
  documento que o Básico não produz travaria o negócio para sempre). Devolve os
  MOTIVOS, nunca um booleano solto.
- `comissoes.js` — o split. `Prisma.Decimal` do começo ao fim (6% sobre
  R$ 847.300 em float dá 50838.000000000007), arredondamento uma vez só e a
  parte da imobiliária é o RESTO — nunca um segundo arredondamento. Os valores
  são **congelados** no negócio: mudar a política não reescreve o passado.
- `minutas.js` — o motor de contratos. **Marcador sem dado não vira vazio: vira
  pendência, e o contrato não sai.** Vocabulário fechado (`CAMPOS`), conferido
  ao salvar o MODELO e não ao gerar. Sem biblioteca de template de propósito —
  laço e condicional num campo editável pelo cliente é execução de código.
  Traz `porExtenso` escrito à mão, com a regra do "de reais".
- `assinatura.js` — o adaptador de Clicksign e DocuSign. Quatro verbos
  (`enviar`, `consultar`, `cancelar`, `lerWebhook`); o resto do sistema nunca
  fala com fornecedor nenhum. ⚠ **Escrito contra a documentação, não verificado
  contra a API real** — mesma situação de `mercadoLivre.js`; os pontos dúbios
  estão marcados `REVISAR`.
- `captacao.js` — a tradução do que os portais mandam. Um leitor por canal
  quando o formato é conhecido, e um **genérico** por baixo que varre o corpo
  atrás de e-mail, telefone e nome. É o genérico que faz "cole esta URL no seu
  integrador" funcionar no primeiro dia. Não toca no banco — o risco ali é
  INTERPRETAÇÃO, como em `formatosImportacao.js`.

**Versionamento de banco:** migrado de `db push` → **Prisma Migrate**. Baseline em `prisma/migrations/0_init`. Ver [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md) para o passo de baseline e o roadmap completo.

**Middlewares:**
- `leiturasDaSessao.js` — pessoa, cargo, sessão encerrada e imobiliária lidas JUNTAS, uma vez por requisição; os dois abaixo decidem em cima disso
- `authMiddleware.js` — valida JWT, injeta `req.user`
- `tenantMiddleware.js` — lê header `x-tenant-slug`, injeta `req.tenant`; toda query filtra por `tenantId`

### Env vars

> **A regra que evita a maior parte dos enganos:** metade destas variáveis
> aponta para a **API** (`api.omnimob.app`) e a outra metade para o **FRONT**
> (`omnimob.app`). Trocar as duas coisas é o erro clássico — e o sintoma nunca
> diz o que houve: o app quebra no CORS, ou o link do e-mail cai num 404.

> **Os scripts do `package.json` passam por `scripts/com-env.mjs`**: com o
> `.infisical.yaml` na raiz (ou o `.infisical.json` do CLI antigo) e o CLI
> `infisical` no PATH, as variáveis vêm do
> cofre (`infisical run`); sem eles, o `.env` local vale como sempre. `COFRE=0`
> desliga; ver "Variáveis de ambiente: o cofre" em `docs/CONTRIBUINDO.md`.
>
> Não há mais `.env.example`: a lista das variáveis é a tabela abaixo. Variável
> nova entra AQUI, senão ninguém fica sabendo. Para a `PLATAFORMA_DATABASE_URL` dos devs, use o role restrito
> de `docs/plataforma-role.sql`, e não a credencial principal de produção.

**`apps/api/.env`** — obrigatórias:

| Variável | Aponta p/ | Dev | Produção |
|---|---|---|---|
| `DATABASE_URL` | — | pooler Supabase `:5432` (modo sessão) | **outro projeto Supabase**, `:5432` com `?connection_limit=6` — o `:6543?pgbouncer=true` faz ~5 idas ao banco por consulta (`docs/ARQUITETURA.md`) |
| `DIRECT_URL` | — | Supabase `:5432` (migrations) | idem, do projeto de produção |
| `PLATAFORMA_DATABASE_URL` | — | **a `DATABASE_URL` de produção** (pooler) | vazia — é o próprio banco |
| `PORT` | — | `4000` | `4000` |
| `JWT_SECRET` | — | qualquer string | segredo forte e distinto do de dev — **sem ele a API não sobe** |
| `CRYPTO_SECRET` | — | opcional (cai no `JWT_SECRET`) | **distinto do `JWT_SECRET`** — cifra o token da página do Meta |
| `APP_URL` | **FRONT** | `http://localhost:5173` | `https://omnimob.app` |
| `FRONTEND_URL` | **FRONT** | `http://localhost:5173` | `https://omnimob.app` |
| `ALLOWED_ORIGINS` | **FRONT** | `http://localhost:5173,http://localhost:3000` | `https://omnimob.app,https://www.omnimob.app` |
| `META_CALLBACK_URL` | **API** | `http://localhost:4000/api/social/oauth/callback` | `https://api.omnimob.app/api/social/oauth/callback` |
| `META_APP_ID` / `META_APP_SECRET` / `META_WEBHOOK_VERIFY_TOKEN` | — | do app Meta | idem |
| `MERCADOLIVRE_APP_ID` / `_APP_SECRET` | — | do app no ML (opcional) | idem — sem elas o canal aparece indisponível |
| `MERCADOPAGO_ACCESS_TOKEN` | — | token de teste do app (opcional) | token de produção — **sem ele o Pix do plano anual some da tela** |
| `MERCADOPAGO_WEBHOOK_SECRET` | — | segredo da notificação, no painel do MP | idem — **sem ele o webhook recusa tudo** |
| `MERCADOPAGO_WEBHOOK_URL` | **API** | vazio (localhost não recebe aviso) | `https://api.omnimob.app/api/webhooks/mercadopago` |
| `MERCADOLIVRE_CALLBACK_URL` | **API** | `http://localhost:4000/api/canais/mercadolivre/callback` | `https://api.omnimob.app/api/canais/mercadolivre/callback` |
| `GOOGLE_CLIENT_ID` | — | id OAuth do Google Cloud (opcional) | idem — **sem ela o botão "entrar com Google" some da tela** |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | — | Google AI Studio / `gemini-2.5-flash` | idem |
| `GEMINI_MODEL_IMAGEM` | — | opcional; padrão `gemini-nano-banana-3` | idem. Imagem não tem cota gratuita: a chave precisa de cobrança ativa |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | — | `sk_test_…` | **`sk_live_…`** |
| `STRIPE_PRICE_BASIC` / `_PRO` / `_PREMIUM` | — | preços de teste | preços live |
| `STRIPE_PRICE_BASICO_ANUAL` / `STRIPE_PRICE_PROFISSIONAL_ANUAL` / `STRIPE_PRICE_PREMIUM_ANUAL` | — | preços **anuais** de teste (opcionais) | preços anuais live |
| `RESEND_API_KEY` | — | vazio (só loga o link) | **obrigatória** — é o único transporte de e-mail que funciona no Render |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_UPLOAD_PRESET` | — | `dpwuxmbli` / `domus-app` | idem — **os mesmos valores dos `VITE_`** |
| `CONTATO_EMAIL` | — | destino do formulário de contato | idem |
| `CHAMADOS_INTERNOS_EMAIL` | — | opcional (cai no `CONTATO_EMAIL`) | quem recebe o chamado INTERNO — a equipe pedindo ao desenvolvimento — e os erros do navegador e do servidor (`avisoDeErro.js`) |
| `NOVIDADES_TOKEN` | — | opcional | segredo longo; a chave da rotina de terça que entrega o rascunho das Novidades — **vazia, a porta não existe** |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | — | opcional; `npm run vapid` gera o par | par próprio; sem ele o aviso de lead no navegador não aparece. **Trocar o par derruba quem já ligou** |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | — | opcional | as duas do painel do Cloudflare — sem elas o login não pede captcha |
| `DEMO_TENANT_SLUG` | — | `demonstracao` (`npm run demonstracao` cria) | idem — o mesmo script, rodado contra produção; vazia = demonstração indisponível |

**Sobre o banco da PLATAFORMA (`PLATAFORMA_DATABASE_URL`):** `SuperAdmin` e
`CargoSuperAdmin` são as mesmas pessoas em dev e em produção, e por isso vivem
num banco só. `src/db.js` exporta um segundo cliente, `plataforma`, que aponta
para essa URL quando ela existe e é o próprio `prisma` quando não — produção
não define nada. As duas tabelas **só** são lidas e escritas pelo `plataforma`
(`superAdminMiddleware`, `adminRoutes`, `scripts/super-admin-senha.js`); nada
mais muda, porque nenhuma delas tem chave estrangeira para fora. A trilha das
escritas de super-admin (`Auditoria` com `tenantId` nulo) vai junto para lá.

Três consequências que vale saber:
- **`npm test` nunca encosta no banco externo**: `test/helpers.js` iguala a
  variável à `DATABASE_URL`, e `db.js` ignora a variável debaixo do
  `node --test` (`NODE_TEST_CONTEXT`) — a suíte desativa todos os super-admins
  por alguns segundos, e contra a produção isso derrubaria a equipe.
- **O seed pula o super-admin** quando o banco é externo (senão criaria
  `super@omnimob.app` com senha `superadmin` na produção). Conta nova ou senha
  esquecida é pelo `scripts/super-admin-senha.js`, que aponta para o mesmo
  banco e inaugura o cargo Administrador se preciso.
- **Convite mandado do dev não vai por e-mail**: a conta nasce no lugar certo,
  mas o link aponta para o `APP_URL` local e é assinado com o `JWT_SECRET`
  local — foi assim que um colega recebeu um link para `localhost:5173`. A
  resposta traz o link (para testar aqui) e o `motivo`; o convite de verdade
  sai do painel de produção, por "Reenviar convite".

Migração que toque nessas duas tabelas precisa subir em produção **antes** de o
dev funcionar contra ela — o Prisma seleciona todas as colunas do modelo e a
coluna que só existe no dev quebra a consulta. Enquanto isso, esvazie a
variável localmente.

**Sobre o ajuste de fatura em assinatura viva:** trocar de plano
(`POST /me/plano`) ou contratar o Flow (`POST /me/modulos`) aponta a assinatura
do Stripe para o preço novo e deixa **ele** calcular o proporcional
(`proration_behavior: create_prorations` — as linhas entram na PRÓXIMA fatura,
não numa cobrança imediata). A conta é do provedor de propósito: o ciclo não tem
30 dias, a data de corte é a da assinatura, e cupom e imposto entram na conta.

O ajuste roda **depois** de o acesso ser gravado, e nunca lança: se o provedor
recusar, o cliente fica com o que pediu e a resposta traz `cobrancaAjustada:
false` mais o motivo em português. A ordem inversa deixaria quem clicou em
"contratar" sem o módulo e sem explicação.

Quem sabe qual assinatura é: `Tenant.assinaturaId`, com a busca por
`metadata.tenantId` como resgate — e o que a busca achar é **gravado**, então
conta antiga se conserta sozinha no primeiro ajuste, sem backfill.

**Sobre o preço anual:** cada plano tem dois preços no Stripe — o mensal
(`interval: month`) e o anual (`interval: year`), objetos separados no painel.
As variáveis do anual são **opcionais**: sem elas o plano segue vendendo só o
mensal e o alternador some da landing, sem erro nenhum. O desconto exibido
(“2,5 meses grátis”, “economize R$ …”) é **calculado** a partir dos dois valores
lidos do Stripe — não existe percentual escrito no código, então mexer no preço
lá corrige o texto da página sem deploy. Aceitam também a grafia em inglês
(`STRIPE_PRICE_BASIC_ANNUAL`, `_PRO_ANNUAL`, `_PREMIUM_ANNUAL`).

**Sobre o e-mail:** o `notificationService` prefere o Resend (HTTPS) e só cai no
SMTP se não houver `RESEND_API_KEY`. Isso não é preferência — **SMTP de saída não
completa no Render**: a conexão com `smtp.hostinger.com:465` estoura por timeout
e, como o convite de teste é aguardado antes da resposta HTTP, a requisição
inteira fica presa (era o motivo de criar tenant levar minutos). O remetente
precisa de domínio verificado no painel do Resend, senão só chega no e-mail dono
da conta. Há teto de 10 s por tentativa nos dois caminhos.

Com padrão no código, defina só para sobrescrever: `EMAIL_REMETENTE`,
`DATABASE_HOST`, e o fallback SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`,
`SMTP_USER`, `SMTP_PASS`).

Opcionais: `FAXINA_AUTOMATICA=true` (agendador de limpeza — só com uma
instância), `AVISO_VENCIMENTO_AUTOMATICO=true` (lembretes de vencimento, mesma
trava de instância única), `LEADS_PARADOS_AUTOMATICO=true` (aviso de lead
esquecido, de hora em hora, mesma trava), `SINCRONIZACAO_AUTOMATICA=true` (relê as fontes de importação de
hora em hora; mesma trava de instância única), `SEED_DEV=true`, `SUPER_ADMIN_EMAIL` / `_NOME` / `_PASSWORD` (só o
seed lê; **sem `SUPER_ADMIN_PASSWORD` a senha vira `superadmin`**).

Em produção defina também `NODE_ENV=production`: é ele que fecha o atalho de
CORS que libera qualquer `localhost`.

**`apps/web/.env`** (tudo com prefixo `VITE_`, e tudo vai para o bundle — nada
de segredo aqui):

| Variável | Aponta p/ | Dev | Produção |
|---|---|---|---|
| `VITE_API_URL` | **API** | `http://localhost:4000` | `https://api.omnimob.app` — **sem barra no fim** |
| `VITE_CLOUDINARY_CLOUD_NAME` | — | `dpwuxmbli` | idem |
| `VITE_CLOUDINARY_UPLOAD_PRESET` | — | `domus-app` (nome do preset no Cloudinary) | idem |
| `VITE_STRIPE_PUBLISHABLE_KEY` | — | `pk_test_…` | **`pk_live_…`** |

**Ambientes:**
- **Front (produção):** `https://omnimob.app` (Vercel) — o **apex é o canônico**: `www.omnimob.app` redireciona 308 para ele, e não o contrário. É para o apex que apontam o `og:url`, o `sitemap.xml` e o `Sitemap:` do `robots.txt`. Os dois seguem no CORS: o `www` só aparece como origem se algo chamar a API antes de seguir o redirecionamento
- **API (produção):** `https://api.omnimob.app` (Render — CNAME `api` apontando para o serviço)
- **Dev local:** web em `5173`, API em `4000`

---

## Banco de dados (Prisma schema)

**Arquivo:** `apps/api/prisma/schema.prisma`

Modelos principais:

| Modelo | Propósito |
|--------|-----------|
| `Tenant` | Imobiliária (slug único, branding, `showcaseConfig` JSON) |
| `User` | Admin/Agent/ShowcaseEditor por tenant |
| `Property` | Imóvel (título, preço, endereço, tipo, fotos, status). `destaque` e `ordemVitrine` decidem a ordem da grade pública: destacado → posição manual → mais novo. Posição nula é "automática" — zero seria uma posição |
| `PropertyImage` | Fotos no Cloudinary, ordenadas por `position` |
| `PropertyLead` | Leads da vitrine — com `responsavelId`, `estagio`, `primeiroContatoEm`, `motivoPerda` (obrigatório ao perder, limpo ao voltar) e `avisoParadoEm` |
| `LeadEvento` | Histórico do lead (mudou de estágio, trocou de dono, nota) |
| `Auditoria` | Quem criou/alterou/excluiu o quê. Sem FK para `Usuario` — o registro sobrevive à remoção de quem o gerou. `tenantId` nulo = escrita da plataforma (super-admin) |
| `SuperAdmin` / `CargoSuperAdmin` | Quem opera a Omnimob e o que alcança. Sem `tenantId` de propósito — é a única tabela editável pela tela que não pertence a imobiliária nenhuma. `cargoId` nulo = sem permissão nenhuma. **Vivem no banco da plataforma** (`PLATAFORMA_DATABASE_URL`, cliente `plataforma` em `db.js`): as pessoas são as mesmas em dev e em produção |
| `PerfilBusca` | O que um cliente procura; base do cruzamento com o acervo |
| `ChaveApi` | Crachá de integração de terceiro. Hash, prefixo visível, escopos, revogação por marcação |
| `FonteImportacao` | Endereço de feed guardado, para reler. `desativarAusentes` é a política de ausência |
| `Webhook` | Endereço que recebe aviso de evento, com segredo de assinatura e desarme por falhas |
| `Pagamento` | **O histórico de cobrança da imobiliária.** Uma linha por pagamento liquidado, dos três lugares onde dinheiro entra: fatura do Stripe, Pix do Mercado Pago e a ativação manual — que não existe em fornecedor nenhum. Idempotente por `(provedor, externoId)` |
| `PropertyPublication` | Fila de publicação social (Facebook/Instagram/WhatsApp) |
| `Chamado` / `ChamadoMensagem` | O chamado de suporte e a conversa dentro dele. `status` tem quatro paradas (ver `services/chamados.js`); `autorTipo` é `CLIENTE`, `SUPORTE` ou `SISTEMA` — o terceiro é o que o sistema anota sozinho ("Resolvido por …") e não gera e-mail. `tenantId` copiado na mensagem, para filtrar sem `join` |
| `PropertyMetricEvent` | Eventos de VIEW/LEAD/SALE para analytics |
| `Avaliacao` | A nota (1 a 5) que o usuário dá ao painel. Uma por pessoa (`@@unique([tenantId, usuarioId])`), sem FK para o usuário. `lidaEm` nula acende o contador do super-admin |
| `NovidadeConfig` | A publicação automática das Novidades, numa linha só (`id = 1`) |
| `Comunicado` / `ComunicadoVisto` | O aviso avulso (`tenantId` nulo = todos) e quem já viu. Não se edita: encerra-se e manda-se outro |
| `ConsumoIA` | Cada chamada ao Gemini, com tokens de entrada e saída, imobiliária, pessoa e rota |
| `SessaoUsuario` | A sessão do painel pelo `jti`, registrada no primeiro uso (`services/sessoes.js`) |
| `InteresseComercial` | Quem pediu contato comercial pela landing, com o resultado do e-mail (`envio`) e a marcação de atendido. Da Omnimob, sem `tenantId` |
| `Novidade` / `NovidadeVisto` | A apresentação da semana (chave = a terça, `AAAA-MM-DD`; `RASCUNHO` → `PUBLICADO`) e cada vez que alguém a abriu. Sem `tenantId` na `Novidade` de propósito: é da Omnimob, e o corte é por pessoa em `services/novidades.js` |
| `EmailAutomatico` | O e-mail automático que já saiu, pela chave. É o que impede o segundo envio |
| `ItemCatalogo` | Tipo de contrato, campo de área ou grupo de atributos da imobiliária |
| `Lancamento` | A conta a pagar ou a receber. `grupo` junta as parcelas. Categoria é só o nome: `PUT /api/financeiro/categorias` renomeia em todas |
| `Compromisso` | A agenda: visita, reunião ou vistoria, com responsável, cliente e imóvel |
| `MetaCorretor` | A meta de venda do mês, uma por corretor |
| `RelatorioAgendado` | O relatório que a pessoa pediu por e-mail, com `proximoEm` |
| `InscricaoPush` | O navegador que aceitou aviso de lead. `endpoint` único: o mesmo computador com outra pessoa passa a ser dela |
| `Videoaula` | Vídeo da Ajuda. Da Omnimob, sem `tenantId` |
| `TelemetriaRota` | Chamadas, erros e tempo por dia e rota. Sem id nem cliente |
| `Negocio` | **Flow.** O negócio no funil. `codigo` é inteiro sequencial porque é um id que PESSOAS dizem em voz alta. Guarda as duas travas (quem validou e quando) e o split congelado |
| `NegocioEvento` | Histórico do negócio, com `usuarioNome` copiado |
| `NegocioDocumento` | Comprovação cadastral. Arquivo no Cloudinary; `verificado` é separado de "existe o arquivo" |
| `ModeloContrato` / `Contrato` | A minuta em branco e a preenchida. O `corpo` do contrato é **congelado** — editar o modelo não muda contrato assinado |
| `ContratoSignatario` | Quem assina. Sem FK: testemunha e procurador não são cadastro |
| `RascunhoVitrine` / `VersaoVitrine` | O rascunho do editor de vitrine (um por imobiliária, com `versao` para recusar dois editores) e cada publicação (as 30 mais recentes). Fora da trilha de auditoria: o autosave grava a cada segundo de silêncio. Ver `routes/editorVitrineRoutes.js` |
| `FonteCaptacao` / `CaptacaoEvento` | A porta de cada portal, e o corpo CRU de cada chamada (90 dias). Sem o corpo original não há como descobrir por que um portal parou |

**Campos que a vitrine lê:** `Usuario.exibirNaVitrine` (opt-in), `foto`,
`creci`, `whatsapp` e `cargoVitrine` alimentam o widget de Equipe;
`Tenant.horarioAtendimento` (Json) e `Tenant.fundadaEm` alimentam Horários e
Números. Os widgets nasceram com dado inventado no código — "Ana Souza",
"200+ imóveis vendidos", "Rua das Flores, 123" — porque não havia coluna de
onde tirar o verdadeiro.

**Roles:** `ADMIN` | `AGENT` | `SHOWCASE_EDITOR`
**Estágios do lead:** `NOVO` | `EM_ATENDIMENTO` | `VISITA` | `PROPOSTA` | `GANHO` | `PERDIDO`
**Status de imóvel:** `DRAFT` | `ACTIVE` | `INACTIVE`

**Seed:** `apps/api/prisma/seed.js`
- Tenant `imobiliaria-centro` e `casa-nobre`
- Usuários de teste (senha `admin`): `admin`, `editor`, `admin-casa`
- Super-admin `super@omnimob.app` no cargo `Administrador` da plataforma (tudo ligado)

> **Nunca aponte `--shadow-database-url` para o banco de dev.** `prisma migrate
> diff --from-migrations` RESETA o shadow database para replicar as migrations
> nele; apontado para o Supabase de dev, ele apaga tudo. Para conferir uma
> migration escrita à mão, use um Postgres local descartável (o CI faz isso).

---

## Frontend (`apps/web`)

| Item | Detalhe |
|------|---------|
| Framework | React 18 + Vite 6 |
| Router | React Router 6 (BrowserRouter) |
| Estilo | CSS puro (`src/styles.css`, 28KB) — sem Tailwind |
| Imagens | Cloudinary (upload direto pelo browser) |
| Estado | `useState` local + `localStorage` para sessão |

**Entry:** `apps/web/src/main.jsx` → `App.jsx`

**Testes:** `npm test` em `apps/web` (runner nativo do Node). Ao contrário dos da
API, estes são de **função pura e de renderização isolada** — não encostam no
banco. `test/loader.mjs` resolve import sem extensão e transpila JSX com o
esbuild que já vem dentro do Vite, então nenhuma dependência nova entrou.

| Arquivo | O que guarda |
|---|---|
| `test/paridade.test.jsx` | cada peça da vitrine renderizada nos dois modos → HTML idêntico |
| `test/layout.test.js` | colisão, cascata, independência desktop/mobile, reflow idempotente |
| `test/normalizacao.test.js` | migração de config antigo, espelho legado, tolerância a lixo |
| `test/imagemResponsiva.test.js` | as URLs de foto redimensionada (Cloudinary/Unsplash; o resto intocado) e a trava do pacote: só as páginas da vitrine entram por `import` estático no `App.jsx` |
| `test/dadosEstruturados.test.js` | o JSON-LD: endereço oculto não vaza, número ausente não vira zero, e o anúncio só vira `Product` com preço E foto (sem os dois, o Rich Results Test acusa erro) |
| `test/autosave.test.js` | a trava do autosave do editor (`puck/autosave.js`): abrir sem mexer não grava (a normalização do Puck dispara `onChange` sozinha); uma gravação de cada vez; a falha volta a ser pendente e tenta sozinha; `agora()` espera tudo antes de publicar |
| `test/barraLateral.test.js` | a barra personalizada: a seção mostra só o escolhido com o pai em volta; chave que o cargo não alcança não reabre nada; criar, renomear, mover e apagar seções |
| `test/mira.test.js` | onde a peça cai: acima, abaixo ou ao lado, e a vaga aberta pela prévia sem mudar a decisão |
| `test/chaveDaTela.test.js` | a lista e o cadastro da mesma tela dividem a chave: abrir um registro não recria a página |
| `test/catalogosDoImovel.test.js` | o nome e a cor do contrato do catálogo no cartão, e as metragens criadas pela imobiliária ao lado das de fábrica |
| `test/naHora.test.js` | a lista que muda no clique: a recusa do servidor desfaz só aquela mudança |
| `test/barraInferior.test.js` | as quatro telas da barra do celular: só as que o cargo alcança, com os leads na frente |
| `test/whatsapp.test.js` | o link do WhatsApp leva o 55 uma vez só (sem ele abre a conversa de outro país), e o compartilhar do iPhone pede um segundo toque em vez de falhar |
| `test/avisoNoNavegador.test.js` | o `sw.js`: aviso sem dado de cliente, e o clique não tira ninguém de uma tela com trabalho |
| `test/agenda.test.js` | as contas de semana e mês no fuso de Brasília, e o prazo da inatividade |
| `test/buscaDeAtalhos.test.jsx` | as telas e ações da busca: só as do cargo e do módulo, sem acento e em qualquer ordem |
| `test/esqueletos.test.js` | nenhuma tela do painel ou do super-admin espera com texto no lugar do esqueleto |
| `test/listasDoPainel.test.js` | as letras do menu "⋮" (E edita e D exclui em toda tela) e a ordem das colunas |
| `test/exportar.test.js` | o Excel e o PDF gerados no navegador |
| `test/landingSemFiccao.test.js` | a landing e as páginas públicas não voltam a ter depoimento de exemplo, número inventado, promessa do que não funciona nem link de WhatsApp sem número |
| `test/aberturaDaLanding.test.js` | a abertura não cobre a vitrine do cliente, o login, um link direto nem quem já entrou, e sai da tela mesmo que a página nunca carregue |
| `test/recepcao.test.js` | o assistente de primeiro acesso: ficha salva não é pedida de novo em outro aparelho, e quem assina é recebido uma vez |
| `test/desenhoPerdido.test.js` | o desenho em canvas volta sozinho quando o navegador o descarta por falta de memória de vídeo |
| `test/planosDaLanding.test.js` | o preço da landing é o do Stripe; dez recursos à vista e nenhum se perde no resto |
| `test/comissaoDaLanding.test.js` | a calculadora de comissão: as partes somam o total com qualquer número digitado |
| `test/escritaDaLanding.test.jsx` | a escrita do logo no lugar do nome, com o texto inteiro para leitor de tela e busca |
| `test/transicaoDePagina.test.js` | o sentido da viagem entre as páginas do site, e o painel e o login fora dela para quem tem sessão |
| `test/medidasRegistradas.test.js` | nome de `@property` não se repete entre folhas: uma página desmontava a outra |

### Rotas principais (App.jsx)
```
/login                          → LoginPage
/termos /privacidade /sobre     → páginas institucionais (público)
/contato /vitrines              → contato e galeria de vitrines reais (público)
/vitrine/:tenantSlug            → ShowcasePage (público)
/vitrine/:tenantSlug/imovel/:id → ShowcasePropertyPage (público). A ficha segue o
                                  formato dos portais: título COMPOSTO ("Apartamento para
                                  comprar com 68 m², 2 quartos e 1 vaga por R$ 450.000"),
                                  cômodos e metragens com frase de apoio, descrição sob o
                                  título do corretor, infraestrutura (atributos + o que tem
                                  por perto), mapa do BAIRRO (nunca da rua oculta) e cartão
                                  de contato com WhatsApp / "Ligamos para você" / formulário
                                  + pedido de visita
/vitrine/:tenantSlug/imovel/:id/lp        → a MESMA página em modo `isolada`: sem menu,
                                            sugestões nem rodapé — landing de anúncio pago.
                                            noindex, canonical na página normal
/vitrine/:tenantSlug/imoveis/:regiao[/:tipo] → RegiaoPage: "imóveis em <bairro>" e
                                            "<tipo> em <bairro>". São as páginas que concorrem
                                            na busca por bairro; entram no sitemap e recebem
                                            link do widget de Regiões e de toda página de imóvel.
                                            Regra em `utils/regioes.js` (espelho em
                                            `api/services/paginasDeRegiao.js`; teste cobra que
                                            os dois são o mesmo código)
/vitrine/:tenantSlug/editar     → VitrinePuckPage (o editor, com Puck). /editar/classico redireciona
/                               → DashboardPage (admin)
/leads                          → LeadsPage
/auditoria                      → AuditoriaPage (registro de atividade)
/financeiro                     → FinanceiroPage (contas e mês a mês)
/agenda                         → AgendaPage (semana e mês)
/relatorios?ver=assistente      → "Pergunte aos seus dados" (Premium), dentro dos relatórios
/suporte[/:numero]              → SuportePage — os chamados da imobiliária e a
                                  conversa de cada um (lista e conversa são a
                                  MESMA página). Abrir chamado continua sendo o
                                  modal de Ajuda; a página não duplica o
                                  formulário. Chega por Ajuda › Meus chamados
/imoveis/:propertyId            → PropertyInsightsPage
```

### Arquivos-chave
```
src/
├── App.jsx                  — roteamento, proteção de rotas, sessão
├── api.js                   — cliente HTTP (fetch), token JWT via header
├── session.js               — localStorage: salva/carrega user+tenant+token
├── styles.css               — todo o CSS global
├── utils/
│   ├── showcaseConfig.js    — normaliza/valida o JSON de config da vitrine
│   └── uploadToCloudinary.js
├── components/
│   ├── AdminLayout.jsx
│   ├── PropertyForm.jsx
│   ├── PropertyList.jsx
│   ├── showcase/           ← A VITRINE. Fonte de verdade visual das duas telas
│   │   ├── ShowcaseRenderer.jsx  — ordena, posiciona e desenha as peças
│   │   ├── ShowcaseHeader/Hero/Highlights/PropertyGrid/PropertyCard/Footer
│   │   ├── ShowcaseWidget.jsx    — despachante único de tipos de widget
│   │   ├── widgets/              — um componente por tipo
│   │   ├── contexto.jsx          — público × editor (texto, links) + dados reais e filtro
│   │   ├── tema.js               — cores, fonte, breakpoint, link do WhatsApp
│   │   ├── engine/               — física de layout, sem DOM e sem React
│   │   ├── useAlturasReais.js    — medição por ResizeObserver
│   │   └── useLayoutResolvido.js — medir → engine → layout (uso da vitrine)
│   └── builder/            ← só os CONTROLES de edição (ver seção abaixo)
│       ├── hooks/          — gesto, histórico, zoom, autosave
│       ├── canvas/         — moldura da peça, guias, barra de formatação
│       ├── panels/         — biblioteca/camadas (esquerda) e inspetor (direita)
│       ├── toolbar/        — barra superior
│       ├── data/           — biblioteca de peças, templates, paletas
│       ├── AlcaDeArrasto.jsx     — a alça do dnd-kit
│       ├── dndEditor.js         — sensores (ponteiro, toque, teclado)
│       └── OnboardingOverlay.jsx — modal de boas-vindas (1ª visita)
└── pages/
    ├── LoginPage.jsx
    ├── DashboardPage.jsx
    ├── LeadsPage.jsx
    ├── PropertyInsightsPage.jsx
    ├── ShowcasePage.jsx
    ├── ShowcasePropertyPage.jsx
    └── VitrinePuckPage.jsx       ← o editor (Puck); as peças e a ponte moram em src/puck
```

**Env vars do web (`.env` em `apps/web`):**
```
VITE_CLOUDINARY_CLOUD_NAME=dpwuxmbli
VITE_CLOUDINARY_UPLOAD_PRESET=domus-app
```

---

## Vitrine e Editor (`components/showcase/` + `components/builder/`)

A feature mais complexa do produto. Construtor visual onde a imobiliária monta a
própria vitrine; o resultado é gravado como JSON em `tenant.showcaseConfig`.

### A REGRA MAIS IMPORTANTE: o editor não desenha a vitrine

> **What You See Is What You Get.** O mesmo `showcaseConfig`, no mesmo modo,
> produz a mesma página no editor e no ar.

```
                showcaseConfig
                      │
              ShowcaseRenderer          ← componentes ÚNICOS
                 │        │
          ┌──────┘        └──────┐
       EDITOR                  VITRINE
    + BuilderPiece            (nada em volta)
      contorno, alça,
      seleção, guias
```

`components/showcase/` é a vitrine. `components/builder/` são os **controles**
que ficam em volta dela. O construtor põe aparato de edição EM VOLTA do
conteúdo, **nunca no lugar dele** — não existe uma segunda versão de cabeçalho,
cartão de imóvel ou widget para o editor, e criar uma é o defeito, não a
solução.

Já houve duas de tudo, e elas divergiram: o bloco de números aparecia como uma
linha de texto com barras no editor e como uma grade de cartões na página; o CTA
tinha uma "Configuração do Botão" de um lado e um botão redondo do outro; o
cartão de imóvel do editor não mostrava selos nem metragem; o cabeçalho tinha
paddings diferentes; e o celular publicava widgets a 100% de largura mesmo com o
editor mostrando 49%.

**A diferença entre os dois modos é só COMPORTAMENTO**, e mora num lugar só,
`showcase/contexto.jsx`:

| Público | Editor |
|---|---|
| texto é texto | o mesmo elemento com `contentEditable` |
| link navega | link sem destino |
| busca e chips filtram a grade | filtro é no-op (esconder imóveis da prancheta assustaria) |
| o mapa recebe o ponteiro | `pointer-events: none` (iframe engoliria o arrasto) |

Nunca: padding, fonte, estrutura, largura, posição, cores, componentes internos.

Campo que **não aparece como texto** na página publicada (URL de CTA, endereços
das redes) é editado no **inspetor**, não na prancheta — desenhá-lo no canvas
significaria mostrar algo que a vitrine não tem.

`npm test` em `apps/web` renderiza cada peça nos dois modos e exige HTML
idêntico depois de remover as afordâncias de edição. Se alguém acrescentar um
invólucro ou um padding só de um lado, o teste aponta.

> **O editor CLÁSSICO foi removido em 31/10/2026** (`ShowcaseEditorPage`,
> `builder/canvas`, `builder/hooks`, `builder/panels`, `builder/toolbar`,
> `builder/ia`). O que segue sobre peças, engine, física e alturas continua
> valendo para a **vitrine pública**, que ainda desenha o formato de
> coordenadas das imobiliárias que nunca publicaram pelo editor novo. De
> `components/builder` ficaram só `data/` (modelos, biblioteca, temas) e o
> `EditorEsqueleto`, que o Puck usa. Quantas faltam migrar e a volta de uma
> imobiliária ao formato antigo: `npm run vitrines-classicas` (na API). O CSS
> do clássico (`.editor-shell` no `styles.css`) ainda não foi limpo.

### A regra que organiza tudo

**Uma peça é uma peça.** Os seis blocos fixos (`header`, `title`, `highlights`,
`properties`, `footer`) e os widgets viram a mesma coisa para a engine:

```js
{ id: "b:header" | "w:<widgetId>", kind, key, x, y, w, h, locked, hidden }
```

`x`/`w` em % da largura do canvas, `y`/`h` em pixels. Os adaptadores em
`engine/pieces.js` (`toPieces` / `applyPieces`) são o único lugar que sabe que
bloco mora num mapa e widget num array. Antes eram duas físicas separadas — e
era daí que saía o "widget dentro do bloco": o array não participava de colisão
nenhuma.

### Camadas

| Pasta | O que é | Não pode |
|---|---|---|
| `showcase/engine/` | colisão, cascata, encaixe, reflow, adaptadores | tocar DOM ou React |
| `showcase/*.jsx` | o desenho da vitrine — as duas telas | saber que existe editor (só o contexto sabe) |
| `builder/hooks/` | gesto, histórico, zoom, autosave | conter regra de layout |
| `builder/canvas/` | moldura, guias, barra de formatação | desenhar conteúdo de vitrine |
| `builder/panels/`, `toolbar/` | biblioteca, camadas, inspetor, barra | conhecer física |

A engine mora em `showcase/` e não em `builder/` por uma razão prática: a
página pública a usa. Vitrine dependendo de `components/builder/` seria a porta
para o editor voltar a vazar para dentro dela.

`ShowcaseEditorPage.jsx` só compõe e traduz intenção de interface em chamada de
engine.

**Biblioteca:** `dnd-kit` — e SÓ como camada de entrada (ponteiro, toque,
teclado, limiar de ativação), com `feedback: "none"` para ele não mover o
elemento por conta própria. A geometria é nossa. Ver o cabeçalho de
`dndEditor.js` para por que não `react-grid-layout`.

**Física (`engine/collision.js`):** a peça arrastada é a **âncora** — ela encosta
na borda mais próxima da peça que mais invadiu, e quem estiver no caminho desce.
As duas fases (cascata e afastamento) só **aumentam** `y`; é isso que garante
convergência e que nada termine sobreposto. Mover para cima nessa etapa parece
mais gentil e faz o par oscilar — está comentado no arquivo.

**Alturas dinâmicas:** o `h` guardado é `min-height`, e o conteúdo passa disso (o
bloco de imóveis declara 640px e desenha 1051). `showcase/useAlturasReais.js` mede
por `ResizeObserver` — que ignora o `transform: scale()` do zoom, ao contrário do
`getBoundingClientRect()` que havia antes — e o reflow só roda quando a altura
cresce de verdade. **As duas telas usam a mesma medição e a mesma função de
resolução** (`ajustarAlturasMedidas`); o que muda é o destino: o editor grava o
resultado no documento, a vitrine guarda só para renderizar
(`useLayoutResolvido`). A `ShowcasePage` tinha um algoritmo próprio para isso —
com deslocamento especial do bloco de imóveis e empilhamento em coluna única no
celular — e era uma segunda engine, com resultados diferentes.

**Gesto sem tremer:** o arrasto NÃO escreve no `form`. Cada quadro recalcula a
partir do config congelado no início e entrega o resultado num estado
transitório; ao soltar, grava uma vez. É o que impede
`pointermove → setForm → render de dezenas de cartões de imóvel`.

**Undo/redo:** `hooks/useBuilderHistory.js`, duas pilhas, máximo 50. Um gesto =
uma entrada (registrada no início, não a cada quadro). Ctrl+Z / Ctrl+Y /
Ctrl+Shift+Z. Os instantâneos do "Histórico de versões" são outra coisa: ficam no
`localStorage` chaveado pelo **id** do tenant (ver `utils/chaveDoTenant.js`).

**Autosave:** `hooks/useShowcaseAutosave.js`, debounce de 1s sobre o `form`,
pausado durante o gesto.

### Assistente de IA (Premium)

> **A tela do assistente saiu junto com o editor clássico** (ela só existia
> lá, e desde a migração para o Puck nenhum botão levava até ela). A API
> (`POST /api/ai/vitrine`, `services/vitrineIA.js`) continua, à espera do porte
> para o Puck — que precisa de outro vocabulário de operações, porque o Puck é
> árvore e não coordenadas.

`components/builder/ia/` + `apps/api/src/services/vitrineIA.js`. A pessoa escreve
"deixe com cara de alto padrão" e vê as peças se moverem, uma a uma, com o motivo
de cada passo em português ao lado.

> **A IA devolve OPERAÇÕES, nunca um `showcaseConfig` novo.** Três motivos: um
> documento reescrito do zero volta com peças a menos; não dá para mostrar
> acontecendo; e a física deixaria de valer. Cada operação passa por `moverPeca`
> / `redimensionarPeca` — as MESMAS funções do arrasto do mouse —, então a IA não
> consegue produzir layout inválido e o resultado dela é indistinguível do que
> uma pessoa faria.

O vocabulário (widgets, fontes) vem do CLIENTE a cada chamada, lido de
`builder/data/biblioteca.jsx` e `builder/data/temas.js`. Uma cópia na API
divergiria no primeiro widget novo. `services/vitrineIA.js` peneira o que o
modelo devolve antes de a tela ver: alvo inexistente, coordenada fora da faixa,
tipo repetido, fonte fora da lista, e a regra que não se quebra — `b:properties`
não pode ser removida nem ocultada.

Um plano = **uma** entrada no histórico (quem desfaz está desfazendo "o que a IA
fez", não o quarto movimento). Ao fim, se o plano mexeu no layout, a página
compacta: as operações são sequenciais e cada cascata empurra a seguinte, o que
levava a grade de imóveis de 770px para 2694px.

`test/vitrineIA.test.js` cobre o que acontece quando o modelo erra — é a única
suíte da API que não toca no banco.

**As opções de PÁGINA da raiz do Puck** (todas gravadas no `showcaseConfig`
por `opcoesDaPagina` e semeadas de volta por `traduzirConfig`):
- `zebrado` (só `false` desliga) → classe `is-zebrada`; o CSS alterna o fundo
  por tema (`--zebra`). Na página publicada a faixa vai até a borda do monitor
  (`.showcase-puck > .vitrine-puck` deixa de recortar em X; quem segura o
  estouro é o `.showcase-body` de fora); no editor fica na moldura de 20px.
- `larguraLivre` → classe `is-larga` (a folha deixa de parar em 1400px), e
  `larguraDasPecas` (%, via `--peca-largura`), que só aparece com a página
  livre.
- `espacamento.{interno,externo}` (px) → `--peca-interno` / `--peca-externo`.
Cada PEÇA tem os seus: `larguraDaPeca` (livre = sangra até a borda do
monitor mesmo com a página travada), `largura` (%), `espacoInterno`,
`espacoExterno` — o `.puck-envolucro` de `PecaDaVitrine` aplica; o da peça
vence o da página. Os modelos (`BUILDER_TEMPLATES`) trazem esses valores como
identidade própria (o "Luxo" é largo e arejado; o "Compacta", justo e sem
zebra).

**O que a landing mostra no editor existe no editor.** O degradê do banner
(`degrade` + `corDoDegrade`, em toda peça com imagem; `ComBanner.jsx`) leva a cor
cheia de um lado até a foto; com ele o cartão do widget perde o vidro. O título
tem `alinhamento`; as cores da peça podem seguir a página (`var(--accent)` e
`var(--tenant-secondary)` gravados no lugar do hex); o cabeçalho tem `menu`,
`botao` e `botaoEstilo` (`showcase/menuDoCabecalho.js`: cada destino é o `id` de
uma peça, e "Comprar"/"Alugar" filtram a grade, também vindo da ficha de um
imóvel por `?contrato=`); e a busca filtra por quartos e preço. Tudo nasce no
valor antigo: página publicada não muda sozinha. O cabeçalho pinta com
`--accent`, e não com `tenant.primaryColor`.

**Rascunho e publicação (31/10/2026):** o autosave (`puck/autosave.js`, um
segundo de silêncio) grava um RASCUNHO em `/api/editor-vitrine/rascunho`, e só
o botão **Publicar** leva ao ar — antes cada alteração ia ao ar sozinha. A
trava da abertura (nada grava antes do `onAction` do Puck), a fila de uma
gravação por vez e a falha que volta a ser pendente moram no módulo e têm teste.
Conflito de versão (outra aba ou pessoa) pausa o autosave e mostra "Recarregar".
Fechar a aba com algo não salvo pede confirmação, e o pendente vai na saída com
`keepalive`. O histórico de versões vem do servidor; as antigas do
`localStorage` aparecem à parte. A vitrine ainda no formato antigo migra na
primeira PUBLICAÇÃO; a volta (apagar a chave `puck`) é
`npm run vitrines-classicas -- --slug=X --voltar --aplicar`. A gravação que falha
tenta de novo sozinha (5 s, 10 s, 20 s… até 1 min). A situação ("Não publicado")
mora no cabeçalho, e não por cima da página.

**Visualizar** abre `/vitrine/<slug>?rascunho=1` em outra aba: a página pública
desenhada com o rascunho. O parâmetro só vale com sessão da MESMA imobiliária;
visitante com esse endereço vê a página que está no ar.

**Tudo no editor se desfaz.** O Puck deixa `setData` FORA do histórico se
ninguém pedir: todo `dispatch({ type: "setData" })` nosso leva
`recordHistory: true`. Trocar o documento (modelo, versão, "Voltar à primeira
versão") é um despacho desses, precedido de `useConfirm`, e não um editor
remontado. "Descartar alterações" recarrega, e por isso não tem volta. Com o
cursor num texto, o Ctrl + Z é o das letras (`useTeclasDeTexto`). O Esc não sai
do editor: `paiDaRota` devolve a própria rota.

**Bloco único:** `unico: true` em `comAfordancias` (os cinco blocos da página) não
duplica, e o cartão da gaveta fica apagado enquanto houver um na página. A grade
de imóveis continua sem exclusão, a não ser que haja duas.

**"Aparece em"** (`aparelho`: vazio, `computador` ou `celular`) esconde a peça por
CSS na largura de 768px: o HTML publicado é um só. No editor fica uma tarja no
lugar dela.

**Em janela menor que 1600px** os painéis estreitam e a barra lateral do painel
entra recolhida (sem gravar): é o que faz a página aparecer a 57% em 1366px.

**A gaveta do editor** tem categorias (`categories` em `configVitrine`) e a
`other` é invisível: a `Secao` (colunas) e a peça genérica `Widget` seguem na
config — documentos antigos e o agrupar-ao-lado precisam delas — mas não são
oferecidas; seção nasce só de arrastar uma peça ao lado da outra.

**Cliques dentro da peça:** `useSelecionarAoClicar` (na ponte) roda na
captura; para alvo interativo (botão, link, campo) ele NÃO interrompe o
evento e adia a seleção — era o `stopPropagation` ali que deixava "+ Etapa",
"+ Região", "+ Destaque" e os "×" mortos.

**Prévia de reordenar:** além das colunas, `previaDeSecao.empilhar` abre a
vaga acima/abaixo do alvo (margem animada, `--abre`) e põe a cópia da
arrastada nela. Onde ela cai é decidido por `puck/mira.js`, a MESMA conta no
arrasto e no clique, feita sobre as caixas medidas antes de a prévia abrir. Peça
que já existe: quem grava a ordem é o Puck. Peça da gaveta: ao soltar, a ponte a
leva para onde a prévia mostrou (`moverPara`), porque a conta do Puck é outra.

**A peça da gaveta aparece montada na prévia** (`puck/ensaioDaPeca.jsx`): o
mesmo `render` e os mesmos `defaultProps` do Puck, desenhados escondidos dentro
da folha e copiados para a vaga. Nada entra no documento, então o autosave e o
desfazer não enxergam. A peça que nasce vazia (Destaques) mostra só o nome.

**Estrutura: juntar e "fim da página"** (`puck/ArrastoNaEstrutura.jsx`): a
linha arrastada sobre o MEIO de outra linha acende o alvo com um selo
("Criar seção", "Entrar na seção", "Pôr ao lado", ou o motivo da recusa) e, ao
soltar, vira colunas pela MESMA `agruparCom` do arrasto lateral no canvas; as
bordas da linha continuam sendo o antes/depois do Puck. Abaixo da última linha,
quando ela é de dentro de uma seção, é "fim da página". Nos dois casos o vigia
cancela a soltura do Puck com um Esc sintético (`cancelable`, senão o
`useSaidaDaTela` tira a pessoa do editor) e muda a árvore num despacho só.

**Colocar com um clique** (`puck/pecaArmada.js` + `useColocarAoClicar` na
ponte): clicar no cartão da gaveta arma a peça; o próximo clique na prancheta a
põe ali, com a mesma prévia e as mesmas regras do arrasto (meio = acima/abaixo,
lateral = colunas, fora de peça = fim da página). Esc ou o mesmo cartão
desarmam. Arrastar continua igual.

**Prévia dos modelos:** `builder/data/PreviaDoModelo.jsx` desenha a página em
miniatura a partir do `config` (widgets com glifo por tipo, zebra e respiro do
modelo), desktop por padrão e alternando com o celular com o mouse em cima. É
a mesma nas três telas (assistente, gaveta do Puck, painel do clássico).

**WhatsApp dos widgets:** `ctaUrl: "https://wa.me/"` sem número é marcador;
o número vem de `dadosDaVitrine.contato.whatsapp` (`numeroWhatsAppDaVitrine`).
As peças com botão ganharam o campo "Endereço do botão" no inspetor.

**Horário de atendimento:** `components/HorarioAtendimento.jsx` — dias da
semana marcáveis, horário único ou por dia; grava o MESMO
`[{dias, abre, fecha, fechado}]` de sempre, com `dias` gerado ("Segunda a
sexta"). Usado no assistente e nas Configurações.

**Modelo obrigatório no assistente de boas-vindas:** `ModeloDaVitrinePasso`
lista os MESMOS `BUILDER_TEMPLATES` do editor mais "Em branco", grava por
`PUT /me` e marca `showcaseConfig.modeloEscolhido`; conta com ficha mas sem
modelo vai direto a esse passo em vez de fechar. A gravação já leva o documento
do Puck (`traduzirParaPuck`): pelo formato de coordenadas, a página nascia
espremida no celular até alguém publicar pelo editor.

### `showcaseConfig` (formato gravado)

```js
{
  version: 2,
  layout:       { header, title, highlights, properties, footer }, // desktop
  mobileLayout: { ... },                                            // independente
  blockStyles:  { header: { backgroundColor, color, backgroundImage, backgroundOverlay, backgroundBrightness }, ... },
  highlights: [{ title, description }],
  highlightStyles: [{ backgroundColor, color }],
  widgets: [{
    id, type, title, content, ctaLabel, ctaUrl, backgroundColor, color,
    layout: { desktop: { x, y, w, h }, mobile: { x, y, w, h } },
    x, y, w, h,          // espelho do desktop, para leitores antigos do JSON
    hidden, locked,
  }],
  appearanceMode: "dark" | "light",
  globalFont, footerTitle, topHeader, hiddenBlocks, lockedBlocks,
}
```

**Compatibilidade:** `normalizeShowcaseConfig()` é a única migração. Widget antigo
chega com `x/y/w/h` soltos e sai com `layout.desktop`/`layout.mobile`
preenchidos (mobile começa como cópia do desktop, que é o comportamento de
antes). Os campos soltos continuam na saída espelhando o desktop — a vitrine
pública lê por ali. Ao mexer no formato, a migração é dela e de mais ninguém.

### Interface

```
┌──────────────────────────────────────────────────────────────┐
│ contexto + status        Desktop|Mobile        undo zoom •••  │
├────────┬──────────────────────────────────┬──────────────────┤
│ rail   │            prancheta             │    inspetor      │
│ + peça │  (folha centrada, dots, zoom)    │  página OU peça  │
│ camadas│                                  │                  │
└────────┴──────────────────────────────────┴──────────────────┘
```

- **Esquerda:** Adicionar (biblioteca, clicar ou arrastar), Camadas (👁/🔒,
  clique seleciona), Templates. Vira tira de ícones abaixo de 1180px.
- **Prancheta:** folha centrada sobre fundo neutro, zoom (`Ctrl+roda`, `Ctrl+0`,
  encaixar na largura), mobile num frame de 430px sem zoom.
- **Direita:** sem seleção edita a PÁGINA (aparência, fonte, cores, empresa,
  peças ocultas); com seleção edita a PEÇA (layout X/Y/L/A, aparência, conteúdo,
  ações). Seções recolhíveis.
- **Seleção:** contorno fino, etiqueta flutuante com o nome (é ela a alça de
  arrasto — o miolo fica livre para editar texto), alças pequenas nos cantos,
  barra contextual com duplicar/travar/ocultar.

O CSS do editor é escopado em `.editor-shell` no `styles.css` (`editor-*`,
`builder-piece*`), e não em template literal.

---

## Landing e páginas públicas

**Divisão por rota.** Tudo vivia num pacote só de 2,6 MB: quem abria a landing
baixava o painel inteiro antes de ver a primeira palavra. Hoje `App.jsx` carrega
sob demanda (`lazy`) a landing, o editor de vitrine, o super-admin, as páginas
institucionais e o **painel** — este num pedaço só (`pages/painel.js`), porque
são telas que a mesma pessoa percorre na mesma sessão. No pacote comum ficam só
as três páginas da vitrine (vitrine, imóvel, região): é a página que o
visitante abre no celular e a que o Google mede. Ele caiu de 1,77 MB para
656 kB (490 → ~105 kB comprimido). **Tela nova do painel entra em
`pages/painel.js`, nunca com `import` direto no `App.jsx`** —
`test/imagemResponsiva.test.js` falha se isso acontecer.

**Vitrine rápida — o que o PageSpeed cobra** (tarefa de performance/SEO):
- **Fotos do tamanho em que aparecem** (`utils/imagemResponsiva.js`): `srcset`
  por URL — Cloudinary com `f_auto,q_auto,c_limit,w_N`, Unsplash com `w`. O
  primeiro cartão da grade e a foto do palco da ficha levam
  `fetchpriority="high"`; o resto, `loading="lazy"`. Foto 360° e lightbox ficam
  na resolução original.
- **Busca adiantada**: um script síncrono no `index.html` dispara as buscas da
  vitrine (`/vitrine/<slug>` e `<slug>.omnimob.app`) antes de o pacote chegar;
  o `request()` de `api.js` as recolhe (`window.__buscaAdiantada`).
- **GET sem `Content-Type`**: o cabeçalho obrigava um preflight CORS antes de
  cada leitura pública.
- **Fonte sem bloquear** (`media="print"` + `onload` no `index.html`); o
  `@import` duplicado do `styles.css` saiu.
- A ficha espera a imobiliária antes de desenhar o cabeçalho (era CLS 0,83).

O que falta para ≥ 90 no celular é do **servidor**: a API pública leva 2–4 s
para responder (ver o PR da tarefa).

> Pedaço carregado sob demanda pode FALHAR ao baixar — deploy com a aba aberta
> troca o hash do arquivo, e o `import()` rejeita. `components/LimiteDeErro.jsx`
> envolve o `Suspense` (não o contrário: o Suspense espera, não captura) e
> oferece recarregar em vez de deixar a tela em branco.

**O painel no celular (≤640px)** troca a barra lateral pela
`components/BarraInferior.jsx` (quatro telas + Menu, escolhidas por
`utils/barraInferior.js` da mesma lista da lateral); o Menu é a própria lateral,
aberta por cima da tela. É a mesma tela com outro desenho: as regras moram em
`components/painelNoCelular.css` e não valem acima de 640px. Tela nova segue o
que já está lá:
- menu, lista de opções e janela sobem de baixo; filtro fica atrás de um botão
  (`FiltrosDaLista`, em `adminUi.jsx`); alvo de toque tem 44px;
- campo com letra menor que 16px faz o iPhone ampliar a página ao tocar;
- não há hover nem arrasto confiável: o que depende deles pergunta `semMouse()`
  (`utils/noCelular.js`) e ganha outro caminho;
- o tour não roda abaixo de 900px (`cabeOTour()`), e nenhum texto pode prometê-lo;
- o Safari do iPhone não imprime iframe: PDF e impressão saem da própria página
  (`.folha-de-impressao`, em `utils/exportar.js`);
- a URL do cadastro de imóvel leva `?rascunho=`, porque o iPhone recarrega a aba
  que ficou em segundo plano.

Dá para instalar como aplicativo: o `manifest.webmanifest` é posto só pelo
`AdminLayout`, porque a vitrine é da imobiliária, e não da Omnimob. O
`public/sw.js` **só avisa de lead**: não guarda página nenhuma, para um deploy
nunca ficar preso no navegador.

**A lista muda no clique (`utils/naHora.js`).** Ativar, baixar e excluir mexem na
tela antes de o servidor responder, e a recusa desfaz só aquela mudança. Não
serve para o que o servidor CALCULA (criar, importar): ali a lista recarrega.

**Identidade do painel, no jeito do shadcn** ("IDENTIDADE DO PAINEL", fim do
`styles.css`): seta em vez de mãozinha (só link de texto tem mãozinha; o que
tem cara de item de menu ou de botão, não), botão que não
sobe nem encolhe e botão secundário sem contorno nem fundo — o fundo aparece no
hover, em `color-mix` com a cor do texto. Botão novo segue isso; não volte a pôr
`cursor: pointer` nem borda tingida. O brilho de borda que seguia o ponteiro saiu.

**O acento do painel é o latão do logo**, e não o índigo padrão. São três
variáveis em `html[data-tema-painel]` (o mesmo bloco do `styles.css`):
`--accent`, `--accent-hover` e `--accent-tinta` — a cor do texto que vai SOBRE o
acento cheio, escura no escuro e branca no claro (branco sobre o dourado dá
2:1). Fundo cheio de acento usa `color: var(--accent-tinta, #fff)`, nunca `#fff`.
Cor nova do painel é `var(--accent)` ou `color-mix(in srgb, var(--accent) N%,
transparent)`: hex com sufixo de opacidade (`${cor}22`) quebra quando a cor é
variável, e foi por isso que `StatCard`, `Chip` e `CartaoDeMenu` passaram a
`color-mix`. Vermelho, âmbar e verde claros somem no tema claro: a classe nova
entra em "As cores de ESTADO, no tema claro", no `styles.css`. Ficam de fora o que não lê variável (atributo de SVG, `<input
type="color">`, Stripe, canvas), a cor da IMOBILIÁRIA (`primaryColor`, que pinta
o selo e o avatar) e as cores de categoria (estágio, plano, status). A fonte do
painel é a **Schibsted Grotesk** (`--fonte-painel`); landing, login e vitrine
seguem na Plus Jakarta, e o super-admin ainda não mudou. O editor de vitrine
tem a própria família de tokens (`--ed-accent`, `--ed-accent-tinta`…, em
`.puck-caixa`), também no latão; o que ele desenha DENTRO da prancheta segue
com as cores da imobiliária.

**O hover dos menus e das linhas de tabela DESLIZA** ("O REALCE QUE DESLIZA",
fim do `styles.css`): toda tabela do painel e do super-admin entra sozinha. Um fundo
só, do balão ou da tabela, ancorado no item sob o ponteiro (âncora CSS, sem JavaScript). Menu
novo entra nas listas daquele bloco e declara o próprio `--realce`; navegador sem
âncora fica com o `:hover` comum.

**A busca é uma tela** (`components/BuscaDoPainel.jsx`, regra em
`utils/busca.js`): o "Buscar" da faixa e o Ctrl + K abrem a mesma, que junta
telas, ações, recentes e os registros do servidor. Escolher um registro leva à
tela dele já filtrada (`useChegada`, em `utils/filtrosLembrados.js`).

**Toda lista de cadastro usa as mesmas peças.** Uma barra só (`.lst-barra`: busca
e filtros à esquerda, exportar e "Novo" em `.lst-barra__fim`), a `TabelaDaLista`
(`components/Lista.jsx`: cabeçalho que ordena, clique na linha abre, vira cartão
no celular) e a `Paginacao` (`nome={["conta", "contas"]}`). As ações da linha
moram no "⋮" (`MenuDeCanto naLinha`), que também abre com o botão direito; as
letras vêm de `utils/teclasDoMenu.js`. Lista paginada no SERVIDOR não passa
`valor` nem `porPagina`: ordenaria só a página. O nome da tela já está na faixa —
não repita em `<h2>`; tela sem título próprio usa `useTituloDaTela`.

**O cadastro nunca abre vazio ao editar.** O `AdminLayout` recria a tela a cada
endereço; quando a lista e o cadastro são a MESMA página, isso jogava fora o
formulário já preenchido e mostrava "Novo" até o servidor responder. Essas telas
entram em `utils/chaveDaTela.js`; e aberta direto pelo endereço (F5), a página
mostra `SkeletonFormulario` até o registro chegar.

**Espera tem forma.** Enquanto a resposta não chega, a tela mostra o esqueleto do
que vem (`components/Skeleton.jsx`: `SkeletonTabela`, `SkeletonStats`,
`SkeletonPaineis`, `SkeletonLinhas`…), nunca "Carregando…", zeros ou a tela vazia.
Com erro, o esqueleto sai, e a lista diz que não carregou: nunca o convite a cadastrar o primeiro. Trocar o período conta como espera: o que está na tela
ainda é do outro.

**Lista agrupada** é `agrupar` na `TabelaDaLista`; **criar a opção no próprio
campo** é `aoCriar` no `SelectCustom`; **busca no navegador** é `contemBusca`
(`utils/mencoes.js`, sem acento). Barra com filtro demais leva `is-dupla`.

**Pedir um texto é com `usePergunta`** e **confirmar é com `useConfirm`** (`components/ConfirmModal.jsx`), nunca
`window.confirm` ou `alert`. O `Modal` prende o Tab, devolve o foco a quem o abriu
e, com um sobre o outro, o Esc fecha só o de cima. **Rótulo em letra normal**, sem
caixa alta espaçada. No último minuto antes de a sessão cair por inatividade, o
`AvisoDeInatividade` pergunta.

**O erro vira chamado.** O aviso de erro do painel traz "Abrir chamado", com a
mensagem, a tela e a hora já escritas (`abrirChamadoDoErro` no contexto do
`Outlet`).

**A landing é uma história contada pela rolagem** (`components/landing/`): o
apartamento 142, do cadastro à chave. Cada parte é uma seção com um `.lp-palco`
que gruda na tela e uma linha do tempo do gsap montada por `useCena`
(`rolagem.js`). `RITMO`, ali, é o ÚNICO número do andamento da página.
- **O CSS descreve sempre o estado FINAL da cena.** É o que se vê em "Nenhuma",
  com `prefers-reduced-motion` ou com o celular deitado. Com animação a seção ganha
  `data-animada`, e o gsap move as peças a partir dali.
- **A cidade** (céu, horizonte, prédio) é `cidade.js`, em canvas: função do
  estado, sem laço próprio. `Pessoas.jsx` é o elenco e `Calcada.jsx`, a rua;
  a página das Vitrines, a do Sobre e os modais usam os mesmos.
- **A cena roda também numa cópia invisível** (`ensaio.js`), que faz o Chrome do
  Windows compilar cada pintura antes de a pessoa rolar. Por isso ela só procura
  elemento pelo `q` que recebe. Evite o que custa na primeira pintura: recorte
  em peça que se move, degradê com mais de quatro cores, `color-mix()` dentro de
  degradê, sombra `inset` em caixa arredondada.
- **A cor do menu é a da seção que passa por baixo**: `data-topo` na seção.
- **A escrita do logo no lugar do nome** é `Escrita.jsx`; `aberta` (letras
  espaçadas, como no arquivo do logo) só no cabeçalho e no rodapé.
- **A abertura** (o O sai do símbolo, e as letras, de trás do O) tem a primeira metade no HTML de todas as
  páginas, posta pelo `vite.config.js` (`omnimobSplash.html.js`), para começar
  antes do código; o script `decide` é quem a deixa aparecer só na porta da
  frente da Omnimob, uma vez por aba. A segunda metade é o `omnimobSplash.js`.
- **A troca entre as páginas do site é um elevador** (`utils/transicaoDePagina.js`, desenho em `base.css`),
  sobre a View Transitions API. O App desenha a página MOSTRADA, e não a do endereço, até a próxima
  se montar. Página nova do site entra em `PAGINAS_DO_SITE` (`App.jsx`), na ordem do menu; sem a API, com
  `prefers-reduced-motion` ou em "Nenhuma", a troca é direta. Durante a viagem, as cenas de baixo da
  landing esperam a vez (`naVez`, em `rolagem.js`).
- **`@property` vale para a página inteira** e o CSS de uma rota fica carregado
  na seguinte: nome registrado não se repete em outra folha
  (`test/medidasRegistradas.test.js`).
- **No celular (abaixo de 900px) a história é a mesma, com outro desenho**, em
  `celular.css`: a prancheta `.lp-mesa` passa de 1440×800 para 390×700, o passo
  da rolagem vira `NO_CELULAR` (px, porque a barra do navegador some e volta) e
  o roteiro recebe `celular` como quarto argumento. Não há cópia de ensaio. O
  menu é um `popover` (`Topo.jsx`), e os planos, três abas. A rua das Vitrines
  não tem roteiro ali: empurra-se com o dedo.
  A edição da página tem roteiro PRÓPRIO (`editarNoCelular`, em `Editor.jsx`): a página
  inteira à vista, uma frase no alto e um controle de cada vez embaixo. O passo dos dados do
  modal de teste vira três telas (`PARTES`, em `TrialModal.jsx`), com os mesmos campos.
- **O gsap mede em pixels da TELA**: `y` numa peça com `scale` do CSS precisa ser
  multiplicado pela escala.

**Orçamento de efeitos (`utils/capacidadeDaMaquina.js` + `components/Efeitos.jsx`).**
Um hook classifica a máquina em `completo` / `leve` / `minimo` a partir de
núcleos, memória, `prefers-reduced-motion`, `saveData` e — o que de fato decide —
a **mediana do intervalo entre quadros medida na própria página**. Especificação
mente nos dois sentidos; medição não. O seletor no rodapé deixa a pessoa
discordar da detecção; a escolha fica no `localStorage`.

> **Não existe uma segunda landing "leve".** Duas cópias do mesmo conteúdo
> divergem, e é o defeito que o editor de vitrine já teve. O que muda entre os
> níveis são os EFEITOS, nunca o conteúdo. Efeito novo pergunta pela capacidade
> (`podeWebGL`, `podeQuadroAQuadro`), não pelo nível.

**Páginas públicas (`components/PaginaPublica.jsx` + `pages/publicas/`).** Termos,
Privacidade, Sobre, Contato, Vitrines e a 404, com as cenas em
`components/publicas/`. Dividem com a landing o topo, o rodapé, as cores
(`landing/base.css`) e o motor de rolagem, e não as cenas dela: quem lê a
política de privacidade não baixa a página de vendas. `/vitrines` lê o banco: é
prova, e uma lista escrita à mão envelheceria.

**As telas de entrada** (`CascaDeAcesso.jsx` + `.css`: login, super-admin,
recuperar senha e convite) e **os modais da landing** (`TrialModal`,
`ExitIntentModal`, sobre `<dialog>` por `landing/dialogo.js`) usam os mesmos
tokens e a mesma cidade. O **assistente de primeiro acesso** (`BoasVindasModal.jsx`
+ `boasVindas.css`) é o modal do teste continuado: a mesma loja, com a porta
subindo a cada passo. Se ele aparece ou não é `utils/recepcao.js`. Por ser um
`<dialog>`, o que abre num portal precisa ir para dentro dele (`SelectCustom` já vai).

---

## Convenções e padrões

- **Sem Tailwind** — todo CSS é classes customizadas em `styles.css` ou inline styles em JSX
- **Sem Context/Redux** — estado via props drilling ou `useState` local
- **Sem TypeScript** — JS puro
- **Português** — toda UX, mensagens de erro, labels, comentários de código
- **Inline styles JSX** — telas antigas usam bastante; no editor de vitrine a
  regra virou o contrário: classe em `styles.css` para tudo que se repete, inline
  só para o que é genuinamente dinâmico (`left`, `top`, `width`, `height`,
  `backgroundImage`, cores do cliente, zoom)
- **`formRef` pattern** — `useRef` espelhando o `form` state para closures estáveis em event handlers
- **Multi-tenant por header** — frontend envia `x-tenant-slug` em toda requisição autenticada
- **Cloudinary** — upload direto do browser (sem passar pelo backend)

---

## O que NÃO existe ainda (oportunidades futuras)

- **Status do WhatsApp automático não existe e não vai existir por caminho
  oficial**: o Cloud API entrega mensagens, e status é recurso de consumidor que
  a Meta nunca expôs. O produto gera a arte 1080×1920 e a pessoa publica com um
  toque (`utils/arteParaStatus.js`); quem quiser automação liga uma ponte não
  oficial por conta e risco (ver `pontewhatsapp.js`)
- **Ponte de WhatsApp por USUÁRIO, e não por tenant** (a fazer). Hoje a
  imobiliária contrata uma ponte e o status sai de um número só. O desejado é um
  canal por corretor: a Omnimob cria o canal pela Partner API do Whapi, mostra o
  QR na tela, o corretor lê no celular dele, e o token fica no `Usuario` em vez
  do `Tenant`. Três coisas a decidir antes de codar: **custo** (o Whapi cobra por
  canal, então dez corretores são dez canais recorrentes), **sessão que morre**
  (o Whapi exige abrir o WhatsApp no aparelho a cada 14 dias, então precisa de
  detecção e reconexão que o corretor resolva sozinho) e, principalmente, **de
  quem passa a ser o risco** — hoje quem contrata a ponte é a imobiliária, e
  hospedar o canal faria a Omnimob operar a violação dos termos da Meta em nome
  dos clientes, que é exatamente o que o cabeçalho do `pontewhatsapp.js` diz ter
  evitado de propósito
- Envio automático de mensagem por WhatsApp (a publicação em Facebook/Instagram **já é real** — ver `socialRoutes.js`, que chama a Graph API; falta só o app Meta sair do modo de desenvolvimento)
- **O backup diário ligado**: `scripts/backup/` copia, cifra e restaura (testado no
  CI), mas quem roda todo dia é um repositório PRIVADO ainda a criar — este é
  público. Ver [`docs/BACKUP.md`](docs/BACKUP.md)
- Isolamento por schema/banco-por-tenant (seam pronto em `tenantRegistry.js`)
- **Lembrete da agenda** minutos antes (por e-mail sai o resumo da manhã), e o pedido de visita da vitrine
  virando compromisso sozinho (hoje alguém clica em "Agendar")
- Coordenadas (lat/lng) e busca por raio — hoje endereço é texto
- Exclusão lógica (`deletedAt`) e retenção/anonimização (LGPD)
- Módulos ERP: Vistorias com laudo, Proprietários e aluguel com repasse. O
  Financeiro é controle de contas: não emite boleto nem concilia banco
- **Os 6 preços NOVOS do Flow no Stripe** (a matriz completa é 3 planos ×
  2 pacotes × 2 períodos = 12; os 6 do Hub já existem). O código já lê
  `STRIPE_PRICE_{BASICO,PROFISSIONAL,PREMIUM}_FLOW[_ANUAL]`; enquanto elas não
  existirem no ambiente, o pacote Hub+Flow não é vendável e o alternador some da
  landing — sem erro nenhum, como o preço anual fez quando entrou
- **O que a landing NÃO promete porque ainda não entrega**: publicar no Facebook
  e no Instagram (falta o App Review da Meta), Mercado Livre (sem app
  configurado), DocuSign (nunca verificada), minuta por IA (só a trava de plano
  existe) e parcelamento do anual. Cada um volta à página quando funcionar para
  qualquer imobiliária; `test/landingSemFiccao.test.js` cobra
- **O assistente de IA da vitrine no Puck.** A tela saiu com o editor
  clássico; a API (`/api/ai/vitrine`) segue pronta para o porte
- **"Recuperar senha" de super-admin** não existe — hoje é o convite (só para
  quem nunca definiu senha) ou mexer no banco. A trilha da plataforma (aba
  Auditoria) registra usuários, cargos e as imobiliárias criadas, editadas ou
  excluídas pelo super-admin (`tenantId` nulo, fora da cascata; os testes
  limpam essas linhas em `limparRestos`)
- **A rotina das Novidades na nuvem** precisa ser criada (claude.ai/code, terça
  15h01) e `NOVIDADES_TOKEN` definida na API — ver `docs/novidades/README.md`.
  A publicação automática vale para todos os clientes (o VYA deixa desmarcar
  um a um; aqui não)
- Blog/conteúdo para SEO (o site institucional já existe: `/sobre`, `/contato`, `/termos`, `/privacidade`, `/vitrines`)

> Panorama completo visão × realidade + roadmap: [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md)

---

## Scripts operacionais (`apps/api`)

| Comando | O que faz |
|---|---|
| `npm test` | Suíte de integração (ver acima) |
| `npm run subdominios` | **Confere** `<slug>.omnimob.app` de cada imobiliária na Vercel e diz o que está faltando ou pendente de verificação. Ensaio por padrão; `-- --aplicar` cadastra os que faltam |
| `npm run faxina` | Trials vencidos: desativa e remove. Também suspende o plano que NÃO renova sozinho (Pix ou ativado à mão) depois de `DIAS_DE_TOLERANCIA` (5) dias do vencimento: vira `ATRASADO`, e os dados ficam 90 dias. Ensaio por padrão; `--aplicar` executa |
| `npm run avisos` | Avisa por e-mail quem vence em 7 dias e em 1 dia. Ensaio por padrão; `--aplicar` envia. Rodar demais não custa nada — a marca no banco impede o reenvio |
| `npm run leads-parados` | Avisa a imobiliária e os responsáveis dos leads esquecidos há mais de `leadParadoHoras`. Ensaio por padrão; `--aplicar` envia. Um aviso por silêncio — a marca é no lead |
| `npm run relatorio` | Relatório mensal por e-mail aos clientes Profissional/Premium. Ensaio por padrão; `--aplicar` envia. `--mes=7 --ano=2026` escolhe o período |
| `npm run stripe:limpar -- --slug=…` | Cancela assinaturas do slug no Stripe |
| `npm run stripe:precos -- --basico=99 --profissional=199 --premium=299 --flow=50` | Muda o preço dos planos: cria os 12 preços no Stripe (o ano custa nove meses) e imprime as variáveis. Ensaio por padrão; `--aplicar` cria. `INFISICAL_ENV=prod` para produção. Grave-as no ambiente `prod` do Infisical, que sincroniza sozinho com o Render (o cofre inteiro, e não só o que mudou: variável editada direto no Render volta ao valor do cofre). **O site só muda quando a API reinicia** |
| `npm run prisma:seed:dev` | Imobiliárias de exemplo + catálogos |
| `npm run versao` | A versão do HEAD (`-- --semana AAAA-MM-DD` dá a MAIOR.SEMANA de uma terça; `-- --gravar` é o do build) |
| `npm run vapid` | Gera o par de chaves do aviso no navegador e imprime. Uma vez por ambiente |
| `npm run novidades -- <pasta>` | Entrega `<pasta>/conteudo.json` como rascunho das Novidades (`--conferir` só valida). Precisa de `NOVIDADES_TOKEN`; `OMNIMOB_API_URL` troca o destino |
| `npm run vitrines-classicas` | Conta as vitrines no editor novo, no formato antigo (coordenadas) e nunca personalizadas, e lista as do formato antigo. `-- --slug=X --voltar` devolve uma ao formato antigo (tira a chave `puck` e o rascunho; as versões ficam). Ensaio por padrão; `--aplicar` grava |
| `npm run demonstracao` | A imobiliária `demonstracao` do "Ver por dentro": a `imobiliaria-centro` do seed com outro slug, logins `demo-*`, **fotos de imóvel de verdade** (Unsplash, escolhidas por tipo), Premium com os dois módulos, EM_DIA e sem vencimento (não cai na faxina). Idempotente; a senha do `demo-admin` é aleatória e sai UMA vez (`-- --senha-nova` gera outra). `INFISICAL_ENV=prod` para produção. O seed exporta as funções e aceita os dados por parâmetro justamente para este script não duplicá-lo |

> O subdomínio de cada imobiliária é cadastrado **individualmente** na Vercel no
> provisionamento — não existe wildcard `*.omnimob.app`. Se aquela chamada
> falhar, o tenant nasce e o painel anuncia um endereço que não abre; hoje isso
> vira `warning` na criação, e o `npm run subdominios` repara depois.
