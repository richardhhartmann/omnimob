-- A autorização para aparecer em `/vitrines`. Nasce desligada para todas: quem está na página hoje sai até autorizar.
-- AlterTable
ALTER TABLE "tb_tenants" ADD COLUMN "tnt_aparecer_nas_vitrines" BOOLEAN NOT NULL DEFAULT false;
