/**
 * Financial planning math: fixed income and bills, debts, the cash timeline until the next
 * payment, goal plans and a simple financial-health read. Pure functions, testable with Node.
 */
import { FIXED_CATS, accountBalance, daysInYm, inMonth, shiftYm, ymOf, ymdOf, type Account, type Goal, type Tx } from "./finance";

export type Recurring = { id: string; kind: "income" | "bill"; name: string; amount: number; day: number; category: string; account_id: string | null; active: boolean; paid_ym: string | null; start_ym?: string | null; created_at: string };
export type DebtKind = "financiamento" | "emprestimo" | "cartao" | "parcelamento" | "outro";
export type Debt = { id: string; name: string; kind: DebtKind; balance: number; installment: number; installments_left: number | null; rate: number; day: number; account_id: string | null; paid_ym: string | null; start_ym?: string | null; created_at: string };
export type PlanGoal = Goal & { monthly: number | null };

export const DEBT_KIND: Record<DebtKind, string> = { financiamento: "Financiamento", emprestimo: "Empréstimo", cartao: "Cartão de crédito", parcelamento: "Parcelamento", outro: "Outra dívida" };

const r2 = (n: number) => Math.round(n * 100) / 100;
const dateIn = (ym: string, day: number) => `${ym}-${String(Math.min(day, daysInYm(ym))).padStart(2, "0")}`;
export const monthsBetween = (fromYm: string, toYm: string) => { const [a, b] = fromYm.split("-").map(Number), [c, d] = toYm.split("-").map(Number); return (c - a) * 12 + (d - b); };
export const addMonthsLabel = (n: number, now = new Date()) => {
  const d = new Date(now.getFullYear(), now.getMonth() + n, 1);
  return d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
};
/** Has it started by month `ym`? (start_ym empty = always.) */
export const startedBy = (x: { start_ym?: string | null }, ym: string) => !x.start_ym || x.start_ym <= ym;
/** First month that counts: this month, or the start month when it begins later. */
export const firstYm = (x: { start_ym?: string | null }, now = new Date()) => (x.start_ym && x.start_ym > ymOf(now) ? x.start_ym : ymOf(now));
/**
 * Smart default for "starts in": if the day already passed this month, the first one is next month
 * (typing "dia 8" on Dec 9 means Jan 8). Today counts as this month.
 */
export function defaultStartYm(day: number, now = new Date()) {
  const cur = ymOf(now);
  return Math.min(day, daysInYm(cur)) < now.getDate() ? shiftYm(cur, 1) : cur;
}
const debtActive = (d: Debt) => d.balance > 0 || (d.installments_left ?? 0) > 0;
/** What is still owed: the balance if known, else installment × installments left. */
export const debtRemaining = (d: Debt) => r2(d.balance > 0 ? d.balance : d.installment * (d.installments_left ?? 0));

/* ---------------- monthly picture ---------------- */
export function monthlyPicture(rec: Recurring[], debts: Debt[], txs: Tx[], budgetsTotal: number, now = new Date()) {
  const cur0 = ymOf(now);
  rec = rec.filter((r) => startedBy(r, cur0)); debts = debts.filter((d) => startedBy(d, cur0));
  const income = r2(rec.filter((r) => r.active && r.kind === "income").reduce((s, r) => s + r.amount, 0));
  const bills = r2(rec.filter((r) => r.active && r.kind === "bill").reduce((s, r) => s + r.amount, 0));
  const debt = r2(debts.filter(debtActive).reduce((s, d) => s + d.installment, 0));
  // Day-to-day spending: average of the last full months with data, ignoring bills/installments paid from the plan.
  const cur = ymOf(now);
  const months = [1, 2, 3].map((i) => shiftYm(cur, -i)).filter((m) => inMonth(txs, m).some((t) => t.kind === "expense"));
  const variableOf = (m: string) => inMonth(txs, m).filter((t) => t.kind === "expense" && !t.source && !FIXED_CATS.includes(t.category)).reduce((s, t) => s + t.amount, 0);
  let variable = months.length ? r2(months.reduce((s, m) => s + variableOf(m), 0) / months.length) : 0;
  let variableFrom: "history" | "budgets" | "month" | "none" = months.length ? "history" : "none";
  if (!months.length && budgetsTotal > 0) { variable = r2(budgetsTotal); variableFrom = "budgets"; }
  if (variableFrom === "none") {
    const so = variableOf(cur), day = now.getDate();
    if (so > 0 && day >= 7) { variable = r2((so / day) * daysInYm(cur)); variableFrom = "month"; }
  }
  const committed = r2(bills + debt);
  const free = r2(income - committed - variable);
  return {
    income, bills, debt, variable, variableFrom, committed, free,
    commitRatio: income ? committed / income : null,
    debtRatio: income ? debt / income : null,
  };
}
export type Picture = ReturnType<typeof monthlyPicture>;

/* ---------------- cash timeline ---------------- */
export type Event = { key: string; date: string; kind: "income" | "bill" | "debt"; name: string; amount: number; refId: string; ym: string; paid: boolean; overdue: boolean };

/** Every fixed income, bill and installment from the start of this month until `days` ahead. */
export function upcoming(rec: Recurring[], debts: Debt[], days = 45, now = new Date()): Event[] {
  const today = ymdOf(now), end = ymdOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days));
  const months = [0, 1, 2].map((i) => shiftYm(ymOf(now), i));
  const out: Event[] = [];
  for (const ym of months) {
    for (const r of rec.filter((x) => x.active && startedBy(x, ym))) {
      const date = dateIn(ym, r.day); if (date > end) continue;
      const paid = !!r.paid_ym && r.paid_ym >= ym;
      if (date < today && (paid || ym !== ymOf(now))) continue;
      out.push({ key: `${r.id}:${ym}`, date, kind: r.kind, name: r.name, amount: r.amount, refId: r.id, ym, paid, overdue: !paid && date < today });
    }
    for (const d of debts.filter((x) => debtActive(x) && startedBy(x, ym))) {
      const base = firstYm(d, now);
      const k = monthsBetween(base, ym);
      const paidThis = !!d.paid_ym && d.paid_ym >= ym;
      const paidCur = !!d.paid_ym && d.paid_ym >= base;
      // Don't list installments past the last one.
      if (d.installments_left != null && !(k === 0 && paidCur) && (paidCur ? k : k + 1) > d.installments_left) continue;
      const date = dateIn(ym, d.day); if (date > end) continue;
      if (date < today && (paidThis || ym !== ymOf(now))) continue;
      out.push({ key: `${d.id}:${ym}`, date, kind: "debt", name: d.name, amount: d.installment, refId: d.id, ym, paid: paidThis, overdue: !paidThis && date < today });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === "income" ? -1 : 1));
}

/** Money until the next fixed income: balance today, what is already committed before it, and the safe daily spend. */
export function untilPayday(accounts: Account[], txs: Tx[], rec: Recurring[], debts: Debt[], pic: Picture, now = new Date(), reserved = 0) {
  const today0 = ymdOf(now);
  const live = accounts.filter((a) => !a.archived), liveIds = new Set(live.map((a) => a.id));
  // Balance = only what already happened (until today), minus money moved into caixinhas.
  const balance = r2(live.reduce((s, a) => s + accountBalance(a, txs, today0), 0) - reserved);
  const ev = upcoming(rec, debts, 62, now);
  const next = ev.find((e) => e.kind === "income" && !e.paid && e.date > today0);
  // Entries typed with a future date (before the next payday) are scheduled money: they count as committed / arriving.
  const sched = txs.filter((t) => t.date > today0 && (!next || t.date < next.date) && liveIds.has(t.account_id ?? ""))
    .map((t) => ({ key: `tx:${t.id}`, date: t.date, kind: t.kind === "income" ? "income" : "bill", name: t.description, amount: Number(t.amount), refId: t.id, ym: t.date.slice(0, 7), paid: false, overdue: false }) as Event);
  const due = [...ev.filter((e) => e.kind !== "income" && !e.paid && (!next || e.date < next.date)), ...sched.filter((e) => e.kind !== "income")].sort((a, b) => a.date.localeCompare(b.date));
  // Income expected today (or late) that wasn't marked as received yet still counts as money coming in.
  const incoming = [...ev.filter((e) => e.kind === "income" && !e.paid && e.date <= today0), ...sched.filter((e) => e.kind === "income")];
  const committed = r2(due.reduce((s, e) => s + e.amount, 0));
  const arriving = r2(incoming.reduce((s, e) => s + e.amount, 0));
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = next ? Math.max(1, Math.round((new Date(next.date + "T00:00").getTime() - today.getTime()) / 86400000)) : 30;
  const available = r2(balance + arriving - committed);
  const perDay = r2(Math.max(0, available) / days);
  const expectedVariable = r2((pic.variable / 30) * days);
  return { balance, arriving, incoming, next: next ?? null, due, committed, days, available, perDay, expectedVariable, afterExpected: r2(available - expectedVariable) };
}

/** Running balance along the timeline (only unpaid items move the balance). */
export function withRunningBalance(ev: Event[], start: number) {
  let bal = start;
  return ev.map((e) => {
    if (!e.paid) bal = r2(bal + (e.kind === "income" ? e.amount : -e.amount));
    return { ...e, balance: bal };
  });
}

/* ---------------- debts ---------------- */
/** Months to pay a debt with fixed installment P, balance B and monthly rate r (%). Null when the installment doesn't cover the interest. */
export function monthsToPay(B: number, P: number, ratePct: number): number | null {
  if (B <= 0) return 0;
  const r = ratePct / 100;
  if (!r) return Math.ceil(B / P - 1e-9);
  if (P <= B * r) return null;
  return Math.ceil(-Math.log(1 - (r * B) / P) / Math.log(1 + r) - 1e-9);
}
export function debtInfo(d: Debt) {
  const remaining = debtRemaining(d);
  const months = d.installments_left ?? monthsToPay(remaining, d.installment, d.rate);
  const totalToPay = months != null ? r2(d.installments_left != null ? d.installment * d.installments_left : months * d.installment) : null;
  return { remaining, months, totalToPay, interest: totalToPay != null ? r2(Math.max(0, totalToPay - remaining)) : null };
}

/**
 * Simulates paying every debt with its installment plus `extra` per month, applied to the
 * highest-interest debt first (then the smallest balance). Freed installments roll into the extra.
 */
export function payoffPlan(debts: Debt[], extra = 0, roll = true, now = new Date()) {
  type S = { id: string; name: string; bal: number; pay: number; rate: number; left: number | null; wait: number };
  // wait = months before the first installment (a debt that only starts next month doesn't get paid now).
  const st: S[] = debts.filter(debtActive).map((d) => ({ id: d.id, name: d.name, bal: debtRemaining(d), pay: d.installment, rate: d.rate / 100, left: d.installments_left, wait: monthsBetween(ymOf(now), firstYm(d, now)) }));
  const order: { name: string; month: number }[] = [];
  let month = 0, interest = 0;
  while (st.some((s) => s.bal > 0.005) && month < 600) {
    month++;
    let pool = extra;
    for (const s of st) {
      if (month <= s.wait) continue;
      if (s.bal <= 0.005) { if (roll) pool += s.pay; continue; }
      const i = s.bal * s.rate; interest += i; s.bal += i;
      const p = Math.min(s.pay, s.bal); s.bal -= p; if (roll) pool += s.pay - p;
      if (s.left != null) { s.left--; if (s.left <= 0 && s.rate === 0) { s.bal = 0; } }
    }
    const targets = st.filter((s) => s.bal > 0.005 && month > s.wait).sort((a, b) => b.rate - a.rate || a.bal - b.bal);
    for (const s of targets) { if (pool <= 0) break; const p = Math.min(pool, s.bal); s.bal -= p; pool -= p; }
    for (const s of st) if (s.bal <= 0.005 && !order.some((o) => o.name === s.name)) { s.bal = 0; order.push({ name: s.name, month }); }
  }
  return { months: month >= 600 ? null : month, interest: r2(interest), order };
}

/* ---------------- goals ---------------- */
export function goalAdvice(g: PlanGoal, free: number, otherPlanned: number, now = new Date()) {
  const left = r2(Math.max(0, g.target - g.saved));
  const pct = Math.min(1, g.saved / g.target);
  const room = r2(Math.max(0, free - otherPlanned));
  let needed: number | null = null, monthsLeft: number | null = null;
  if (g.due) { monthsLeft = Math.max(1, monthsBetween(ymOf(now), g.due.slice(0, 7)) + 1); needed = r2(left / monthsLeft); }
  const plan = g.monthly && g.monthly > 0 ? g.monthly : null;
  // Suggestion: what the deadline needs, or half of the free money when there is no deadline.
  const suggested = needed ?? (room > 0 ? r2(Math.min(left, Math.max(50, Math.round(room / 2 / 10) * 10))) : null);
  const use = plan ?? suggested;
  const eta = !left ? 0 : use && use > 0 ? Math.ceil(left / use) : null;
  const fits = needed == null ? null : needed <= room + (plan ?? 0) + 0.01;
  return { left, pct, missingPct: 1 - pct, needed, monthsLeft, plan, suggested, eta, fits, room, shareOfFree: use && free > 0 ? use / free : null };
}

/** "Quanto guardar por mês para juntar X em N meses?" with the free money as the reality check. */
export function savingsCalc(target: number, months: number | null, free: number, saved = 0) {
  const left = Math.max(0, target - saved);
  if (months) {
    const per = r2(left / months);
    return { per, months, fits: per <= free, share: free > 0 ? per / free : null };
  }
  const per = free > 0 ? r2(Math.max(50, Math.round(free / 2 / 10) * 10)) : 0;
  return { per, months: per ? Math.ceil(left / per) : null, fits: per > 0, share: free > 0 ? per / free : null };
}

/* ---------------- health ---------------- */
export function health(pic: Picture, debts: Debt[], emergency: number) {
  const tips: string[] = [];
  let score = 100;
  if (!pic.income) return { score: null as number | null, label: "Cadastre sua renda", tips: ["Cadastre seu salário e outras rendas fixas em Planejamento para eu calcular tudo."] };
  if (pic.free < 0) { score -= 40; tips.push(`Suas despesas fixas, parcelas e gastos do dia a dia passam da renda em R$ ${(-pic.free).toFixed(2).replace(".", ",")} por mês. Corte gastos variáveis ou renegocie parcelas.`); }
  else if (pic.free < pic.income * 0.1) { score -= 15; tips.push("Sobra menos de 10% da renda. Tente chegar a 20% para guardar e investir."); }
  if (pic.debtRatio != null && pic.debtRatio > 0.3) { score -= 25; tips.push(`As parcelas comem ${Math.round(pic.debtRatio * 100)}% da renda. O ideal é ficar abaixo de 30%.`); }
  if (pic.commitRatio != null && pic.commitRatio > 0.6) { score -= 10; tips.push(`Contas fixas e parcelas somam ${Math.round(pic.commitRatio * 100)}% da renda. Acima de 60% sobra pouca margem para imprevistos.`); }
  if (debts.some((d) => d.kind === "cartao" && d.rate >= 5)) { score -= 10; tips.push("Juros de cartão estão altos. Priorize quitar essa dívida primeiro."); }
  const monthsCovered = pic.committed + pic.variable > 0 ? emergency / (pic.committed + pic.variable) : 0;
  if (monthsCovered < 3) { score -= 10; tips.push(`Sua reserva cobre ${monthsCovered.toFixed(1).replace(".", ",")} ${monthsCovered >= 1 && monthsCovered < 2 ? "mês" : "meses"} de custo. A meta é 6 meses.`); }
  if (!tips.length) tips.push("Tudo em ordem: renda cobre os compromissos com folga. Continue guardando para suas metas.");
  score = Math.max(0, Math.min(100, score));
  return { score, label: score >= 80 ? "Saudável" : score >= 55 ? "Atenção" : "Apertado", tips };
}

/* ---------------- caixinhas ---------------- */
type BoxMoveLite = { box_id: string; amount: number; from_balance: boolean };
/** How much is inside one caixinha. */
export const boxSaved = (boxId: string, moves: BoxMoveLite[]) => r2(moves.filter((m) => m.box_id === boxId).reduce((s, m) => s + m.amount, 0));
/** Money that left the accounts' balance to sit in caixinhas (what was already separated before doesn't count). */
export const boxedFromBalance = (moves: BoxMoveLite[]) => r2(moves.filter((m) => m.from_balance).reduce((s, m) => s + m.amount, 0));
