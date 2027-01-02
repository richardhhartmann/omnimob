import { Prisma } from "@prisma/client";
import * as T from "../src/services/emailTemplates.js";

/* Um exemplo de cada e-mail, com texto hostil nos campos que alguém digita.
   Serve ao teste e a quem quiser ver todos: `node test/exemplosDeEmail.js <pasta>`. */

export const HOSTIL = `<img src=x onerror="alert(1)"> & 'aspas'`;
const base = "https://omnimob.app";
const D = (d) => new Date(`${d}-03:00`);
const compromisso = { tipo: "VISITA", titulo: "Visita ao 142", inicio: D("2027-01-11T10:00"), fim: D("2027-01-11T11:00"), status: "MARCADO", observacao: "Levar a chave", cliente: { nome: "Ana Lima" }, property: { title: "Apartamento 142", address: "Rua das Acácias, 80" } };

export const exemplos = (x = "Imobiliária Centro") => ({
  InteresseComercial: T.emailInteresseComercial({ imobiliaria: x, email: "ana@exemplo.test", telefone: "(11) 98888-7777", plano: "PROFISSIONAL", temWhatsapp: true }),
  ConviteTrial: T.emailConviteTrial({ imobiliaria: x, link: `${base}/trial/confirmar?token=abc` }),
  TrialNoAr: T.emailTrialNoAr({ imobiliaria: x, login: "admin-centro", senha: "Kx7-mPq2", slug: "centro", validade: "14/01/2027", base, urlVitrine: "https://centro.omnimob.app", linkDeEntrada: `${base}/redefinir-senha?token=abc&convite=1` }),
  AvisoNovoTrial: T.emailAvisoNovoTrial({ imobiliaria: x, email: "ana@exemplo.test", telefone: "(11) 98888-7777", slug: "centro", validade: "14/01/2027", base, perfil: "opera", planoDesejado: "PREMIUM", migracao: "Outro sistema" }),
  AssinaturaConfirmada: T.emailAssinaturaConfirmada({ imobiliaria: x, plano: "Premium", valorRotulo: "R$ 299,00", proximaCobranca: "14/02/2027", inventario: { imoveis: 12, leads: 30, clientes: 8 }, recursos: ["Editor de vitrine", "Relatórios"], base, slug: "centro", modulos: ["HUB", "FLOW"] }),
  TrialExpirado: T.emailTrialExpirado({ imobiliaria: x, slug: "centro", diasAteRemover: 30, base }),
  PesquisaTrial: T.emailPesquisaTrial({ imobiliaria: x, slug: "centro", autor: x, sentimento: "DIFICIL", escolha: "ESTENDER", comentario: x, diasRestantes: 5, base, emailContato: "ana@exemplo.test" }),
  RecuperarSenha: T.emailRecuperarSenha({ nome: x, link: `${base}/redefinir-senha?token=abc`, imobiliaria: x }),
  ConviteUsuario: T.emailConviteUsuario({ nome: x, link: `${base}/redefinir-senha?token=abc&convite=1`, convidadoPor: x, imobiliaria: x, cargo: "Corretor" }),
  ConviteSuperAdmin: T.emailConviteSuperAdmin({ nome: x, link: `${base}/admin/definir-senha?token=abc`, convidadoPor: x, cargo: "Suporte" }),
  RespostaChamado: T.emailRespostaChamado({ nome: x, imobiliaria: x, numero: 12, titulo: x, autor: x, texto: x, link: `${base}/suporte/12` }),
  ChamadoInterno: T.emailChamadoInterno({ numero: 12, titulo: x, descricao: x, categoria: "Imóveis", abertoPor: x, imobiliaria: x, rota: "/imoveis", prints: ["https://res.cloudinary.com/x/a.png"], link: `${base}/admin?aba=chamados` }),
  RelatorioMensal: T.emailRelatorioMensal({ imobiliaria: x, base, relatorio: { periodo: { rotulo: "dezembro de 2026" }, visitas: 812, leads: 31, vendas: 2, imoveisAtivos: 24, conversao: 3.8, variacaoVisitas: 12, destaques: [{ title: x, local: "Moema", visitas: 120 }] } }),
  VencimentoPix: T.emailVencimentoProximo({ imobiliaria: x, dias: 7, vence: D("2027-01-18T12:00"), plano: "PREMIUM", base }),
  VencimentoCartao: T.emailVencimentoProximo({ imobiliaria: x, dias: 1, vence: D("2027-01-12T12:00"), plano: "BASICO", renovaSozinho: true, base }),
  LeadNovo: T.emailLeadNovo({ imobiliaria: x, nome: x, telefone: "(11) 98888-7777", email: "ana@exemplo.test", mensagem: x, imovel: x, responsavel: x, base }),
  LeadsParados: T.emailLeadsParados({ imobiliaria: x, horas: 48, leads: [{ nome: x, horas: 50, imovel: x, responsavel: x }, { nome: "Ana", horas: 72, imovel: "Casa", responsavel: null }], base }),
  RelatorioAgendado: T.emailRelatorioAgendado({ nome: x, imobiliaria: x, periodo: { de: "2027-01-04", ate: "2027-01-10" }, relatorio: { titulo: "Vendas", colunas: [{ titulo: "Imóvel" }, { titulo: "Valor", tipo: "moeda" }], linhas: [[x, 450000], ["Casa", 900000]], resumo: [["Vendas", "2"]] }, base }),
  Novidades: T.emailNovidades({ nome: x, titulo: "Novidades da semana", versao: "1.10", itens: [{ rotulo: "Novo", titulo: x, onde: "Imóveis" }], link: `${base}/novidades` }),
  TesteAcabando: T.emailTesteAcabando({ imobiliaria: x, dias: 3, vence: D("2027-01-14T12:00"), imoveis: 4, diasGuardados: 30, base }),
  PrimeiroImovel: T.emailPrimeiroImovel({ imobiliaria: x, base, urlVitrine: "https://centro.omnimob.app" }),
  PlanoVencido: T.emailPlanoVencido({ imobiliaria: x, vence: D("2027-01-14T12:00"), acessoAte: D("2027-01-19T12:00"), base }),
  UltimoAviso: T.emailUltimoAviso({ imobiliaria: x, dias: 7, removidoEm: D("2027-02-13T12:00"), base }),
  AgendaDoDia: T.emailAgendaDoDia({ nome: x, imobiliaria: x, base, compromissos: [{ ...compromisso, titulo: x }, { ...compromisso, tipo: "REUNIAO", titulo: "Reunião de equipe", cliente: null, property: null, inicio: D("2027-01-11T15:30"), fim: D("2027-01-11T16:30") }] }),
  CompromissoMarcado: T.emailCompromissoMarcado({ nome: x, quem: x, compromisso: { ...compromisso, titulo: x }, base }),
  ContasDaSemana: T.emailContasDaSemana({ imobiliaria: x, hoje: "2027-01-11", totais: { PAGAR: new Prisma.Decimal("1850.5"), RECEBER: new Prisma.Decimal(4200) }, base, contas: Array.from({ length: 17 }, (_, i) => ({ tipo: i % 2 ? "RECEBER" : "PAGAR", descricao: i ? `Conta ${i}` : x, valor: new Prisma.Decimal(100 + i), vencimento: new Date(`2027-01-${String(9 + (i % 8)).padStart(2, "0")}`) })) }),
  PagamentoRecebido: T.emailPagamentoRecebido({ imobiliaria: x, valor: new Prisma.Decimal(299), meio: "pix", plano: "PREMIUM", periodo: "mensal", cobreAte: D("2027-02-14T12:00"), base }),
  PagamentoRecusado: T.emailPagamentoRecusado({ imobiliaria: x, valor: 299, base }),
  Cancelamento: T.emailCancelamento({ imobiliaria: x, validoAte: D("2027-02-14T12:00"), base }),
  SenhaAlterada: T.emailSenhaAlterada({ nome: x, imobiliaria: x, quando: D("2027-01-11T14:20"), base }),
  LeadRepassado: T.emailLeadRepassado({ nome: x, quem: x, lead: { name: x, phone: "(11) 98888-7777", email: "ana@exemplo.test", message: x }, imovel: x, base }),
  Erro: T.emailErro({ origem: "navegador", mensagem: `Falha ao abrir a lista ${x}`, linhas: [{ rotulo: "Página", valor: "/imoveis" }], pilha: `TypeError: ${x}\n    at Lista (Lista.jsx:10:3)` }),
});

if (process.argv[2] && process.argv[1]?.endsWith("exemplosDeEmail.js")) {
  const { mkdirSync, writeFileSync } = await import("node:fs");
  mkdirSync(process.argv[2], { recursive: true });
  for (const [nome, e] of Object.entries(exemplos())) writeFileSync(`${process.argv[2]}/${nome}.html`, e.html);
}
