import { Router } from "express";
import { requireAuth } from "../middlewares/authMiddleware.js";
import { requireTenant } from "../middlewares/tenantMiddleware.js";
import { TETO, buscarNoPainel } from "../services/busca.js";

/* A busca do painel (Ctrl+K). Sem `requirePermissao`: cada assunto cobra a
   sua, dentro do serviço, e quem não alcança nenhum recebe a lista vazia. */
export const buscaRouter = Router();
buscaRouter.use(requireAuth, requireTenant);

buscaRouter.get("/", async (req, res) => {
  const texto = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (texto.length < 2) return res.json({ itens: [], teto: TETO });
  try {
    const quem = { tenant: req.tenant, cargo: req.authCargo, usuarioId: req.authUserId, suporte: req.authSuporte };
    return res.json({ itens: await buscarNoPainel(quem, texto), teto: TETO });
  } catch (erro) {
    console.error("[GET /busca]", erro);
    return res.status(500).json({ error: "Erro ao buscar." });
  }
});
