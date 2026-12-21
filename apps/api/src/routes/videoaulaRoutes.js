import { Router } from "express";
import { prisma } from "../db.js";
import { requireAuth } from "../middlewares/authMiddleware.js";
import { requireTenant } from "../middlewares/tenantMiddleware.js";

/* Os vídeos de ajuda que a imobiliária vê: os publicados, do módulo que ela tem. */
export const videoaulaRouter = Router();
videoaulaRouter.get("/", requireAuth, requireTenant, async (req, res) => {
  try {
    const videoaulas = await prisma.videoaula.findMany({
      where: { publicada: true, modulo: { in: req.tenant.modulos } }, orderBy: [{ ordem: "asc" }, { criadoEm: "asc" }],
      select: { id: true, titulo: true, descricao: true, youtubeId: true, modulo: true },
    });
    return res.json({ videoaulas });
  } catch (erro) {
    console.error("[videoaulas]", erro);
    return res.status(500).json({ error: "Erro ao carregar as videoaulas." });
  }
});

/** O id do vídeo, de qualquer forma do endereço do YouTube; `null` se não for um. */
export function idDoYoutube(endereco) {
  const m = String(endereco || "").trim().match(/^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})(?:[?&#/].*)?$/);
  return m ? m[1] : null;
}
