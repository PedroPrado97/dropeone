"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";
import { normalize, type CalData } from "./calendar";

export type SaveState = "idle" | "saving" | "saved" | "error";

/** Loads one year of the calendar (one row in cal_years) and saves every change shortly after it happens. */
export function useCalendar(year: number, onError: (m: string) => void) {
  const [data, setData] = useState<CalData | null>(null);
  const [state, setState] = useState<SaveState>("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pending = useRef<CalData | null>(null);
  const lsKey = `sinapse-cal-${year}`;

  const flush = useCallback(async () => {
    const d = pending.current; if (!d) return;
    pending.current = null; setState("saving");
    const { error } = await supabase.from("cal_years").upsert({ year, data: d, updated_at: new Date().toISOString() } as never, { onConflict: "user_id,year" });
    if (error) { setState("error"); onError("Não consegui salvar o calendário: " + error.message); }
    else { setState("saved"); try { localStorage.removeItem(lsKey); } catch {} }
  }, [year, lsKey, onError]);

  useEffect(() => {
    let live = true; setData(null); setState("idle");
    (async () => {
      const { data: row, error } = await supabase.from("cal_years").select("data").eq("year", year).maybeSingle();
      if (!live) return;
      let local: CalData | null = null;
      try { const s = localStorage.getItem(lsKey); if (s) local = JSON.parse(s); } catch {}
      if (error) onError("Não consegui carregar o calendário: " + error.message);
      // A local copy only exists if the last save didn't reach the server; prefer it and retry.
      setData(normalize(local ?? (row?.data as CalData | undefined), year));
      if (local) { pending.current = normalize(local, year); flush(); }
    })();
    return () => { live = false; };
  }, [year, lsKey, onError, flush]);

  // Save when leaving the page too.
  useEffect(() => {
    const out = () => { if (pending.current) flush(); };
    window.addEventListener("pagehide", out);
    return () => { window.removeEventListener("pagehide", out); out(); };
  }, [flush]);

  const update = useCallback((fn: (d: CalData) => CalData) => {
    setData((d) => {
      if (!d) return d;
      const next = fn(structuredClone(d));
      pending.current = next;
      try { localStorage.setItem(lsKey, JSON.stringify(next)); } catch {}
      return next;
    });
    setState("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 700);
  }, [flush, lsKey]);

  return { data, update, state };
}
