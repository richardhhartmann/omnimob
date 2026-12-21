-- Paridade com o VYA: metas, relatórios agendados, telemetria, avisos no
-- navegador, videoaulas, financeiro, agenda e restrição de acesso por cargo.
-- Só tabelas novas e colunas nulas ou com padrão: nada existente é reescrito.
-- AlterTable
ALTER TABLE "tb_tenants" ADD COLUMN     "tnt_inatividade_min" INTEGER;

-- AlterTable
ALTER TABLE "tb_cargo" ADD COLUMN     "excluir_registros" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "exportar_dados" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "gerenciar_financeiro" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "horario_acesso" JSONB,
ADD COLUMN     "ips_permitidos" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "tb_usuario" ADD COLUMN     "usu_filtros_lembrados" JSONB;

-- CreateTable
CREATE TABLE "tb_meta_corretor" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "ano" INTEGER NOT NULL,
    "mes" INTEGER NOT NULL,
    "valor" DECIMAL(12,2) NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tb_meta_corretor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tb_relatorio_agendado" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "relatorio" TEXT NOT NULL,
    "frequencia" TEXT NOT NULL,
    "hora" INTEGER NOT NULL DEFAULT 8,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "proximoEm" TIMESTAMP(3) NOT NULL,
    "ultimoEm" TIMESTAMP(3),
    "ultimoErro" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tb_relatorio_agendado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tb_telemetria_rota" (
    "dia" DATE NOT NULL,
    "rota" TEXT NOT NULL,
    "chamadas" INTEGER NOT NULL DEFAULT 0,
    "erros" INTEGER NOT NULL DEFAULT 0,
    "lentas" INTEGER NOT NULL DEFAULT 0,
    "somaMs" BIGINT NOT NULL DEFAULT 0,
    "maximoMs" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "tb_telemetria_rota_pkey" PRIMARY KEY ("dia","rota")
);

-- CreateTable
CREATE TABLE "tb_inscricao_push" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tb_inscricao_push_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tb_videoaula" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL DEFAULT '',
    "youtubeId" TEXT NOT NULL,
    "modulo" TEXT NOT NULL DEFAULT 'HUB',
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "publicada" BOOLEAN NOT NULL DEFAULT false,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tb_videoaula_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tb_lancamento" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "categoria" TEXT NOT NULL DEFAULT '',
    "valor" DECIMAL(12,2) NOT NULL,
    "vencimento" DATE NOT NULL,
    "pagoEm" DATE,
    "clienteId" TEXT,
    "propertyId" TEXT,
    "observacao" TEXT NOT NULL DEFAULT '',
    "grupo" TEXT,
    "parcela" INTEGER,
    "parcelas" INTEGER,
    "criadoPorNome" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tb_lancamento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tb_compromisso" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL DEFAULT 'VISITA',
    "titulo" TEXT NOT NULL,
    "inicio" TIMESTAMP(3) NOT NULL,
    "fim" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'MARCADO',
    "usuarioId" TEXT NOT NULL,
    "clienteId" TEXT,
    "propertyId" TEXT,
    "leadId" TEXT,
    "observacao" TEXT NOT NULL DEFAULT '',
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tb_compromisso_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tb_meta_corretor_tenantId_ano_mes_idx" ON "tb_meta_corretor"("tenantId", "ano", "mes");

-- CreateIndex
CREATE UNIQUE INDEX "tb_meta_corretor_usuarioId_ano_mes_key" ON "tb_meta_corretor"("usuarioId", "ano", "mes");

-- CreateIndex
CREATE INDEX "tb_relatorio_agendado_ativo_proximoEm_idx" ON "tb_relatorio_agendado"("ativo", "proximoEm");

-- CreateIndex
CREATE UNIQUE INDEX "tb_relatorio_agendado_usuarioId_relatorio_key" ON "tb_relatorio_agendado"("usuarioId", "relatorio");

-- CreateIndex
CREATE UNIQUE INDEX "tb_inscricao_push_endpoint_key" ON "tb_inscricao_push"("endpoint");

-- CreateIndex
CREATE INDEX "tb_inscricao_push_usuarioId_idx" ON "tb_inscricao_push"("usuarioId");

-- CreateIndex
CREATE INDEX "tb_videoaula_publicada_ordem_idx" ON "tb_videoaula"("publicada", "ordem");

-- CreateIndex
CREATE INDEX "tb_lancamento_tenantId_vencimento_idx" ON "tb_lancamento"("tenantId", "vencimento");

-- CreateIndex
CREATE INDEX "tb_lancamento_tenantId_grupo_idx" ON "tb_lancamento"("tenantId", "grupo");

-- CreateIndex
CREATE INDEX "tb_compromisso_tenantId_inicio_idx" ON "tb_compromisso"("tenantId", "inicio");

-- CreateIndex
CREATE INDEX "tb_compromisso_usuarioId_inicio_idx" ON "tb_compromisso"("usuarioId", "inicio");

-- AddForeignKey
ALTER TABLE "tb_meta_corretor" ADD CONSTRAINT "tb_meta_corretor_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tb_tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_meta_corretor" ADD CONSTRAINT "tb_meta_corretor_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "tb_usuario"("usu_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_relatorio_agendado" ADD CONSTRAINT "tb_relatorio_agendado_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tb_tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_relatorio_agendado" ADD CONSTRAINT "tb_relatorio_agendado_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "tb_usuario"("usu_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_inscricao_push" ADD CONSTRAINT "tb_inscricao_push_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "tb_usuario"("usu_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_lancamento" ADD CONSTRAINT "tb_lancamento_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tb_tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_lancamento" ADD CONSTRAINT "tb_lancamento_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "tb_cliente"("clt_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_lancamento" ADD CONSTRAINT "tb_lancamento_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_compromisso" ADD CONSTRAINT "tb_compromisso_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tb_tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_compromisso" ADD CONSTRAINT "tb_compromisso_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "tb_usuario"("usu_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_compromisso" ADD CONSTRAINT "tb_compromisso_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "tb_cliente"("clt_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_compromisso" ADD CONSTRAINT "tb_compromisso_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_compromisso" ADD CONSTRAINT "tb_compromisso_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "PropertyLead"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- O Administrador já nasce com tudo; os que existem recebem o Financeiro aqui.
UPDATE "tb_cargo" SET "gerenciar_financeiro" = true WHERE "crg_descricao" = 'Administrador';
