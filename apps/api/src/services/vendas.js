import { prisma } from "../db.js";

/** Funil, totais e comissões do período. Ver o comentário em `vendaRoutes`. */
export async function resumoDeVendas(tenantId, { de, ate } = {}) {
  const janela = {};
  if (de) janela.gte = new Date(`${de}T00:00:00`);
  if (ate) janela.lte = new Date(`${ate}T23:59:59`);
  const temJanela = Boolean(de || ate);

  const whereVenda = { tenantId: tenantId, ...(temJanela ? { data: janela } : {}) };
  const whereEvento = { tenantId: tenantId, ...(temJanela ? { createdAt: janela } : {}) };

  const [porTipo, porCorretor, eventos] = await Promise.all([
    prisma.venda.groupBy({
      by: ["tipo"],
      where: whereVenda,
      _count: { _all: true },
      _sum: { valor: true, comissao: true },
    }),
    prisma.venda.groupBy({
      by: ["usuarioId"],
      where: whereVenda,
      _count: { _all: true },
      _sum: { valor: true, comissao: true },
    }),
    prisma.propertyMetricEvent.groupBy({
      by: ["type"],
      where: whereEvento,
      _count: { _all: true },
    }),
  ]);

  // O nome do corretor numa segunda consulta, também filtrada por tenant.
  const nomes = porCorretor.length
    ? await prisma.usuario.findMany({
        where: { id: { in: porCorretor.map((c) => c.usuarioId) }, tenantId: tenantId },
        select: { id: true, nome: true },
      })
    : [];
  const porId = new Map(nomes.map((u) => [u.id, u.nome]));

  const totalDe = (chave) =>
    porTipo.reduce((acc, t) => acc + Number(t._sum?.[chave] ?? 0), 0);
  const contar = (lista, tipo) => lista.find((e) => e.type === tipo)?._count?._all ?? 0;

  const visitas = contar(eventos, "VIEW");
  const leads = contar(eventos, "LEAD");
  const fechamentos = porTipo.reduce((acc, t) => acc + t._count._all, 0);

  return {
    funil: {
      visitas,
      leads,
      vendas: fechamentos,
      // Cada taxa sobre a etapa ANTERIOR, e não sobre o topo: é assim que se
      // enxerga ONDE o funil aperta. Null sem base, para não inventar 0%.
      visitaParaLead: visitas > 0 ? Math.round((leads / visitas) * 1000) / 10 : null,
      leadParaVenda: leads > 0 ? Math.round((fechamentos / leads) * 1000) / 10 : null,
    },
    totais: {
      quantidade: fechamentos,
      valor: totalDe("valor"),
      comissao: totalDe("comissao"),
    },
    porTipo: porTipo.map((t) => ({
      tipo: t.tipo,
      quantidade: t._count._all,
      valor: Number(t._sum.valor ?? 0),
      comissao: Number(t._sum.comissao ?? 0),
    })),
    porCorretor: porCorretor
      .map((c) => ({
        usuarioId: c.usuarioId,
        nome: porId.get(c.usuarioId) || "—",
        quantidade: c._count._all,
        valor: Number(c._sum.valor ?? 0),
        comissao: Number(c._sum.comissao ?? 0),
      }))
      .sort((a, b) => b.comissao - a.comissao || b.valor - a.valor),
  };
}
