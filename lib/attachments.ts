"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";
import { t } from "./i18n";

/** Things that can hold pictures. Matches the check constraint on public.attachments. */
export type OwnerTable = "notes" | "projects" | "tasks" | "inbox" | "events" | "fin_transactions" | "fin_goals" | "pets" | "pet_health";
export type Attachment = { id: string; owner_table: OwnerTable; owner_id: string; path: string; name: string; mime: string; size: number; created_at: string; url?: string };

const BUCKET = "anexos";
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_SIDE = 2000;

// Tiny pub/sub so paperclip counts elsewhere on the screen refresh after an upload or delete.
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((f) => f());

/** Shrinks big photos (phone cameras make 5–10 MB files) to a sharp JPEG of at most 2000px. */
export async function shrink(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 600 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.85));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch { return file; }
}

/** Attaches one ready file (e.g. a PDF made by the site) to an item, outside the picture box. */
export async function attachFile(table: OwnerTable, ownerId: string, file: File): Promise<string | null> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return t("Entre de novo para salvar.");
  if (file.size > MAX_BYTES) return t("O arquivo passou de 10 MB.");
  const ext = (file.name.match(/\.(\w+)$/)?.[1] ?? "pdf").toLowerCase();
  const path = `${u.user.id}/${table}/${ownerId}/${crypto.randomUUID()}.${ext}`;
  const up = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (up.error) return up.error.message;
  const ins = await supabase.from("attachments").insert({ owner_table: table, owner_id: ownerId, path, name: file.name, mime: file.type, size: file.size });
  if (ins.error) { await supabase.storage.from(BUCKET).remove([path]); return ins.error.message; }
  changed();
  return null;
}

/** Pictures attached to one item: list (with temporary private links), upload and delete. */
export function useAttachments(table: OwnerTable, ownerId: string, onError: (m: string) => void, docs = false) {
  const [items, setItems] = useState<Attachment[]>([]);
  const [busy, setBusy] = useState(0);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("attachments").select("*").eq("owner_table", table).eq("owner_id", ownerId).order("created_at");
    if (error) { onError(t("Não consegui abrir os anexos: ") + error.message); return; }
    const rows = (data ?? []) as Attachment[];
    if (rows.length) {
      // The bucket is private: each picture gets a link that only works for an hour.
      const { data: signed } = await supabase.storage.from(BUCKET).createSignedUrls(rows.map((r) => r.path), 3600);
      rows.forEach((r, i) => { r.url = signed?.[i]?.signedUrl ?? undefined; });
    }
    setItems(rows);
  }, [table, ownerId, onError]);
  useEffect(() => { load(); }, [load]);

  const upload = useCallback(async (files: File[]) => {
    const imgs = files.filter((f) => f.type.startsWith("image/") || (docs && f.type === "application/pdf"));
    if (imgs.length < files.length) onError(docs ? t("Só dá para anexar imagens ou PDF.") : t("Só dá para anexar imagens."));
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    setBusy((b) => b + imgs.length);
    for (const raw of imgs) {
      try {
        const file = await shrink(raw);
        if (file.size > MAX_BYTES) { onError(`${raw.name} é maior que 10 MB.`); continue; }
        const ext = (file.name.match(/\.(\w+)$/)?.[1] ?? file.type.split("/")[1] ?? "img").toLowerCase();
        const path = `${u.user.id}/${table}/${ownerId}/${crypto.randomUUID()}.${ext}`;
        const up = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
        if (up.error) { onError(t("Não consegui enviar a imagem: ") + up.error.message); continue; }
        const ins = await supabase.from("attachments").insert({ owner_table: table, owner_id: ownerId, path, name: raw.name || "imagem", mime: file.type, size: file.size });
        if (ins.error) { await supabase.storage.from(BUCKET).remove([path]); onError(ins.error.message); }
      } finally { setBusy((b) => b - 1); }
    }
    await load(); changed();
  }, [table, ownerId, onError, load, docs]);

  const remove = useCallback(async (a: Attachment) => {
    setItems((l) => l.filter((x) => x.id !== a.id));
    const st = await supabase.storage.from(BUCKET).remove([a.path]);
    const { error } = await supabase.from("attachments").delete().eq("id", a.id);
    if (error || st.error) { onError(t("Não consegui apagar a imagem.")); load(); }
    changed();
  }, [onError, load]);

  return { items, busy: busy > 0, upload, remove };
}

/** How many pictures each item of a table has, for the little paperclip badges. */
export function useAttachmentCounts(table: OwnerTable) {
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    const load = async () => {
      const { data } = await supabase.from("attachments").select("owner_id").eq("owner_table", table);
      const c: Record<string, number> = {};
      for (const r of data ?? []) c[r.owner_id] = (c[r.owner_id] ?? 0) + 1;
      setCounts(c);
    };
    load(); listeners.add(load);
    return () => { listeners.delete(load); };
  }, [table]);
  return counts;
}

const OWNERS: string[] = ["notes", "projects", "tasks", "inbox", "events", "fin_transactions", "fin_goals", "pets", "pet_health"];
/** When an item is deleted, its pictures go too (files and records). */
export async function purgeAttachments(table: string, ownerId: string) {
  if (!OWNERS.includes(table)) return;
  const { data } = await supabase.from("attachments").select("id,path").eq("owner_table", table).eq("owner_id", ownerId);
  if (!data?.length) return;
  await supabase.storage.from(BUCKET).remove(data.map((r) => r.path));
  await supabase.from("attachments").delete().in("id", data.map((r) => r.id));
  changed();
}
