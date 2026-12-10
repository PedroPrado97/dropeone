import { locale, t as tr } from "./i18n";
/** Tarefas: prazo, repetição e prioridade. Sem React aqui (dá pra testar com node). */

export type Repeat = "daily" | "weekdays" | "weekly" | "monthly" | "yearly";
export type TaskLike = { today: boolean; done: boolean; due: string | null; priority?: number | null; repeat?: Repeat | null; created_at?: string };

export const REPEAT_LABEL: Record<Repeat, string> = {
  daily: "Todo dia", weekdays: "Dias úteis (seg a sex)", weekly: "Toda semana", monthly: "Todo mês", yearly: "Todo ano",
};
export const REPEAT_SHORT: Record<Repeat, string> = {
  daily: "todo dia", weekdays: "dias úteis", weekly: "toda semana", monthly: "todo mês", yearly: "todo ano",
};
/** 3 alta, 2 média, 1 baixa, 0 sem prioridade. */
export const PRIORITY = [
  [0, "Sem prioridade"], [3, "Alta"], [2, "Média"], [1, "Baixa"],
] as const;
export const PRIORITY_COLOR: Record<number, string> = { 3: "#e5484d", 2: "#f5a524", 1: "#3e9bff" };

const pad = (n: number) => String(n).padStart(2, "0");
const ymdOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const todayYmd = (now = new Date()) => ymdOf(now);

/** Próxima data de uma tarefa que se repete, a partir do prazo atual (ou de hoje se não tiver). Nunca cai no passado. */
export function nextDue(due: string | null, repeat: Repeat, now = new Date()): string {
  const today = parse(ymdOf(now));
  const base = due ? parse(due) : today;
  const day = base.getDate();
  const step = (d: Date): Date => {
    const x = new Date(d);
    switch (repeat) {
      case "daily": x.setDate(x.getDate() + 1); return x;
      case "weekdays": do { x.setDate(x.getDate() + 1); } while (x.getDay() === 0 || x.getDay() === 6); return x;
      case "weekly": x.setDate(x.getDate() + 7); return x;
      case "monthly": { // dia 31 vira o último dia dos meses curtos
        const y = x.getFullYear(), m = x.getMonth() + 1;
        const last = new Date(y, m + 1, 0).getDate();
        return new Date(y, m, Math.min(day, last));
      }
      case "yearly": { const y = x.getFullYear() + 1; const last = new Date(y, base.getMonth() + 1, 0).getDate(); return new Date(y, base.getMonth(), Math.min(day, last)); }
    }
  };
  let n = step(base);
  while (n <= today) n = step(n);
  return ymdOf(n);
}

/** Entra na lista de Hoje: marcada como Hoje, ou com prazo hoje ou já vencido. */
export const isToday = (t: TaskLike, now = new Date()) => !t.done && (t.today || (!!t.due && t.due <= todayYmd(now)));
export const isLate = (t: TaskLike, now = new Date()) => !t.done && !!t.due && t.due < todayYmd(now);

/** Ordem: atrasadas, de hoje, por prioridade, por prazo, mais novas. */
export function sortTasks<T extends TaskLike>(list: T[], now = new Date()): T[] {
  const rank = (t: T) => (isLate(t, now) ? 0 : isToday(t, now) ? 1 : 2);
  return [...list].sort((a, b) =>
    rank(a) - rank(b)
    || (b.priority ?? 0) - (a.priority ?? 0)
    || (a.due ?? "9999").localeCompare(b.due ?? "9999")
    || (b.created_at ?? "").localeCompare(a.created_at ?? ""));
}

/** "Hoje", "Amanhã", "Atrasada há 3 dias", "sex., 12/12". */
export function dueLabel(due: string, now = new Date()): string {
  const t = parse(ymdOf(now)), d = parse(due);
  const diff = Math.round((+d - +t) / 86400000);
  if (diff === 0) return tr("Hoje");
  if (diff === 1) return tr("Amanhã");
  if (diff === -1) return tr("Atrasada desde ontem");
  if (diff < 0) return tr("Atrasada há {n} dias", { n: -diff });
  const wd = d.toLocaleDateString(locale(), { weekday: "short" });
  return `${wd} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}${d.getFullYear() !== t.getFullYear() ? `/${d.getFullYear()}` : ""}`;
}
