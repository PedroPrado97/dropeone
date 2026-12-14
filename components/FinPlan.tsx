"use client";
import { useState } from "react";
import type { FinStore } from "@/lib/useFinance";
import { brl, catsFor, dateLabel, norm, parseMoney, shiftYm, ymOf, ymdOf, type Account } from "@/lib/finance";
import {
  DEBT_KIND, addMonthsLabel, boxedFromBalance, debtInfo, defaultStartYm, firstYm, monthsBetween, goalAdvice, health, monthlyPicture, payoffPlan, savingsCalc, untilPayday, upcoming, withRunningBalance,
  type Debt, type DebtKind, type Event, type Recurring,
} from "@/lib/plan";
import Icon from "./Icon";
import { MonthWheel } from "./Roda";
import Dinheiro from "./Dinheiro";
import Duo from "./Duo";

type Say = (m: string) => void;
const pctS = (x: number) => `${Math.round(x * 100)}%`;
/** Month of the last payment/deposit when there are n of them starting this month. */
const endLabel = (n: number) => addMonthsLabel(Math.max(0, n - 1));

/** Everything the planning screens and the assistant need, computed once. */
export function computePlan(fin: FinStore, now = new Date()) {
  const { recurring, debts, txs, accounts, budgets, goals } = fin.data;
  const pic = monthlyPicture(recurring, debts, txs, budgets.reduce((s, b) => s + b.monthly_limit, 0), now);
  const pay = untilPayday(accounts, txs, recurring, debts, pic, now, boxedFromBalance(fin.data.boxMoves));
  const planned = goals.reduce((s, g) => s + (g.monthly ?? 0), 0);
  const emergency = goals.filter((g) => /reserva|emergenc/.test(norm(g.name))).reduce((s, g) => s + g.saved, 0);
  return { pic, pay, planned, health: health(pic, debts, emergency) };
}

const defaultAcc = (a: Account[]) => a.find((x) => !x.archived && x.kind === "corrente")?.id ?? a.find((x) => !x.archived)?.id ?? null;

/** Marks a fixed income, bill or installment as received/paid and records the transaction. */
export async function payEvent(fin: FinStore, ev: Event, say: Say, amount?: number) {
  const e = amount && amount > 0 ? { ...ev, amount } : ev;
  const today = ymdOf(new Date());
  if (e.kind === "debt") {
    const d = fin.data.debts.find((x) => x.id === e.refId); if (!d) return;
    const tx = await fin.create("fin_transactions", { kind: "expense", amount: e.amount, description: `Parcela ${d.name}`, category: "Dívidas e parcelas", date: today, account_id: d.account_id ?? defaultAcc(fin.data.accounts), source: `debt:${d.id}` });
    if (!tx) return;
    const r = d.rate / 100;
    const balance = d.balance > 0 ? Math.max(0, Math.round((d.balance * (1 + r) - e.amount) * 100) / 100) : 0;
    await fin.update("fin_debts", d.id, { paid_ym: e.ym, balance, installments_left: d.installments_left != null ? Math.max(0, d.installments_left - 1) : null });
    say(`Parcela de ${d.name} paga.`);
  } else {
    const r = fin.data.recurring.find((x) => x.id === e.refId); if (!r) return;
    const tx = await fin.create("fin_transactions", { kind: r.kind === "income" ? "income" : "expense", amount: e.amount, description: r.name, category: r.category, date: today, account_id: r.account_id ?? defaultAcc(fin.data.accounts), source: `rec:${r.id}` });
    if (!tx) return;
    await fin.update("fin_recurring", r.id, { paid_ym: e.ym });
    say(r.kind === "income" ? `${r.name} recebido.` : `${r.name} paga.`);
  }
}

/** Undoes the latest "Paguei/Recebi": deletes the transaction it created and reopens that month. */
export async function undoEvent(fin: FinStore, e0: Event, say: Say) {
  let e = e0;
  const src = `${e.kind === "debt" ? "debt" : "rec"}:${e.refId}`;
  const tx = fin.data.txs.filter((t) => t.source === src).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  if (tx) await fin.remove("fin_transactions", tx.id);
  if (tx) e = { ...e, amount: tx.amount };
  const prev = shiftYm(e.ym, -1);
  if (e.kind === "debt") {
    const d = fin.data.debts.find((x) => x.id === e.refId);
    if (d) await fin.update("fin_debts", d.id, { paid_ym: prev, balance: d.balance > 0 || d.installments_left == null ? Math.round((d.balance + e.amount) * 100) / 100 : d.balance, installments_left: d.installments_left != null ? d.installments_left + 1 : null });
  } else await fin.update("fin_recurring", e.refId, { paid_ym: prev });
  say("Desfeito.");
}

/* ---------------- Until next payment ---------------- */
export function AtePagamento({ fin, go }: { fin: FinStore; go: () => void }) {
  const { pic, pay } = computePlan(fin);
  if (!pic.income) return (
    <div className="box payday empty-p">
      <h3>Até o próximo pagamento</h3>
      <p>Cadastre seu salário e suas contas fixas para eu mostrar quanto você já tem comprometido antes de receber.</p>
      <button className="btn" onClick={go}>Cadastrar renda e contas</button>
    </div>
  );
  const n = pay.next;
  return (
    <div className="box payday">
      <div className="bh"><h3>Até o próximo pagamento</h3>{n && <span className="tag ok">{n.name} {n.date === ymdOf(new Date()) ? "cai hoje" : `em ${pay.days} ${pay.days === 1 ? "dia" : "dias"}`}</span>}</div>
      <div className="pd-row">
        <div><small>{fin.data.boxMoves.some((m) => m.from_balance) ? "Saldo hoje (fora caixinhas)" : "Saldo hoje"}</small><strong>{brl(pay.balance)}</strong></div>
        {pay.arriving > 0 && <><span className="op">+</span><div><small>A receber ({pay.incoming.map((e) => e.name).join(", ")})</small><strong className="pos">{brl(pay.arriving)}</strong></div></>}
        <span className="op">−</span>
        <div><small>Já comprometido</small><strong className="neg">{brl(pay.committed)}</strong></div>
        <span className="op">=</span>
        <div><small>Livre de verdade</small><strong className={pay.available >= 0 ? "pos" : "neg"}>{brl(pay.available)}</strong></div>
      </div>
      <p className="pd-tip">{pay.available < 0
        ? `Faltam ${brl(-pay.available)} para cobrir as contas antes de ${n ? `o ${n.name.toLowerCase()} cair` : "o próximo pagamento"}. Evite gastos extras.`
        : `Dá para gastar até ${brl(pay.perDay)} por dia${n ? ` até ${dateLabel(n.date).toLowerCase()}` : ""}. Seu ritmo normal é ${brl(pic.variable / 30)} por dia.`}</p>
      {pay.due.length > 0 && <ul className="pd-due">{pay.due.map((e) => <li key={e.key} className={e.overdue ? "late" : ""}><span>{e.overdue ? "Atrasada · " : ""}{e.name}</span><span>{dateLabel(e.date)} · {brl(e.amount)}</span></li>)}</ul>}
    </div>
  );
}

/* ---------------- Cash timeline ---------------- */
export function Agenda({ fin, say }: { fin: FinStore; say: Say }) {
  const { pay } = computePlan(fin);
  const ev = withRunningBalance(upcoming(fin.data.recurring, fin.data.debts, 45), pay.balance);
  // Only the next unpaid occurrence of each item can be marked; later months are just a forecast.
  // Only the latest paid occurrence can be undone.
  const [edit, setEdit] = useState<{ key: string; v: string } | null>(null);
  const firstOpen = new Set<string>(), lastPaid = new Map<string, string>();
  for (const e of ev) { if (!e.paid && ![...firstOpen].some((k) => k.startsWith(e.refId + ":"))) firstOpen.add(e.key); if (e.paid) lastPaid.set(e.refId, e.key); }
  return (
    <div className="box">
      <div className="bh"><h3>Agenda financeira</h3><span className="tag">próximos 45 dias</span></div>
      <p>Tudo que vai entrar e sair, com o saldo previsto depois de cada item. Toque em Paguei/Recebi quando acontecer: dá para ajustar o valor só daquele mês. Para mudar o valor de vez (reajuste), use "valor" em Renda e contas fixas.</p>
      {ev.length === 0 && <p className="empty">Nada agendado. Cadastre renda, contas fixas e dívidas em Planejamento.</p>}
      <div className="agenda">
        {ev.map((e) => (
          <div key={e.key} className={`ag ${e.kind} ${e.paid ? "paid" : ""} ${e.overdue ? "late" : ""}`}>
            <span className="d">{dateLabel(e.date)}</span>
            <span className="n">{e.name}<small>{e.kind === "income" ? "Entrada" : e.kind === "debt" ? "Parcela" : "Conta fixa"}{e.overdue ? " · atrasada" : ""}</small></span>
            <strong className={e.kind === "income" ? "pos" : "neg"}>{e.kind === "income" ? "+" : "−"} {brl(e.amount)}</strong>
            <span className={`b ${e.balance < 0 ? "neg" : ""}`}>{e.paid ? "—" : brl(e.balance)}</span>
            {e.paid
              ? (lastPaid.get(e.refId) === e.key
                ? <button className="chip on" title="Desfazer" onClick={() => undoEvent(fin, e, say)}>{e.kind === "income" ? "Recebido" : "Pago"} · desfazer</button>
                : <span className="tag ok">{e.kind === "income" ? "Recebido" : "Pago"}</span>)
              : firstOpen.has(e.key)
                ? (edit?.key === e.key
                  ? <form className="ag-edit" onSubmit={(x) => { x.preventDefault(); const n = parseMoney(edit.v); if (!n) return; setEdit(null); payEvent(fin, e, say, n); }}>
                      <Dinheiro autoFocus aria-label="Valor deste mês" value={edit.v} onChange={(x) => setEdit({ key: e.key, v: x.target.value })} />
                      <button className="chip on" type="submit">ok</button>
                      <button className="link" type="button" onClick={() => setEdit(null)}>cancelar</button>
                    </form>
                  : <button className="chip" onClick={() => setEdit({ key: e.key, v: String(e.amount).replace(".", ",") })}>{e.kind === "income" ? "Recebi" : "Paguei"}</button>)
                : <span className="tag">previsto</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- "Começa em" (month of the first payment) ---------------- */
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MES_L = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const ymShort = (ym: string) => `${MES[Number(ym.slice(5)) - 1]}/${ym.slice(0, 4)}`;
const ymLong = (ym: string) => `${MES_L[Number(ym.slice(5)) - 1]}${ym.slice(0, 4) !== String(new Date().getFullYear()) ? ` de ${ym.slice(0, 4)}` : ""}`;
const clampDay = (v: string, dflt: number) => Math.min(31, Math.max(1, Number(v) || dflt));
/** Starts later than this month? Then the row says when. */
const startsLater = (x: { start_ym?: string | null }) => !!x.start_ym && x.start_ym > ymOf(new Date());
function ComecaEm({ day, value, onChange, what }: { day: number; value: string | null; onChange: (v: string | null) => void; what: string }) {
  const cur = ymOf(new Date());
  const auto = defaultStartYm(day);
  const ym = value ?? auto;
  const opts = Array.from({ length: 13 }, (_, i) => shiftYm(cur, i));
  return (
    <label className="start-ym">
      <span>Começa em</span>
      <select value={ym} onChange={(e) => onChange(e.target.value)} aria-label="Mês em que começa">
        {opts.map((m) => <option key={m} value={m}>{ymShort(m)}</option>)}
      </select>
      <small>{what} {day} de {ymLong(ym)}{value == null && auto !== cur ? ` (dia ${day} deste mês já passou)` : ""}</small>
    </label>
  );
}

/* ---------------- Fixed income & bills ---------------- */
export function Fixos({ fin }: { fin: FinStore }) {
  const { pic } = computePlan(fin);
  const [f, setF] = useState({ kind: "income" as Recurring["kind"], name: "", amount: "", day: "5", category: "Salário", start: null as string | null });
  const list = fin.data.recurring;
  const day = clampDay(f.day, 1);
  // Income: this month by default (the salary of this month still counts). Bills: next month if the day already passed.
  const startAuto = f.kind === "income" ? ymOf(new Date()) : defaultStartYm(day);
  async function add(e: React.FormEvent) {
    e.preventDefault(); const amount = parseMoney(f.amount); if (!f.name.trim() || !amount) return;
    const start = f.start ?? startAuto;
    if (await fin.create("fin_recurring", { kind: f.kind, name: f.name.trim(), amount, day, category: f.category, account_id: defaultAcc(fin.data.accounts), start_ym: start > ymOf(new Date()) ? start : null }))
      setF({ ...f, name: "", amount: "", start: null });
  }
  const row = (r: Recurring) => (
    <div key={r.id} className={`fx ${r.active ? "" : "off"}`}>
      <span className="n">{r.name}<small>dia {r.day} · {r.category}{startsLater(r) ? ` · começa em ${ymLong(r.start_ym!)}` : ""}</small></span>
      <strong className={r.kind === "income" ? "pos" : "neg"}>{brl(r.amount)}</strong>
      <div className="acts">
        <button className="link" onClick={() => { const v = window.prompt(`Novo valor de ${r.name}`, String(r.amount).replace(".", ",")); const n = v && parseMoney(v); if (n) fin.update("fin_recurring", r.id, { amount: n }); }}>valor</button>
        <button className="link" onClick={() => fin.update("fin_recurring", r.id, { active: !r.active })}>{r.active ? "pausar" : "ativar"}</button>
        <button className="link" onClick={() => fin.remove("fin_recurring", r.id)}>remover</button>
      </div>
    </div>
  );
  return (
    <div className="box">
      <h3>Renda e contas fixas</h3>
      <p>O que entra e sai todo mês. É a base de todos os cálculos.</p>
      <div className="fx-sum">
        <div><small>Renda por mês</small><strong className="pos">{brl(pic.income)}</strong></div>
        <div><small>Contas fixas</small><strong className="neg">{brl(pic.bills)}</strong></div>
      </div>
      <h4>Entradas</h4>
      {list.filter((r) => r.kind === "income").map(row)}
      {!list.some((r) => r.kind === "income") && <p className="empty sm">Cadastre seu salário, pró-labore ou outra renda que cai todo mês.</p>}
      <h4>Contas fixas</h4>
      {list.filter((r) => r.kind === "bill").map(row)}
      {!list.some((r) => r.kind === "bill") && <p className="empty sm">Aluguel, condomínio, luz, internet, plano de saúde, escola…</p>}
      <form className="add mini-f wrap" onSubmit={add}>
        <select value={f.kind} onChange={(e) => { const k = e.target.value as Recurring["kind"]; setF({ ...f, kind: k, category: k === "income" ? "Salário" : "Moradia" }); }} aria-label="Tipo">
          <option value="income">Entrada</option><option value="bill">Conta fixa</option>
        </select>
        <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={f.kind === "income" ? "Ex.: Salário" : "Ex.: Aluguel"} aria-label="Nome" />
        <Dinheiro value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} placeholder="Valor" aria-label="Valor" />
        <input inputMode="numeric" value={f.day} onChange={(e) => setF({ ...f, day: e.target.value.replace(/\D/g, "").slice(0, 2) })} placeholder="Dia" aria-label="Dia do mês" title="Dia do mês" style={{ flex: "0 0 64px" }} />
        <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} aria-label="Categoria">{catsFor(f.kind === "income" ? "income" : "expense").map((c) => <option key={c}>{c}</option>)}</select>
        <ComecaEm day={day} value={f.start ?? (f.kind === "income" ? startAuto : null)} onChange={(v) => setF({ ...f, start: v })} what={f.kind === "income" ? "Primeira entrada: dia" : "Primeiro vencimento: dia"} />
        <button className="btn" aria-label="Adicionar"><Icon n="plus" /></button>
      </form>
    </div>
  );
}

/* ---------------- Debts ---------------- */
const isBoleto = (d: { kind: string; installments_left: number | null; rate: number; balance: number }) => d.kind === "outro" && d.installments_left != null && d.installments_left <= 1 && !d.rate && !d.balance;
export function Dividas({ fin }: { fin: FinStore }) {
  const { pic } = computePlan(fin);
  const debts = fin.data.debts;
  const live = debts.filter((d) => debtInfo(d).remaining > 0);
  const total = live.reduce((s, d) => s + debtInfo(d).remaining, 0);
  const base = payoffPlan(live, 0, false);
  const extra = pic.free > 0 ? Math.round(pic.free / 2 / 10) * 10 : 0;
  const fast = extra > 0 ? payoffPlan(live, extra, true) : null;
  const [f, setF] = useState({ name: "", kind: "fatura" as DebtKind | "boleto" | "fatura", installment: "", left: "", balance: "", rate: "", day: "10", start: null as string | null });
  const [more, setMore] = useState(false);
  const reset = () => { setF({ name: "", kind: "fatura", installment: "", left: "", balance: "", rate: "", day: "10", start: null }); setMore(false); };
  const fday = clampDay(f.day, 10);
  async function add(e: React.FormEvent) {
    e.preventDefault();
    const installment = parseMoney(f.installment); if (!f.name.trim() || !installment) return;
    const day = fday;
    const st = f.start ?? defaultStartYm(day);
    const start_ym = st > ymOf(new Date()) ? st : null;
    const name = f.name.trim(), account_id = defaultAcc(fin.data.accounts);
    // Card bill: same due day every month, amount changes (adjust it when tapping "Paguei").
    if (f.kind === "fatura") {
      if (await fin.create("fin_recurring", { kind: "bill", name, amount: installment, day, category: "Dívidas e parcelas", account_id, start_ym })) reset();
      return;
    }
    const left = more && f.left ? Number(f.left) : null; const bal = more ? parseMoney(f.balance) ?? 0 : 0;
    const rate = more && f.rate ? Number(f.rate.replace(",", ".")) || 0 : 0;
    // Nothing about installments: it's a one-off payment (boleto). Leaves the list once paid.
    if (f.kind === "boleto" || (!left && !bal)) {
      if (await fin.create("fin_debts", { name, kind: "outro", installment, installments_left: 1, balance: 0, rate: 0, day, account_id, start_ym })) reset();
      return;
    }
    if (await fin.create("fin_debts", { name, kind: f.kind, installment, installments_left: left, balance: bal, rate, day, account_id, start_ym })) reset();
  }
  return (
    <div className="box">
      <h3>Dívidas</h3>
      <p>Só precisa de nome, valor e dia do vencimento. Parcelas e juros são opcionais.</p>
      {live.length > 0 && (
        <div className="debt-sum">
          <div><small>Falta pagar</small><strong className="neg">{brl(total)}</strong></div>
          <div><small>Parcelas por mês</small><strong>{brl(pic.debt)}</strong>{pic.debtRatio != null && <em className={pic.debtRatio > 0.3 ? "neg" : ""}>{pctS(pic.debtRatio)} da renda</em>}</div>
          <div><small>Livre de dívidas</small><strong>{base.months == null ? "nunca" : base.months === 0 ? "já!" : endLabel(base.months)}</strong></div>
        </div>
      )}
      {fast && base.months != null && fast.months != null && fast.months < base.months && (
        <p className="tipbox"><Icon n="bulb" /><span>Se você colocar {brl(extra)} a mais por mês (metade da sua sobra) na dívida com juros mais altos, quita tudo em <b>{endLabel(fast.months)}</b>, {base.months - fast.months} {base.months - fast.months === 1 ? "mês" : "meses"} antes{base.interest - fast.interest > 1 ? `, e economiza ${brl(base.interest - fast.interest)} de juros` : ""}.</span></p>
      )}
      {base.months == null && <p className="warn">Alguma parcela não cobre nem os juros do mês. Essa dívida só cresce: renegocie ou aumente o pagamento.</p>}
      {debts.filter((d) => !(isBoleto(d) && debtInfo(d).remaining <= 0)).map((d) => {
        const i = debtInfo(d);
        const first = firstYm(d), offset = monthsBetween(ymOf(new Date()), first);
        return (
          <div key={d.id} className={`goal ${i.remaining <= 0 ? "done-d" : ""}`}>
            <div className="bl"><span><Icon n="down" /> {d.name}</span><strong className="neg">{brl(i.remaining)}</strong></div>
            <small>{isBoleto(d) ? `Boleto · vence dia ${d.day}${offset > 0 ? ` de ${ymLong(first)}` : ""}` : `${DEBT_KIND[d.kind]} · ${brl(d.installment)}/mês dia ${d.day}`}
              {!isBoleto(d) && offset > 0 ? ` · começa em ${ymLong(first)}` : ""}
              {!isBoleto(d) && i.months != null && i.remaining > 0 ? ` · ${i.months} ${i.months === 1 ? "parcela" : "parcelas"}, termina em ${addMonthsLabel(Math.max(0, offset + i.months - (d.paid_ym && d.paid_ym >= first ? 0 : 1)))}` : ""}
              {d.rate ? ` · juros ${String(d.rate).replace(".", ",")}% a.m.` : ""}
              {i.interest ? ` · ${brl(i.interest)} só de juros` : ""}
              {i.months == null && i.remaining > 0 ? " · parcela não cobre os juros!" : ""}
              {i.remaining <= 0 && <> · quitada <Duo e="🎉" size={14} /></>}</small>
            <div className="acts">
              <button className="link" onClick={() => { const v = window.prompt(`Saldo devedor atual de ${d.name}`, String(i.remaining).replace(".", ",")); const n = v && parseMoney(v); if (n) fin.update("fin_debts", d.id, { balance: n }); }}>atualizar saldo</button>
              <button className="link" onClick={() => fin.remove("fin_debts", d.id)}>remover</button>
            </div>
          </div>
        );
      })}
      <form className="add mini-f wrap" onSubmit={add}>
        <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ex.: Financiamento do carro" aria-label="Nome da dívida" style={{ flexBasis: "100%" }} />
        <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as DebtKind })} aria-label="Tipo de dívida"><option value="fatura">Fatura do cartão (todo mês)</option><option value="boleto">Boleto (paga uma vez)</option>{Object.entries(DEBT_KIND).filter(([k]) => k !== "cartao").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <Dinheiro value={f.installment} onChange={(e) => setF({ ...f, installment: e.target.value })} placeholder={f.kind === "boleto" ? "Valor do boleto" : f.kind === "fatura" ? "Valor da fatura" : "Parcela/mês"} aria-label="Valor da parcela" />
        {f.kind !== "boleto" && f.kind !== "fatura" && !more && <button type="button" className="link" onClick={() => setMore(true)}>+ parcelas, saldo e juros (opcional)</button>}
        {f.kind !== "boleto" && f.kind !== "fatura" && more && <>
        <input inputMode="numeric" value={f.left} onChange={(e) => setF({ ...f, left: e.target.value.replace(/\D/g, "") })} placeholder="Faltam (parcelas)" aria-label="Parcelas que faltam" />
        <Dinheiro value={f.balance} onChange={(e) => setF({ ...f, balance: e.target.value })} placeholder="Saldo devedor (opcional)" aria-label="Saldo devedor" />
        <input inputMode="decimal" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} placeholder="Juros % a.m. (opcional)" aria-label="Juros ao mês" />
        </>}
        <input inputMode="numeric" value={f.day} onChange={(e) => setF({ ...f, day: e.target.value.replace(/\D/g, "").slice(0, 2) })} placeholder="Dia" aria-label="Dia do vencimento" style={{ flex: "0 0 64px" }} />
        <ComecaEm day={fday} value={f.start} onChange={(v) => setF({ ...f, start: v })} what={f.kind === "boleto" ? "Vence dia" : f.kind === "fatura" ? "Primeira fatura: dia" : "Primeira parcela: dia"} />
        <button className="btn" aria-label="Adicionar dívida"><Icon n="plus" /></button>
      </form>
      {f.kind === "fatura" && <p className="empty sm">A fatura vai para Contas fixas e aparece na agenda todo mês. Quando for pagar, toque em Paguei e ajuste o valor daquele mês.</p>}
    </div>
  );
}

/* ---------------- Goals with a real plan ---------------- */
export function MetasPlan({ fin }: { fin: FinStore }) {
  const { pic, planned } = computePlan(fin);
  const goals = fin.data.goals;
  const [f, setF] = useState({ name: "", target: "", due: "" });
  const [adding, setAdding] = useState<string | null>(null);
  const [amt, setAmt] = useState("");
  async function add(e: React.FormEvent) {
    e.preventDefault(); const target = parseMoney(f.target); if (!f.name.trim() || !target) return;
    if (await fin.create("fin_goals", { name: f.name.trim(), target, due: f.due ? `${f.due}-28` : null })) setF({ name: "", target: "", due: "" });
  }
  return (
    <div className="box">
      <h3>Metas</h3>
      <p>{pic.income ? <>Com sua renda e compromissos, sobram uns <b>{brl(Math.max(0, pic.free))}</b> por mês. {planned > 0 && <>Você já reservou {brl(planned)} para metas.</>}</> : "Cadastre sua renda em Renda e contas fixas para eu dizer quanto guardar em cada meta."}</p>
      {goals.map((g) => {
        const a = goalAdvice(g, pic.free, planned - (g.monthly ?? 0));
        return (
          <div key={g.id} className="goal big">
            <div className="bl"><span><Icon n="target" /> {g.name}</span><span>{pctS(a.pct)}</span></div>
            <div className="bar"><i style={{ width: `${a.pct * 100}%` }} /></div>
            <small>{brl(g.saved)} de {brl(g.target)} · {a.left ? <>faltam <b>{pctS(a.missingPct)}</b> ({brl(a.left)})</> : <>meta batida! <Duo e="🎉" size={14} /></>}</small>
            {a.left > 0 && (
              <p className={`advice ${a.fits === false ? "bad" : ""}`}>
                {a.needed != null
                  ? (a.fits === false
                    ? <>Para chegar até {addMonthsLabel(a.monthsLeft! - 1)} precisa guardar <b>{brl(a.needed)}/mês</b>, mas só sobram {brl(Math.max(0, a.room))}. {a.room > 0 ? <>Guardando {brl(a.room)} você chega em {endLabel(Math.ceil(a.left / a.room))}.</> : "Primeiro precisa liberar espaço no orçamento."}</>
                    : <>Guarde <b>{brl(a.needed)}/mês</b> para chegar até {addMonthsLabel(a.monthsLeft! - 1)}{a.shareOfFree != null ? ` (${pctS(a.shareOfFree)} da sua sobra)` : ""}.</>)
                  : a.eta != null && a.plan == null
                    ? <>Sugestão: guarde <b>{brl(a.suggested!)}/mês</b> (metade da sobra) e chega lá em {endLabel(a.eta)}.</>
                    : a.eta != null ? <>Guardando {brl(a.plan!)}/mês, chega lá em <b>{endLabel(a.eta)}</b>.</> : <>Sem sobra no mês, essa meta não anda. Veja as dicas em Saúde financeira.</>}
              </p>
            )}
            {adding === g.id ? (
              <form className="add mini-f" onSubmit={(e) => { e.preventDefault(); const n = parseMoney(amt.replace("-", "")); if (n) fin.update("fin_goals", g.id, { saved: Math.max(0, g.saved + (amt.trim().startsWith("-") ? -n : n)) }); setAdding(null); setAmt(""); }}>
                <Dinheiro autoFocus value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="Quanto guardou? (- para tirar)" aria-label="Valor guardado" />
                <button className="btn">OK</button>
              </form>
            ) : (
              <div className="acts">
                <button className="link" onClick={() => setAdding(g.id)}>Guardar dinheiro</button>
                {a.left > 0 && (a.needed ?? a.suggested) ? <button className="link" onClick={() => fin.update("fin_goals", g.id, { monthly: g.monthly ? null : a.needed ?? a.suggested })}>{g.monthly ? `reservando ${brl(g.monthly)}/mês · desfazer` : "reservar no meu plano"}</button> : null}
                <button className="link" onClick={() => fin.remove("fin_goals", g.id)}>remover</button>
              </div>
            )}
          </div>
        );
      })}
      <form className="add mini-f wrap" onSubmit={add}>
        <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Nova meta (ex.: Carro)" aria-label="Nome da meta" />
        <Dinheiro value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} placeholder="Valor" aria-label="Valor da meta" />
        <MonthWheel value={f.due} onChange={(v) => setF({ ...f, due: v })} label="Até quando (opcional)" placeholder="Até quando?" optional />
        <button className="btn" aria-label="Criar meta"><Icon n="plus" /></button>
      </form>
    </div>
  );
}

/* ---------------- Health ---------------- */
export function Saude({ fin }: { fin: FinStore }) {
  const { pic, health: h } = computePlan(fin);
  const parts = pic.income ? [
    { k: "Contas fixas", v: pic.bills, c: "#8b5cf6" }, { k: "Parcelas", v: pic.debt, c: "#b91c1c" },
    { k: "Dia a dia", v: pic.variable, c: "#f97316" }, { k: "Sobra", v: Math.max(0, pic.free), c: "#6dc249" },
  ] : [];
  const tot = Math.max(pic.income, parts.reduce((s, p) => s + p.v, 0)) || 1;
  return (
    <div className="box health">
      <div className="bh"><h3>Saúde financeira</h3>{h.score != null && <span className={`score s${h.score >= 80 ? "ok" : h.score >= 55 ? "mid" : "bad"}`}>{h.score} · {h.label}</span>}</div>
      {pic.income > 0 && (
        <>
          <p>Para onde vai sua renda de {brl(pic.income)} por mês{pic.variableFrom === "budgets" ? " (dia a dia estimado pelos orçamentos)" : pic.variableFrom === "none" ? " (ainda sem histórico do dia a dia)" : ""}:</p>
          <div className="stack">{parts.map((p) => p.v > 0 && <b key={p.k} style={{ width: `${(p.v / tot) * 100}%`, background: p.c }} title={`${p.k}: ${brl(p.v)}`} />)}</div>
          <ul className="stack-l">{parts.map((p) => <li key={p.k}><i style={{ background: p.c }} />{p.k}<span>{brl(p.v)} · {pctS(p.v / (pic.income || 1))}</span></li>)}</ul>
        </>
      )}
      <ul className="tips">{h.tips.map((t) => <li key={t}>{t}</li>)}</ul>
    </div>
  );
}

/* ---------------- Assistant: planning questions ---------------- */
export type Reply = { text: string; action?: { label: string; run: () => Promise<string> } };

const MONTHS = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
function horizon(t: string, now = new Date()): number | null {
  const y = t.match(/(\d+(?:,\d)?)\s*anos?/); if (y) return Math.max(1, Math.round(Number(y[1].replace(",", ".")) * 12));
  const m = t.match(/(\d+)\s*mes(?:es)?/); if (m) return Math.max(1, Number(m[1]));
  const ate = t.match(/ate (?:o fim de |o final de )?(?:(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?: de)? )?(\d{4})/);
  if (ate) {
    const mi = ate[1] ? MONTHS.indexOf(ate[1]) : 11;
    return Math.max(1, (Number(ate[2]) - now.getFullYear()) * 12 + (mi - now.getMonth()) + 1);
  }
  return null;
}
function moneyIn(t: string): number | null {
  const m = t.match(/(\d+(?:[.,]\d+)?)\s*(mil|k)\b/); if (m) return Number(m[1].replace(".", "").replace(",", ".")) * 1000;
  const n = t.match(/r?\$?\s*(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?)(?!\s*(?:anos?|mes|meses|parcelas?|x)\b)/); return n ? parseMoney(n[1]) : null;
}
function thing(t: string): string | null {
  const m = t.match(/(?:comprar|juntar (?:dinheiro )?(?:pra|para)|guardar (?:dinheiro )?(?:pra|para)|meta (?:de|pra|para)|pagar (?:uma?|o|a)?)\s+(?:um |uma |o |a |meu |minha )?([a-zÀ-ÿ ]{3,30}?)(?= de \d| em \d| ate | no valor| que custa| custando|,|\?|$| \d)/);
  if (m) return m[1].trim();
  const p = t.match(/(?:pra|para|de) (?:um |uma |o |a |meu |minha |minhas |meus )?([a-z\u00c0-\u00ff ]{3,30}?)(?= em \d| ate |,|\?|$)/);
  return p && !/^\d/.test(p[1]) ? p[1].trim() : null;
}

/** Planning answers ("quanto guardar para um carro de 60 mil em 2 anos?"). Returns null when it's not a planning question. */
export function planAnswer(input: string, fin: FinStore): Reply | null {
  const t = norm(input).replace(/\s+/g, " ").trim();
  const { pic, pay, health: h } = computePlan(fin);
  const noIncome = "Antes preciso saber sua renda. Cadastre seu salário em Planejamento > Renda e contas fixas.";

  // Goals / savings simulation
  if (/(guardar|juntar|economizar|poupar|comprar|meta)/.test(t) && /(quanto|como|quero|preciso|consigo|da pra|dá pra|meta)/.test(t) && moneyIn(t)) {
    if (!pic.income) return { text: noIncome };
    const target = moneyIn(t)!; const months = horizon(t); const name0 = thing(t);
    const name = name0 ? name0.charAt(0).toUpperCase() + name0.slice(1) : "Nova meta";
    const c = savingsCalc(target, months, Math.max(0, pic.free));
    let text: string;
    if (months) {
      text = `Para juntar ${brl(target)}${name0 ? ` (${name0})` : ""} em ${months} ${months === 1 ? "mês" : "meses"} você precisa guardar ${brl(c.per)} por mês. `
        + (pic.free <= 0 ? `Hoje não sobra nada no mês, então primeiro precisa cortar gastos ou quitar dívidas.`
          : c.fits ? `Cabe: é ${pctS(c.share!)} do que sobra (${brl(pic.free)}/mês).` : `Não cabe: sobram só ${brl(pic.free)}/mês. Com esse valor você chega lá em ${Math.ceil(target / pic.free)} meses (${endLabel(Math.ceil(target / pic.free))}).`);
    } else {
      text = pic.free <= 0 ? `Hoje não sobra dinheiro no mês para guardar. Vamos olhar a Saúde financeira para liberar espaço.`
        : `Com sua sobra de ${brl(pic.free)}/mês, guardando metade (${brl(c.per)}), você junta ${brl(target)} em ${c.months} meses, lá por ${endLabel(c.months!)}. Guardando tudo que sobra, em ${Math.ceil(target / pic.free)} meses.`;
    }
    const due = months ? (() => { const d = new Date(); d.setMonth(d.getMonth() + months - 1); return `${ymOf(d)}-28`; })() : null;
    return { text, action: { label: `Criar meta "${name}"`, run: async () => (await fin.create("fin_goals", { name, target, due, monthly: c.fits && pic.free > 0 ? c.per : null })) ? `Meta "${name}" criada. Acompanhe em Planejamento > Metas.` : "Não consegui criar a meta." } };
  }
  // Can I afford it?
  if (/posso gastar|posso comprar|da pra (gastar|comprar)|consigo (gastar|comprar)|cabe no/.test(t)) {
    const v = moneyIn(t);
    if (!v) return { text: `Me diz o valor, tipo "posso gastar 300 num tênis?". Hoje você tem ${brl(Math.max(0, pay.available))} livres até o próximo pagamento.` };
    const after = pay.available - v;
    if (after < 0) return { text: `Melhor não agora: depois das contas que vencem antes do próximo pagamento, ficam livres ${brl(pay.available)}. Faltariam ${brl(-after)}.` };
    const perDay = after / pay.days;
    return { text: perDay < pic.variable / 30 * 0.6
      ? `Dá, mas aperta: sobram ${brl(after)} para ${pay.days} dias (${brl(perDay)}/dia), abaixo do seu ritmo normal de ${brl(pic.variable / 30)}/dia.`
      : `Pode sim. Depois disso ainda ficam ${brl(after)} livres até o próximo pagamento (${brl(perDay)}/dia).` };
  }
  // Debts
  if (/divida|dividas|quitar|devendo|devo |parcelas?\b|emprestimo|financiamento/.test(t)) {
    const live = fin.data.debts.filter((d) => debtInfo(d).remaining > 0);
    if (!live.length) return { text: "Você não tem dívidas cadastradas. Se tiver alguma, cadastre em Planejamento > Dívidas que eu monto o plano de quitação." };
    const total = live.reduce((s, d) => s + debtInfo(d).remaining, 0);
    const base = payoffPlan(live, 0, false);
    const extra = pic.free > 0 ? Math.round(pic.free / 2 / 10) * 10 : 0;
    const fast = extra ? payoffPlan(live, extra, true) : null;
    const first = [...live].sort((a, b) => b.rate - a.rate || debtInfo(a).remaining - debtInfo(b).remaining)[0];
    return { text: `Falta pagar ${brl(total)} em ${live.length} ${live.length === 1 ? "dívida" : "dívidas"}, com ${brl(pic.debt)} de parcelas por mês${pic.debtRatio != null ? ` (${pctS(pic.debtRatio)} da renda)` : ""}. `
      + (base.months != null ? `No ritmo atual você fica livre em ${endLabel(base.months)}. ` : "Alguma parcela não cobre os juros, então essa dívida só cresce. ")
      + (fast && fast.months != null && base.months != null && fast.months < base.months ? `Colocando ${brl(extra)} a mais por mês, começando por ${first.name}, quita em ${endLabel(fast.months)}.` : "") };
  }
  // Until payday
  if (/salario|pagamento|receber|ate o dia|sobra ate|tenho ate|livre|comprometido|vou gastar|despesas? (do|deste|desse|ate)|contas? (do|deste|desse|a pagar|pra pagar)|o que (vence|tenho pra pagar)/.test(t)) {
    if (!pic.income) return { text: noIncome };
    const n = pay.next;
    return { text: `${pay.incoming.map((e) => `Conto com ${e.name} (${brl(e.amount)}), que ${e.date === ymdOf(new Date()) ? "cai hoje" : "ainda não foi marcado como recebido"}. `).join("")}${n ? `O próximo pagamento ${pay.incoming.length ? "depois desse " : ""}é ${n.name} (${brl(n.amount)}), ${dateLabel(n.date).toLowerCase()}, daqui a ${pay.days} ${pay.days === 1 ? "dia" : "dias"}. ` : ""}Até lá vencem ${pay.due.length} ${pay.due.length === 1 ? "compromisso" : "compromissos"} somando ${brl(pay.committed)}${pay.due.length ? ` (${pay.due.map((e) => `${e.name} ${brl(e.amount)}`).join(", ")})` : ""}. `
      + `Com ${brl(pay.balance + pay.arriving)} ${pay.arriving ? "contando o que entra hoje" : "nas contas"}, ficam ${brl(pay.available)} livres${pay.available > 0 ? `, uns ${brl(pay.perDay)} por dia` : ""}.` };
  }
  // Health / overview of the month plan
  if (/saude|como (eu )?(estou|to|anda)|situacao|planejamento|sobra por mes|quanto sobra|resumo|me ajuda|dica/.test(t)) {
    if (!pic.income) return { text: noIncome };
    return { text: `Por mês: entram ${brl(pic.income)}, contas fixas ${brl(pic.bills)}, parcelas ${brl(pic.debt)}, dia a dia ~${brl(pic.variable)}. Sobram ${brl(pic.free)}. Nota ${h.score}/100 (${h.label}). ${h.tips[0]}` };
  }
  return null;
}
