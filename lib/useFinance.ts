"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";
import { purgeAttachments } from "./attachments";
import type { Account, Budget, Tx } from "./finance";
import type { Debt, PlanGoal, Recurring } from "./plan";

export type Box = { id: string; name: string; emoji: string | null; target: number | null; created_at: string };
export type BoxMove = { id: string; box_id: string; amount: number; from_balance: boolean; date: string; created_at: string };
export type Receivable = { id: string; client: string; description: string | null; amount: number; due: string | null; received_at: string | null; created_at: string };

type FinData = { accounts: Account[]; txs: Tx[]; budgets: Budget[]; goals: PlanGoal[]; recurring: Recurring[]; debts: Debt[]; receivables: Receivable[]; boxes: Box[]; boxMoves: BoxMove[] };
type Table = "fin_accounts" | "fin_transactions" | "fin_budgets" | "fin_goals" | "fin_recurring" | "fin_debts" | "fin_receivables" | "fin_boxes" | "fin_box_moves";
const KEY: Record<Table, keyof FinData> = { fin_accounts: "accounts", fin_transactions: "txs", fin_budgets: "budgets", fin_goals: "goals", fin_recurring: "recurring", fin_debts: "debts", fin_receivables: "receivables", fin_boxes: "boxes", fin_box_moves: "boxMoves" };
type Row<T extends Table> = FinData[(typeof KEY)[T]][number];

// Postgres "numeric" comes back as text; turn money columns into numbers.
const num = <T extends object>(r: T): T => {
  const o = { ...r } as Record<string, unknown>;
  for (const k of ["amount", "initial_balance", "monthly_limit", "target", "saved", "balance", "installment", "rate"]) if (k in o) o[k] = Number(o[k]);
  if ("monthly" in o && o.monthly != null) o.monthly = Number(o.monthly);
  return o as T;
};
const WORK_CATS = ["Projetos e clientes", "Trabalho", "Impostos"];
const sortTx = (a: Tx, b: Tx) => (b.date === a.date ? b.created_at.localeCompare(a.created_at) : b.date.localeCompare(a.date));

/** Loads the finance tables and exposes optimistic create/update/delete helpers, like useData. */
export function useFinance(onError: (msg: string) => void) {
  const [data, setData] = useState<FinData>({ accounts: [], txs: [], budgets: [], goals: [], recurring: [], debts: [], receivables: [], boxes: [], boxMoves: [] });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const [a, t, b, g, rc, db, rv, bx, bm] = await Promise.all([
      supabase.from("fin_accounts").select("*").order("created_at"),
      supabase.from("fin_transactions").select("*").order("date", { ascending: false }).order("created_at", { ascending: false }),
      supabase.from("fin_budgets").select("*").order("created_at"),
      supabase.from("fin_goals").select("*").order("created_at"),
      supabase.from("fin_recurring").select("*").order("day"),
      supabase.from("fin_debts").select("*").order("created_at"),
      supabase.from("fin_receivables").select("*").order("due", { ascending: true, nullsFirst: false }),
      supabase.from("fin_boxes").select("*").order("created_at"),
      supabase.from("fin_box_moves").select("*").order("date", { ascending: false }).order("created_at", { ascending: false }),
    ]);
    const err = [a, t, b, g, rc, db].find((r) => r.error);
    if (err?.error) onError("Não consegui carregar as finanças: " + err.error.message);
    let accounts = (a.data ?? []).map(num) as Account[];
    // First visit: start with one checking account so balances have somewhere to live.
    if (!a.error && accounts.length === 0) {
      const ins = await supabase.from("fin_accounts").insert([{ name: "Conta principal", kind: "corrente" }, { name: "Dinheiro", kind: "carteira" }]).select();
      accounts = (ins.data ?? []).map(num) as Account[];
    }
    setData({ accounts, txs: (t.data ?? []).map(num) as Tx[], budgets: (b.data ?? []).map(num) as Budget[], goals: (g.data ?? []).map(num) as PlanGoal[], recurring: (rc.data ?? []).map(num) as Recurring[], debts: (db.data ?? []).map(num) as Debt[], receivables: (rv.data ?? []).map(num) as Receivable[], boxes: (bx.data ?? []).map(num) as Box[], boxMoves: (bm.data ?? []).map(num) as BoxMove[] });
    setLoading(false);
  }, [onError]);
  useEffect(() => { load(); }, [load]);

  const create = useCallback(async <T extends Table>(table: T, row: Partial<Row<T>>) => {
    // Lançamento de cliente, trabalho ou imposto vai sozinho pro bolso "trabalho".
    if (table === "fin_transactions") { const t = row as Partial<Tx>; if (!t.scope && t.category && WORK_CATS.includes(t.category)) row = { ...row, scope: "trabalho" }; }
    const { data: created, error } = await supabase.from(table).insert(row as never).select().single();
    if (error) { onError(error.message); return null; }
    const r = num(created) as Row<T>;
    setData((d) => {
      const k = KEY[table]; const list = [...(d[k] as Row<T>[]), r] as unknown[];
      return { ...d, [k]: k === "txs" ? (list as Tx[]).sort(sortTx) : list };
    });
    return r;
  }, [onError]);

  const update = useCallback(async <T extends Table>(table: T, id: string, patch: Partial<Row<T>>) => {
    let prev: FinData | null = null;
    setData((d) => {
      prev = d; const k = KEY[table];
      const list = (d[k] as { id: string }[]).map((r) => (r.id === id ? { ...r, ...patch } : r));
      return { ...d, [k]: k === "txs" ? (list as Tx[]).sort(sortTx) : list };
    });
    const { error } = await supabase.from(table).update(patch as never).eq("id", id);
    if (error) { onError(error.message); if (prev) setData(prev); }
  }, [onError]);

  const remove = useCallback(async (table: Table, id: string) => {
    let prev: FinData | null = null;
    setData((d) => { prev = d; const k = KEY[table]; return { ...d, [k]: (d[k] as { id: string }[]).filter((r) => r.id !== id) }; });
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) { onError(error.message); if (prev) setData(prev); }
    else purgeAttachments(table, id);
  }, [onError]);

  return { data, loading, reload: load, create, update, remove };
}
export type FinStore = ReturnType<typeof useFinance>;
