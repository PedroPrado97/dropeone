import { generateText, jsonSchema, stepCountIs, tool } from "ai";
import { createClient } from "@supabase/supabase-js";
import { catsFor, type Account, type Tx } from "@/lib/finance";
import type { Debt, PlanGoal, Recurring } from "@/lib/plan";
import { dropinhoSystem, lifeSummary, ymd } from "@/lib/dropinhoIA";

/** Conversa com o Dropinho usando IA de verdade (Vercel AI Gateway). Lê os dados da pessoa (com a chave dela, então
 * só enxerga o que é dela) e pode criar tarefas, compromissos, notas e lançamentos. Mesmo limite diário dos agentes. */
const MODEL = process.env.DROPINHO_MODEL || process.env.AI_GATEWAY_MODEL || "anthropic/claude-haiku-5.5";
const DAILY = Number(process.env.AGENTES_DAILY_LIMIT || 20);

type Msg = { role: "user" | "assistant"; content: string };
const fail = (error: string, status: number) => Response.json({ error }, { status });
const MONEY = ["amount", "initial_balance", "target", "saved", "balance", "installment", "rate", "monthly"];
const num = <T,>(rows: unknown[] | null) => (rows ?? []).map((r) => { const o = { ...(r as Record<string, unknown>) }; for (const k of MONEY) if (o[k] != null) o[k] = Number(o[k]); return o; }) as T[];

export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return fail("Preciso que você entre de novo na sua conta.", 401);
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false },
  });
  const { data: u } = await sb.auth.getUser(token);
  if (!u.user) return fail("Preciso que você entre de novo na sua conta.", 401);

  let body: { messages?: Msg[]; local?: string; tz?: string };
  try { body = await req.json(); } catch { return fail("Não entendi a mensagem.", 400); }
  const messages = (body.messages ?? [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-16).map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  if (!messages.length || messages[messages.length - 1].role !== "user") return fail("Não entendi a mensagem.", 400);

  // Fuso e "agora" da pessoa (o servidor roda em UTC).
  let tz = String(body.tz || "America/Sao_Paulo");
  try { new Intl.DateTimeFormat("pt-BR", { timeZone: tz }); } catch { tz = "America/Sao_Paulo"; }
  const localStr = /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(String(body.local)) ? String(body.local).slice(0, 16) : null;
  const now = localStr ? new Date(localStr) : new Date(new Date().toLocaleString("en-US", { timeZone: tz }));
  const offset = offsetOf(tz, new Date());

  const { data: used, error: limErr } = await sb.rpc("ai_bump", { lim: DAILY });
  if (limErr) { console.error("dropinho limite", limErr.message); return fail("Não consegui falar com o banco agora.", 503); }
  if (used === -1) return Response.json({ limit: true, left: 0 });

  const year = now.getFullYear();
  const q = await Promise.all([
    sb.from("profiles").select("*").maybeSingle(),
    sb.from("tasks").select("title,done,due,today,priority,repeat,project_id,created_at").order("created_at", { ascending: false }).limit(200),
    sb.from("events").select("title,starts_at,kind,yearly").order("starts_at").limit(300),
    sb.from("projects").select("id,name,status,progress,due,area_id").order("updated_at", { ascending: false }).limit(60),
    sb.from("areas").select("id,name,kind,archived"),
    sb.from("notes").select("title,body,updated_at").order("updated_at", { ascending: false }).limit(25),
    sb.from("inbox").select("content,created_at").order("created_at", { ascending: false }).limit(15),
    sb.from("fin_accounts").select("*"),
    sb.from("fin_transactions").select("*").order("date", { ascending: false }).order("created_at", { ascending: false }).limit(600),
    sb.from("fin_recurring").select("*"),
    sb.from("fin_debts").select("*"),
    sb.from("fin_goals").select("*"),
    sb.from("fin_boxes").select("*"),
    sb.from("fin_box_moves").select("box_id,amount,from_balance"),
    sb.from("cal_years").select("data").eq("year", year).maybeSingle(),
  ]);
  const [prof, tasks, events, projects, areas, notes, inbox, acc, txs, rec, debts, goals, boxes, moves, cal] = q;
  const accounts = num<Account>(acc.data);
  const summary = lifeSummary({
    profile: prof.data, tasks: tasks.data ?? [], events: events.data ?? [], projects: projects.data ?? [], areas: areas.data ?? [],
    notes: notes.data ?? [], inbox: inbox.data ?? [], accounts, txs: num<Tx>(txs.data), recurring: num<Recurring>(rec.data),
    debts: num<Debt>(debts.data), goals: num<PlanGoal>(goals.data), boxes: boxes.data ?? [],
    boxMoves: num<{ box_id: string; amount: number; from_balance: boolean }>(moves.data), cal: (cal.data?.data as never) ?? null,
  }, now, tz);
  const nowLabel = now.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) + `, ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  // O que o Dropinho criou nesta resposta (a tela mostra e recarrega).
  const made: { kind: string; label: string }[] = [];
  const ok = (kind: string, label: string, error: { message: string } | null) => {
    if (error) return { ok: false, erro: error.message };
    made.push({ kind, label }); return { ok: true };
  };
  const mainAcc = accounts.find((a) => !a.archived && a.kind === "corrente") ?? accounts.find((a) => !a.archived);
  const tools = {
    criar_tarefa: tool({
      description: "Cria uma tarefa na lista de Tarefas.",
      inputSchema: jsonSchema<{ titulo: string; prazo?: string; prioridade_alta?: boolean }>({ type: "object", properties: {
        titulo: { type: "string" }, prazo: { type: "string", description: "AAAA-MM-DD, opcional" }, prioridade_alta: { type: "boolean" } }, required: ["titulo"] }),
      execute: async ({ titulo, prazo, prioridade_alta }) => {
        const due = prazo && /^\d{4}-\d\d-\d\d$/.test(prazo) ? prazo : null;
        const { error } = await sb.from("tasks").insert({ title: titulo.slice(0, 200), due, today: due === ymd(now), priority: prioridade_alta ? 3 : 0 });
        return ok("tarefa", titulo, error);
      },
    }),
    criar_compromisso: tool({
      description: "Cria um compromisso (com dia e hora) em Calendário > Compromissos. Aniversários se repetem todo ano.",
      inputSchema: jsonSchema<{ titulo: string; data: string; hora?: string; tipo?: "meeting" | "reminder" | "birthday" }>({ type: "object", properties: {
        titulo: { type: "string" }, data: { type: "string", description: "AAAA-MM-DD" }, hora: { type: "string", description: "HH:MM no horário da pessoa; sem hora = 09:00" },
        tipo: { type: "string", enum: ["meeting", "reminder", "birthday"], description: "meeting=reunião/compromisso, reminder=lembrete, birthday=aniversário" } }, required: ["titulo", "data"] }),
      execute: async ({ titulo, data, hora, tipo }) => {
        if (!/^\d{4}-\d\d-\d\d$/.test(data)) return { ok: false, erro: "data inválida" };
        const h = hora && /^\d\d:\d\d$/.test(hora) ? hora : "09:00";
        const starts_at = new Date(`${data}T${h}:00${offset}`).toISOString();
        const kind = tipo ?? "meeting";
        const { error } = await sb.from("events").insert({ title: titulo.slice(0, 200), starts_at, kind, yearly: kind === "birthday" });
        return ok("compromisso", `${titulo} (${data.split("-").reverse().join("/")} ${h})`, error);
      },
    }),
    criar_nota: tool({
      description: "Salva uma nota em Notas (ideias, resumos, listas, textos que a pessoa quer guardar).",
      inputSchema: jsonSchema<{ titulo: string; texto: string }>({ type: "object", properties: { titulo: { type: "string" }, texto: { type: "string" } }, required: ["titulo", "texto"] }),
      execute: async ({ titulo, texto }) => ok("nota", titulo, (await sb.from("notes").insert({ title: titulo.slice(0, 200), body: texto.slice(0, 20000) })).error),
    }),
    lancar_financa: tool({
      description: "Lança um gasto ou uma receita em Finanças.",
      inputSchema: jsonSchema<{ tipo: "expense" | "income"; valor: number; descricao: string; categoria: string; data?: string }>({ type: "object", properties: {
        tipo: { type: "string", enum: ["expense", "income"] }, valor: { type: "number" }, descricao: { type: "string" },
        categoria: { type: "string", description: `Gastos: ${catsFor("expense").join(", ")}. Receitas: ${catsFor("income").join(", ")}.` },
        data: { type: "string", description: "AAAA-MM-DD; padrão hoje" } }, required: ["tipo", "valor", "descricao", "categoria"] }),
      execute: async ({ tipo, valor, descricao, categoria, data }) => {
        if (!(valor > 0)) return { ok: false, erro: "valor inválido" };
        const cats = catsFor(tipo);
        const category = cats.includes(categoria) ? categoria : tipo === "income" ? "Outras receitas" : "Outros";
        const date = data && /^\d{4}-\d\d-\d\d$/.test(data) ? data : ymd(now);
        const { error } = await sb.from("fin_transactions").insert({ kind: tipo, amount: Math.round(valor * 100) / 100, description: descricao.slice(0, 120), category, date, account_id: mainAcc?.id ?? null });
        return ok("financa", `${tipo === "income" ? "Receita" : "Gasto"} de R$ ${valor.toFixed(2).replace(".", ",")} (${descricao})`, error);
      },
    }),
    guardar_na_caixa: tool({
      description: "Guarda um texto na Caixa de entrada para a pessoa organizar depois.",
      inputSchema: jsonSchema<{ texto: string }>({ type: "object", properties: { texto: { type: "string" } }, required: ["texto"] }),
      execute: async ({ texto }) => ok("caixa", texto.slice(0, 60), (await sb.from("inbox").insert({ content: texto.slice(0, 4000) })).error),
    }),
  };

  try {
    const { text } = await generateText({
      model: MODEL, instructions: dropinhoSystem(summary, nowLabel), messages, tools, stopWhen: stepCountIs(5), maxOutputTokens: 1200,
      providerOptions: { gateway: { user: u.user.id, tags: ["dropinho"] } },
    });
    return Response.json({ text: text || (made.length ? "Prontinho! ✅" : "Hmm, me perdi aqui. Pode repetir?"), made, left: Math.max(0, DAILY - Number(used)) });
  } catch (e) {
    console.error("dropinho ia", e);
    return Response.json({ error: "A IA não respondeu agora.", made }, { status: 502 });
  }
}

/** "-03:00" etc. para um fuso. */
function offsetOf(tz: string, d: Date) {
  const s = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "longOffset" }).formatToParts(d).find((p) => p.type === "timeZoneName")?.value ?? "GMT-03:00";
  const m = s.match(/GMT([+-]\d\d):?(\d\d)?/);
  return m ? `${m[1]}:${m[2] ?? "00"}` : "+00:00";
}
