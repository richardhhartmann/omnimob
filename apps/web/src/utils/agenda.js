/* Datas da agenda, no fuso de quem olha a tela. */

/** Quem a abre: a mesma regra de `agendaRoutes.js`. */
export const podeVerAgenda = (cargo) => Boolean(cargo?.verRelatorios || cargo?.gerenciarClientes || cargo?.gerenciarImoveis);

const dois = (n) => String(n).padStart(2, "0");
export const chaveDoDia = (d) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
export const horaDe = (d) => `${dois(d.getHours())}:${dois(d.getMinutes())}`;
export const somarDias = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Os dias da grade: a semana (de segunda a domingo) ou o mês em semanas inteiras. */
export function diasDaVista(ref, vista) {
  const segunda = (d) => somarDias(d, -((d.getDay() + 6) % 7));
  if (vista === "semana") return Array.from({ length: 7 }, (_, i) => somarDias(segunda(ref), i));
  const inicio = segunda(new Date(ref.getFullYear(), ref.getMonth(), 1));
  const ultimo = new Date(ref.getFullYear(), ref.getMonth() + 1, 0);
  const dias = [];
  for (let d = inicio; d <= ultimo || dias.length % 7; d = somarDias(d, 1)) dias.push(d);
  return dias;
}

/** `{ "2026-12-21": [compromissos] }`, cada um no dia em que começa. */
export function porDia(compromissos) {
  const mapa = {};
  for (const c of compromissos) (mapa[chaveDoDia(new Date(c.inicio))] ||= []).push(c);
  return mapa;
}

/** Dia e horas do formulário → ISO. Fim antes do início é o dia seguinte
 *  (um plantão das 22h às 2h). */
export function intervalo(dia, de, ate) {
  const [inicio, fim] = [new Date(`${dia}T${de}`), new Date(`${dia}T${ate}`)];
  return { inicio: inicio.toISOString(), fim: (fim <= inicio ? new Date(fim.getFullYear(), fim.getMonth(), fim.getDate() + 1, fim.getHours(), fim.getMinutes()) : fim).toISOString() };
}
