import { Router } from "express";
import { prisma } from "../db.js";
import { requireAuth } from "../middlewares/authMiddleware.js";
import { chavePublica, enderecoValido } from "../services/avisoNoNavegador.js";

/* O navegador desta pessoa aceitando (ou deixando de) receber aviso. */
export const notificacaoRouter = Router();
notificacaoRouter.use(requireAuth);

notificacaoRouter.get("/chave", (_req, res) => res.json({ chave: chavePublica() }));

notificacaoRouter.post("/inscricao", async (req, res) => {
  const { endpoint } = req.body || {};
  if (!enderecoValido(endpoint)) return res.status(400).json({ error: "Este navegador não é compatível com os avisos." });
  try {
    // O mesmo computador com outra pessoa: o aviso passa a ser dela.
    await prisma.inscricaoPush.upsert({ where: { endpoint }, update: { usuarioId: req.authUserId }, create: { endpoint, usuarioId: req.authUserId } });
    return res.status(204).send();
  } catch (erro) {
    console.error("[notificacoes]", erro);
    return res.status(500).json({ error: "Erro ao ligar os avisos." });
  }
});

notificacaoRouter.delete("/inscricao", async (req, res) => {
  try {
    await prisma.inscricaoPush.deleteMany({ where: { endpoint: String(req.body?.endpoint || ""), usuarioId: req.authUserId } });
    return res.status(204).send();
  } catch (erro) {
    console.error("[notificacoes]", erro);
    return res.status(500).json({ error: "Erro ao desligar os avisos." });
  }
});
