import { prisma } from "../db.js";

/* As leituras que toda rota do painel faz antes de começar, disparadas JUNTAS.

   Em fila (pessoa, cargo, sessão encerrada, imobiliária) eram quatro idas ao
   banco, e a distância até ele é cobrada em cada uma. Quem decide continua sendo
   cada middleware: aqui só se adianta a leitura, e o primeiro que rodar
   (`requireAuth` ou `requireTenant`, a ordem varia por rota) dispara todas.

   Vale para UMA requisição: guardar entre requisições faria o usuário desativado
   continuar entrando. */
export function leiturasDaSessao(req, payload) {
  if (req.leiturasDaSessao) return req.leiturasDaSessao;
  const slug = req.header("x-tenant-slug");
  const leituras = {
    usuario: prisma.usuario.findUnique({
      where: { id: payload.userId },
      select: { id: true, nome: true, ativo: true, tenantId: true, cargoCodigo: true },
    }).then((u) => u),
    // Pela pessoa, e não pelo `cargoCodigo` do token: quem manda é o cargo de agora.
    cargo: prisma.cargo.findFirst({ where: { usuarios: { some: { id: payload.userId } } } }).then((c) => c),
    // Token antigo não tem `jti`; a string vazia não casa com linha nenhuma.
    revogada: prisma.sessaoRevogada.findUnique({
      where: { usuarioId_jti: { usuarioId: payload.userId, jti: payload.jti ?? "" } },
      select: { id: true },
    }).then((r) => r),
    tenant: slug ? prisma.tenant.findUnique({ where: { slug } }).then((t) => t) : Promise.resolve(null),
  };
  // Se a requisição for recusada antes de alguém esperar uma delas, o erro não pode derrubar o processo.
  for (const l of Object.values(leituras)) l.catch(() => {});
  req.leiturasDaSessao = leituras;
  return leituras;
}
