"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";
import { purgeAttachments, shrink } from "./attachments";
import { costLabel, type Health, type Pet, type PetLog, type PetRec, type PetTx, type Routine, type Slot } from "./pets";
import { brYmd } from "./petsched";

const BUCKET = "anexos";
type PetData = { pets: Pet[]; routines: Routine[]; logs: PetLog[]; health: Health[]; txs: PetTx[]; rec: PetRec[]; accountId: string | null };
const empty: PetData = { pets: [], routines: [], logs: [], health: [], txs: [], rec: [], accountId: null };
type Table = "pets" | "pet_routines" | "pet_health";
const KEY = { pets: "pets", pet_routines: "routines", pet_health: "health" } as const;
const n = <T extends object>(r: T): T => {
  const o = { ...r } as Record<string, unknown>;
  for (const k of ["weight", "amount"]) if (o[k] != null) o[k] = Number(o[k]);
  return o as T;
};

/** Tudo do Meus Pets: animais, rotinas, histórico, saúde e os gastos (que moram em Finanças). */
export function usePets(onError: (m: string) => void) {
  const [data, setData] = useState<PetData>(empty);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);

  const load = useCallback(async () => {
    const since = new Date(Date.now() - 120 * 86400_000).toISOString();
    const [p, r, l, h, t, rc, a] = await Promise.all([
      supabase.from("pets").select("*").order("created_at"),
      supabase.from("pet_routines").select("*").order("created_at"),
      supabase.from("pet_logs").select("*").gte("due_at", since).order("due_at", { ascending: false }),
      supabase.from("pet_health").select("*").order("date", { ascending: false, nullsFirst: false }),
      supabase.from("fin_transactions").select("id,amount,description,date,pet_id,pet_cat,created_at,kind,source").not("pet_cat", "is", null).order("date", { ascending: false }),
      supabase.from("fin_recurring").select("id,name,amount,day,pet_id,pet_cat,active,start_ym").not("pet_cat", "is", null),
      supabase.from("fin_accounts").select("id,kind,archived").order("created_at"),
    ]);
    // Banco ainda sem as tabelas novas: a tela explica em vez de quebrar.
    if (p.error && /does not exist|schema cache|pet/i.test(p.error.message)) { setMissing(true); setLoading(false); return; }
    const err = [p, r, l, h, t, rc].find((x) => x.error);
    if (err?.error) onError("Não consegui carregar seus pets: " + err.error.message);
    const pets = (p.data ?? []).map(n) as Pet[];
    const withPhoto = pets.filter((x) => x.photo_path);
    if (withPhoto.length) {
      const { data: s } = await supabase.storage.from(BUCKET).createSignedUrls(withPhoto.map((x) => x.photo_path!), 3600);
      withPhoto.forEach((x, i) => { x.photo_url = s?.[i]?.signedUrl ?? undefined; });
    }
    const accs = (a.data ?? []) as { id: string; kind: string; archived: boolean }[];
    const acc = accs.find((x) => !x.archived && x.kind === "corrente") ?? accs.find((x) => !x.archived);
    setData({
      pets, routines: (r.data ?? []) as Routine[], logs: (l.data ?? []) as PetLog[], health: (h.data ?? []).map(n) as Health[],
      txs: (t.data ?? []).map(n) as PetTx[], rec: (rc.data ?? []).map(n) as PetRec[], accountId: acc?.id ?? null,
    });
    setMissing(false); setLoading(false);
  }, [onError]);
  useEffect(() => { load(); }, [load]);

  const create = useCallback(async <T extends Table>(table: T, row: Record<string, unknown>) => {
    const { data: c, error } = await supabase.from(table).insert(row as never).select().single();
    if (error) { onError(error.message); return null; }
    setData((d) => ({ ...d, [KEY[table]]: [...(d[KEY[table]] as unknown[]), n(c)] }));
    return c as { id: string } & Record<string, unknown>;
  }, [onError]);

  const update = useCallback(async (table: Table, id: string, patch: Record<string, unknown>) => {
    let prev: PetData | null = null;
    setData((d) => { prev = d; return { ...d, [KEY[table]]: (d[KEY[table]] as { id: string }[]).map((x) => (x.id === id ? { ...x, ...patch } : x)) }; });
    const { error } = await supabase.from(table).update(patch as never).eq("id", id);
    if (error) { onError(error.message); if (prev) setData(prev); return false; }
    return true;
  }, [onError]);

  const remove = useCallback(async (table: Table, id: string) => {
    let prev: PetData | null = null;
    setData((d) => { prev = d; return { ...d, [KEY[table]]: (d[KEY[table]] as { id: string }[]).filter((x) => x.id !== id) }; });
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) { onError(error.message); if (prev) setData(prev); return false; }
    purgeAttachments(table, id);
    return true;
  }, [onError]);

  /** Apaga o pet e tudo dele (rotinas, histórico, saúde, foto e documentos). Os gastos ficam em Finanças, sem o pet. */
  const removePet = useCallback(async (pet: Pet) => {
    const docs = data.health.filter((h) => h.pet_id === pet.id).map((h) => h.id);
    for (const id of docs) await purgeAttachments("pet_health", id);
    if (pet.photo_path) await supabase.storage.from(BUCKET).remove([pet.photo_path]);
    const ok = await remove("pets", pet.id);
    if (ok) setData((d) => ({
      ...d, routines: d.routines.filter((r) => r.pet_id !== pet.id), logs: d.logs.filter((l) => l.pet_id !== pet.id),
      health: d.health.filter((h) => h.pet_id !== pet.id), txs: d.txs.map((t) => (t.pet_id === pet.id ? { ...t, pet_id: null } : t)),
      rec: d.rec.map((t) => (t.pet_id === pet.id ? { ...t, pet_id: null } : t)),
    }));
    return ok;
  }, [data.health, remove]);

  /** Troca a foto do pet (encolhe fotos grandes do celular). */
  const setPhoto = useCallback(async (pet: Pet, raw: File) => {
    if (!raw.type.startsWith("image/")) { onError("Escolha uma imagem."); return; }
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const file = await shrink(raw);
    if (file.size > 10 * 1024 * 1024) { onError("A foto é maior que 10 MB."); return; }
    const ext = (file.name.match(/\.(\w+)$/)?.[1] ?? "jpg").toLowerCase();
    const path = `${u.user.id}/pets/${pet.id}/${crypto.randomUUID()}.${ext}`;
    const up = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) { onError("Não consegui enviar a foto: " + up.error.message); return; }
    const { error } = await supabase.from("pets").update({ photo_path: path }).eq("id", pet.id);
    if (error) { await supabase.storage.from(BUCKET).remove([path]); onError(error.message); return; }
    if (pet.photo_path) await supabase.storage.from(BUCKET).remove([pet.photo_path]);
    const { data: s } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
    setData((d) => ({ ...d, pets: d.pets.map((x) => (x.id === pet.id ? { ...x, photo_path: path, photo_url: s?.signedUrl } : x)) }));
  }, [onError]);

  /** Marca um cuidado como feito / pulado / adiado (15 min) — ou desfaz. */
  const mark = useCallback(async (slot: Slot, status: "done" | "skipped" | "snoozed" | null) => {
    const due_at = slot.at.toISOString();
    if (!status) {
      if (!slot.log) return;
      setData((d) => ({ ...d, logs: d.logs.filter((l) => l.id !== slot.log!.id) }));
      const { error } = await supabase.from("pet_logs").delete().eq("id", slot.log.id);
      if (error) { onError(error.message); load(); }
      return;
    }
    const row = { routine_id: slot.r.id, pet_id: slot.r.pet_id, due_at, status, snooze_until: status === "snoozed" ? new Date(Date.now() + 15 * 60_000).toISOString() : null, done_at: new Date().toISOString() };
    const { data: saved, error } = await supabase.from("pet_logs").upsert(row, { onConflict: "routine_id,due_at" }).select().single();
    if (error) { onError(error.message); return; }
    setData((d) => ({ ...d, logs: [saved as PetLog, ...d.logs.filter((l) => !(l.routine_id === slot.r.id && new Date(l.due_at).getTime() === slot.at.getTime()))] }));
  }, [onError, load]);

  /** Gasto com pet = lançamento em Finanças (categoria Pets) marcado com o animal. Pode virar gasto fixo do mês. */
  const addExpense = useCallback(async (e: { pet: Pet | null; cat: string; amount: number; date: string; description: string; monthly: boolean }) => {
    const desc = (e.description.trim() || costLabel(e.cat)) + (e.pet ? ` · ${e.pet.name}` : "");
    const { data: tx, error } = await supabase.from("fin_transactions").insert({
      kind: "expense", amount: Math.round(e.amount * 100) / 100, description: desc.slice(0, 120), category: "Pets", date: e.date,
      account_id: data.accountId, pet_id: e.pet?.id ?? null, pet_cat: e.cat,
    }).select("id,amount,description,date,pet_id,pet_cat,created_at,kind,source").single();
    if (error) { onError("Não consegui salvar o gasto: " + error.message); return null; }
    setData((d) => ({ ...d, txs: [n(tx) as PetTx, ...d.txs].sort((a, b) => b.date.localeCompare(a.date)) }));
    if (e.monthly) {
      // A compra deste mês já foi lançada: a previsão começa no mês que vem.
      const [y, m, dd] = e.date.split("-").map(Number);
      const nx = new Date(y, m, 1);
      const start_ym = `${nx.getFullYear()}-${String(nx.getMonth() + 1).padStart(2, "0")}`;
      const { data: rc, error: er } = await supabase.from("fin_recurring").insert({
        kind: "bill", name: desc.slice(0, 80), amount: Math.round(e.amount * 100) / 100, day: dd, category: "Pets", account_id: data.accountId,
        active: true, start_ym, pet_id: e.pet?.id ?? null, pet_cat: e.cat,
      }).select("id,name,amount,day,pet_id,pet_cat,active,start_ym").single();
      if (er) onError("O gasto foi salvo, mas não consegui colocar na previsão: " + er.message);
      else setData((d) => ({ ...d, rec: [...d.rec, n(rc) as PetRec] }));
    }
    return tx;
  }, [data.accountId, onError]);

  const removeExpense = useCallback(async (id: string) => {
    setData((d) => ({ ...d, txs: d.txs.filter((t) => t.id !== id) }));
    const { error } = await supabase.from("fin_transactions").delete().eq("id", id);
    if (error) { onError(error.message); load(); } else purgeAttachments("fin_transactions", id);
  }, [onError, load]);

  const stopForecast = useCallback(async (id: string) => {
    setData((d) => ({ ...d, rec: d.rec.filter((t) => t.id !== id) }));
    const { error } = await supabase.from("fin_recurring").delete().eq("id", id);
    if (error) { onError(error.message); load(); }
  }, [onError, load]);

  /** Cria um compromisso na Agenda (avisa no celular pelo sistema de lembretes que já existe). */
  const remindOn = useCallback(async (title: string, ymd: string, h = "09:00") => {
    const { error } = await supabase.from("events").insert({ title: title.slice(0, 200), starts_at: new Date(`${ymd}T${h}:00-03:00`).toISOString(), kind: "reminder", yearly: false });
    if (error) { onError(error.message); return false; }
    return true;
  }, [onError]);

  return { data, loading, missing, reload: load, create, update, remove, removePet, setPhoto, mark, addExpense, removeExpense, stopForecast, remindOn, today: brYmd(new Date()) };
}
export type PetStore = ReturnType<typeof usePets>;
