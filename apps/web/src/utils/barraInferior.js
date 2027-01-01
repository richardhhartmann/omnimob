/* Quatro telas, as que se abre de pé no celular; o resto está no Menu. Quem
   escolheu uma seção na barra lateral vê aqui as telas dessa seção. */
const NA_FRENTE = ["dashboard", "imoveis-lista", "rel-leads", "agenda", "flow-inicio", "flow-funil", "flow-negocios", "flow-captacao"];

/* O nome que cabe no espaço de um polegar; quem não está aqui usa o da barra lateral. */
const CURTO = {
  dashboard: "Início", "imoveis-novo": "Cadastro", "imoveis-lista": "Imóveis", "rel-leads": "Leads", auditoria: "Atividade", config: "Ajustes",
  "flow-inicio": "Início", "flow-captacao": "Captação", "flow-funil": "Funil", "flow-negocios": "Negócios", "flow-modelos": "Minutas", "flow-validacao": "Validação",
};

/* No celular o dia começa pelos leads, e não pelo índice de relatórios: o atalho vai direto a eles. */
const comOsLeads = (item) => {
  const leads = item.key === "leads" && item.subitens?.find((s) => s.key === "rel-leads");
  return leads ? { ...leads, badge: item.badge } : item;
};

export function itensDaBarraInferior(grupos) {
  const peso = ({ key }) => (NA_FRENTE.includes(key) ? NA_FRENTE.indexOf(key) : NA_FRENTE.length);
  return grupos.flatMap((g) => g.itens).filter((i) => i.onClick && !i.bloqueado).map(comOsLeads)
    .sort((a, b) => peso(a) - peso(b)).slice(0, 4)
    .map((i) => ({ ...i, label: CURTO[i.key] ?? i.label }));
}
