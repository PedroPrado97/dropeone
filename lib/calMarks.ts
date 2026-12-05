"use client";
import { supabase } from "./supabase";
import { normalize, uid, type CalData, type Mark } from "./calendar";

/** Lê um ano do Calendário (respeitando uma cópia local ainda não salva), aplica fn e salva. */
async function edit(year: number, fn: (d: CalData) => CalData) {
  const lsKey = `sinapse-cal-${year}`;
  const { data: row, error } = await supabase.from("cal_years").select("data").eq("year", year).maybeSingle();
  if (error) return error.message;
  let local: CalData | null = null;
  try { const s = localStorage.getItem(lsKey); if (s) local = JSON.parse(s); } catch {}
  const next = fn(normalize(local ?? (row?.data as CalData | undefined), year));
  const up = await supabase.from("cal_years").upsert({ year, data: next, updated_at: new Date().toISOString() } as never, { onConflict: "user_id,year" });
  if (up.error) return up.error.message;
  try { localStorage.removeItem(lsKey); } catch {}
  return null;
}

/** Marca dias no Calendário. Devolve os ids criados (para desfazer) ou uma mensagem de erro. */
export async function addMarks(items: Omit<Mark, "id">[]): Promise<{ ids: string[]; error: string | null }> {
  const ids: string[] = [];
  const byYear = new Map<number, Mark[]>();
  for (const it of items) {
    const m = { ...it, id: uid() }; ids.push(m.id);
    const y = +it.date.slice(0, 4);
    byYear.set(y, [...(byYear.get(y) ?? []), m]);
  }
  for (const [y, ms] of byYear) {
    const err = await edit(y, (d) => ({ ...d, marks: [...d.marks, ...ms] }));
    if (err) return { ids, error: err };
  }
  return { ids, error: null };
}

/** Tira marcações pelo id (usado no Desfazer). */
export async function removeMarks(dates: string[], ids: string[]) {
  const years = [...new Set(dates.map((d) => +d.slice(0, 4)))];
  for (const y of years) await edit(y, (d) => ({ ...d, marks: d.marks.filter((m) => !ids.includes(m.id)) }));
}
