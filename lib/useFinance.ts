"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";
import { purgeAttachments } from "./attachments";
import type { Account, Budget, Goal, Tx } from "./finance";

type FinData = { accounts: Account[]; txs: Tx[]; budgets: Budget[]; goals: Goal[] };
type Table = "fin_accounts" | "fin_transactions" | "fin_budgets" | "fin_goals";
const KEY: Record<Table, keyof FinData> = { fin_accounts: "accounts", fin_transactions: "txs", fin_budgets: "budgets", fin_goals: "goals" };
type Row<T extends Table> = FinData[(typeof KEY)[T]][number];

// Postgres "numeric" comes back as text; turn money columns into numbers.
const num = <T extends object>(r: T): T => {
  const o = { ...r } as Record<string, unknown>;
  for (const k of ["amount", "initial_balance", "monthly_limit", "target", "saved"]) if (k in o) o[k] = Number(o[k]);
  return o as T;
};
const sortTx = (a: Tx, b: Tx) => (b.date === a.date ? b.created_at.localeCompare(a.created_at) : b.date.localeCompare(a.date));

/** Loads the finance tables and exposes optimistic create/update/delete helpers, like useData. */
export function useFinance(onError: (msg: string) => void) {
  const [data, setData] = useState<FinData>({ accounts: [], txs: [], budgets: [], goals: [] });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const [a, t, b, g] = await Promise.all([
      supabase.from("fin_accounts").select("*").order("created_at"),
      supabase.from("fin_transactions").select("*").order("date", { ascending: false }).order("created_at", { ascending: false }),
      supabase.from("fin_budgets").select("*").order("created_at"),
      supabase.from("fin_goals").select("*").order("created_at"),
    ]);
    const err = [a, t, b, g].find((r) => r.error);
    if (err?.error) onError("Não consegui carregar as finanças: " + err.error.message);
    let accounts = (a.data ?? []).map(num) as Account[];
    // First visit: start with one checking account so balances have somewhere to live.
    if (!a.error && accounts.length === 0) {
      const ins = await supabase.from("fin_accounts").insert([{ name: "Conta principal", kind: "corrente" }, { name: "Dinheiro", kind: "carteira" }]).select();
      accounts = (ins.data ?? []).map(num) as Account[];
    }
    setData({ accounts, txs: (t.data ?? []).map(num) as Tx[], budgets: (b.data ?? []).map(num) as Budget[], goals: (g.data ?? []).map(num) as Goal[] });
    setLoading(false);
  }, [onError]);
  useEffect(() => { load(); }, [load]);

  const create = useCallback(async <T extends Table>(table: T, row: Partial<Row<T>>) => {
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
