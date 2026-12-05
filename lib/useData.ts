"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";
import { purgeAttachments } from "./attachments";
import { weekStart } from "./dates";
import type { Data, Profile, Review } from "./types";

type Table = "areas" | "projects" | "tasks" | "inbox" | "notes" | "events";
const empty: Data = { areas: [], projects: [], tasks: [], inbox: [], notes: [], events: [], profile: null, review: null };

const DEFAULT_AREAS = ["Saúde", "Finanças", "Clientes", "Família", "Casa", "Carreira e estudo"];
const DEFAULT_RESOURCES = ["Tipografia", "Referências de UI", "Ferramentas de IA", "Livros"];

/** Loads all of the signed-in user's data and exposes optimistic create/update/delete helpers. */
export function useData(userId: string | null, onError: (msg: string) => void) {
  const [data, setData] = useState<Data>(empty);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!userId) return;
    const [areas, projects, tasks, inbox, notes, events, profile, review] = await Promise.all([
      supabase.from("areas").select("*").order("created_at"),
      supabase.from("projects").select("*").order("created_at", { ascending: false }),
      supabase.from("tasks").select("*").order("created_at", { ascending: false }),
      supabase.from("inbox").select("*").order("created_at", { ascending: false }),
      supabase.from("notes").select("*").order("updated_at", { ascending: false }),
      supabase.from("events").select("*").order("starts_at"),
      supabase.from("profiles").select("*").maybeSingle(),
      supabase.from("reviews").select("*").eq("week", weekStart()).maybeSingle(),
    ]);
    const err = [areas, projects, tasks, inbox, notes, events, profile, review].find((r) => r.error);
    if (err?.error) onError("Não consegui carregar seus dados: " + err.error.message);

    let prof = profile.data as Profile | null;
    // First sign-in: create the profile and starter Areas/Resources.
    if (!prof && !profile.error) {
      // Testadores chegam com o nome que o admin digitou; aparece na saudação.
      const { data: u } = await supabase.auth.getUser();
      const ins = await supabase.from("profiles").insert({ display_name: (u.user?.user_metadata?.name as string) || null }).select().single();
      prof = ins.data as Profile | null;
      // Áreas prontas agora vêm da conversa de boas-vindas (conforme o perfil). Sem a coluna nova, usa o padrão antigo.
      if (!areas.data?.length && prof && (prof as Partial<Profile>).welcomed === undefined) {
        const rows = [
          ...DEFAULT_AREAS.map((name) => ({ name, kind: "area" })),
          ...DEFAULT_RESOURCES.map((name) => ({ name, kind: "resource" })),
        ];
        const a = await supabase.from("areas").insert(rows).select();
        if (a.data) areas.data = a.data;
      }
    }
    setData({
      areas: areas.data ?? [], projects: projects.data ?? [], tasks: tasks.data ?? [], inbox: inbox.data ?? [],
      notes: notes.data ?? [], events: events.data ?? [], profile: prof, review: (review.data as Review) ?? null,
    });
    setLoading(false);
  }, [userId, onError]);

  useEffect(() => { load(); }, [load]);

  const create = useCallback(async <K extends Table>(table: K, row: Partial<Data[K][number]>) => {
    const { data: created, error } = await supabase.from(table).insert(row as never).select().single();
    if (error) { onError(error.message); return null; }
    setData((d) => ({ ...d, [table]: [created, ...(d[table] as unknown[])] }));
    return created as Data[K][number];
  }, [onError]);

  const update = useCallback(async <K extends Table>(table: K, id: string, patch: Partial<Data[K][number]>) => {
    let prev: Data | null = null;
    setData((d) => { prev = d; return { ...d, [table]: (d[table] as { id: string }[]).map((r) => (r.id === id ? { ...r, ...patch } : r)) }; });
    const { error } = await supabase.from(table).update(patch as never).eq("id", id);
    if (error) { onError(error.message); if (prev) setData(prev); }
  }, [onError]);

  const remove = useCallback(async (table: Table, id: string) => {
    let prev: Data | null = null;
    setData((d) => { prev = d; return { ...d, [table]: (d[table] as { id: string }[]).filter((r) => r.id !== id) }; });
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) { onError(error.message); if (prev) setData(prev); }
    else purgeAttachments(table, id);
  }, [onError]);

  const saveProfile = useCallback(async (patch: Partial<Profile>) => {
    setData((d) => (d.profile ? { ...d, profile: { ...d.profile, ...patch } } : d));
    const { error } = await supabase.from("profiles").update(patch).eq("user_id", userId!);
    if (error) onError(error.message);
  }, [userId, onError]);

  const toggleReview = useCallback(async (i: number) => {
    const cur = data.review?.done ?? [];
    const done = cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i];
    setData((d) => ({ ...d, review: { id: d.review?.id ?? "", week: weekStart(), done } }));
    const { error } = await supabase.from("reviews").upsert({ week: weekStart(), done }, { onConflict: "user_id,week" });
    if (error) onError(error.message);
  }, [data.review, onError]);

  return { data, loading, reload: load, create, update, remove, saveProfile, toggleReview };
}
export type Store = ReturnType<typeof useData>;
