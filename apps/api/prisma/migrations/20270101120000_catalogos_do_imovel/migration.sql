-- Tipos de contrato, campos de área e grupos de atributos viram catálogo da imobiliária.
CREATE TYPE "TipoCatalogo" AS ENUM ('CONTRATO', 'AREA', 'GRUPO');

CREATE TABLE "tb_item_catalogo" (
    "cat_id" SERIAL NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "cat_tipo" "TipoCatalogo" NOT NULL,
    "cat_chave" TEXT,
    "cat_nome" TEXT NOT NULL,
    "cat_descricao" TEXT NOT NULL DEFAULT '',
    "cat_cor" TEXT,
    "cat_base" "TipoContrato",
    "cat_ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "tb_item_catalogo_pkey" PRIMARY KEY ("cat_id")
);

CREATE UNIQUE INDEX "tb_item_catalogo_tenant_id_cat_tipo_cat_nome_key" ON "tb_item_catalogo"("tenant_id", "cat_tipo", "cat_nome");

ALTER TABLE "tb_item_catalogo" ADD CONSTRAINT "tb_item_catalogo_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tb_tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Property" ADD COLUMN "prp_contrato_id" INTEGER, ADD COLUMN "prp_areas_extras" JSONB;

ALTER TABLE "Property" ADD CONSTRAINT "Property_prp_contrato_id_fkey" FOREIGN KEY ("prp_contrato_id") REFERENCES "tb_item_catalogo"("cat_id") ON DELETE SET NULL ON UPDATE CASCADE;
