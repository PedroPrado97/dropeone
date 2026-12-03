import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

/*
 * Server route that pushes items into the Notion databases of "Sinapse · Segundo cérebro".
 * The Notion token never reaches the browser. Only a signed-in user (optionally restricted
 * to OWNER_EMAIL) can call it.
 */
const NOTION_VERSION = "2022-06-28";
const DB = {
  task: process.env.NOTION_DB_TASKS || "42baf026bcb981ffa732d2842b218f4f",
  note: process.env.NOTION_DB_NOTES || "42baf026bcb981deb015c0b5292c231e",
  inbox: process.env.NOTION_DB_INBOX || "42baf026bcb981738c9dd6f7a9192dc9",
  event: process.env.NOTION_DB_AGENDA || "42baf026bcb981b0beb4f27e233869eb",
} as const;
type Kind = keyof typeof DB;
const LEVEL = ["", "1 · Capturada", "2 · Negrito", "3 · Destaque", "4 · Resumo"];
const SOURCES = ["Livro", "Artigo", "Reunião", "Curso", "Podcast", "Ideia"];

async function authorize(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const { data } = await sb.auth.getUser(token);
  const user = data.user;
  if (!user) return null;
  const owner = process.env.OWNER_EMAIL?.toLowerCase();
  if (owner && user.email?.toLowerCase() !== owner) return null;
  return user;
}

const title = (t: string) => ({ title: [{ text: { content: t.slice(0, 2000) } }] });
const paragraphs = (body: string) =>
  body.split(/\n{2,}/).filter(Boolean).slice(0, 90).map((p) => ({
    object: "block", type: "paragraph",
    paragraph: { rich_text: [{ type: "text", text: { content: p.slice(0, 2000) } }] },
  }));

export async function GET(req: Request) {
  if (!(await authorize(req))) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  return NextResponse.json({ configured: Boolean(process.env.NOTION_TOKEN) });
}

export async function POST(req: Request) {
  if (!(await authorize(req))) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  const token = process.env.NOTION_TOKEN;
  if (!token) return NextResponse.json({ error: "Notion ainda não conectado. Falta a chave da integração." }, { status: 501 });

  const b = await req.json().catch(() => null) as null | { kind: Kind; title: string; [k: string]: unknown };
  if (!b || !(b.kind in DB) || typeof b.title !== "string" || !b.title.trim())
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });

  let properties: Record<string, unknown> = {};
  let children: unknown[] = [];
  switch (b.kind) {
    case "task":
      properties = { Tarefa: title(b.title), Feita: { checkbox: Boolean(b.done) }, Hoje: { checkbox: Boolean(b.today) } };
      break;
    case "inbox":
      properties = { Captura: title(b.title) };
      break;
    case "note": {
      properties = { "Título": title(b.title) };
      const lvl = Number(b.level); if (LEVEL[lvl]) properties["Camada"] = { select: { name: LEVEL[lvl] } };
      if (typeof b.source === "string" && SOURCES.includes(b.source)) properties["Fonte"] = { select: { name: b.source } };
      if (typeof b.body === "string" && b.body.trim()) children = paragraphs(b.body);
      break;
    }
    case "event":
      properties = { Evento: title(b.title), "Repete todo ano": { checkbox: Boolean(b.yearly) } };
      if (typeof b.starts_at === "string") properties["Quando"] = { date: { start: b.starts_at } };
      if (typeof b.kindLabel === "string" && ["Reunião", "Lembrete", "Aniversário"].includes(b.kindLabel)) properties["Tipo"] = { select: { name: b.kindLabel } };
      break;
  }

  const r = await fetch("https://api.notion.com/v1/pages", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Notion-Version": NOTION_VERSION, "Content-Type": "application/json" },
    body: JSON.stringify({ parent: { database_id: DB[b.kind] }, properties, children }),
  });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    const msg = r.status === 404 ? "A integração não tem acesso à página Sinapse no Notion. Conecte-a pelo menu ••• da página." : j.message || "Erro no Notion";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
  const page = await r.json();
  return NextResponse.json({ ok: true, url: page.url });
}
