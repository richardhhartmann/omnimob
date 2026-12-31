-- A marca de cada e-mail automático já enviado. Tabela nova: nada existente é reescrito.
-- CreateTable
CREATE TABLE "tb_email_automatico" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "chave" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tb_email_automatico_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tb_email_automatico_tenantId_chave_key" ON "tb_email_automatico"("tenantId", "chave");

-- CreateIndex
CREATE INDEX "tb_email_automatico_criadoEm_idx" ON "tb_email_automatico"("criadoEm");

-- AddForeignKey
ALTER TABLE "tb_email_automatico" ADD CONSTRAINT "tb_email_automatico_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tb_tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
