"use client";
import { supabase } from "./supabase";

const TABLES = [
  "profiles", "areas", "projects", "tasks", "inbox", "notes", "events", "reviews", "cal_years",
  "fin_accounts", "fin_transactions", "fin_budgets", "fin_goals", "fin_recurring", "fin_debts", "fin_receivables", "fin_boxes", "fin_box_moves", "attachments",
  "pets", "pet_routines", "pet_logs", "pet_health",
] as const;

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a"); a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const stamp = () => new Date().toISOString().slice(0, 10);

/** Baixa tudo da pessoa num arquivo .json (as imagens ficam de fora; vai só a lista delas). */
export async function exportAll(): Promise<string | null> {
  const out: Record<string, unknown> = { app: "Drope One", exported_at: new Date().toISOString() };
  for (const t of TABLES) {
    const { data, error } = await supabase.from(t).select("*");
    if (error && !/does not exist|schema cache/i.test(error.message)) return error.message;
    out[t] = data ?? [];
  }
  download(`drope-one-copia-${stamp()}.json`, JSON.stringify(out, null, 2), "application/json");
  return null;
}

/** Lançamentos de finanças numa planilha (.csv) que abre no Excel e no Google Planilhas. */
export async function exportFinanceCsv(): Promise<string | null> {
  const [{ data, error }, acc] = await Promise.all([
    supabase.from("fin_transactions").select("*").order("date"),
    supabase.from("fin_accounts").select("id,name"),
  ]);
  if (error) return error.message;
  const name = new Map((acc.data ?? []).map((a) => [a.id, a.name]));
  const q = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = [["Data", "Tipo", "Valor", "Descrição", "Categoria", "Conta", "Bolso"].join(";")];
  for (const t of data ?? []) {
    rows.push([t.date.split("-").reverse().join("/"), t.kind === "income" ? "Receita" : "Despesa", String(Number(t.amount)).replace(".", ","), q(t.description), q(t.category), q(name.get(t.account_id) ?? ""), t.scope === "trabalho" ? "Trabalho" : "Pessoal"].join(";"));
  }
  download(`drope-one-financas-${stamp()}.csv`, "﻿" + rows.join("\r\n"), "text/csv;charset=utf-8");
  return null;
}
