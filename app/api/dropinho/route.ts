import { jsonSchema, stepCountIs, tool } from "ai";
import { aiConf, langRule, runAI } from "@/lib/ia";
import { createClient } from "@supabase/supabase-js";
import { catsFor, type Account, type Tx } from "@/lib/finance";
import type { Debt, PlanGoal, Recurring } from "@/lib/plan";
import { dropinhoSystem, lifeSummary, ymd } from "@/lib/dropinhoIA";
import { CARE, HEALTH, PET_COSTS, SPECIES, agenda, costLabel, findPet, type Health, type Pet, type PetLog, type PetRec, type PetTx, type Routine } from "@/lib/pets";
import { brYmd, cleanTimes } from "@/lib/petsched";

/** Conversa com o Dropinho usando IA de verdade (Vercel AI Gateway). Lê os dados da pessoa (com a chave dela, então
 * só enxerga o que é dela) e pode criar tarefas, compromissos, notas e lançamentos. Mesmo limite diário dos agentes. */

type Msg = { role: "user" | "assistant"; content: string };
const fail = (error: string, status: number) => Response.json({ error }, { status });
const MONEY = ["amount", "initial_balance", "target", "saved", "balance", "installment", "rate", "monthly", "weight"];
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

  // Limite do dia e configuração da IA primeiro (rápido, fica guardado), depois os dados todos de uma vez.
  const conf = await aiConf(req, token);
  const DAILY = conf.daily;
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
    sb.from("pets").select("*").order("created_at"),
    sb.from("pet_routines").select("*"),
    sb.from("pet_logs").select("*").gte("due_at", new Date(Date.now() - 4 * 86400_000).toISOString()),
    sb.from("pet_health").select("*").order("date", { ascending: false, nullsFirst: false }).limit(200),
    sb.from("fin_transactions").select("id,amount,description,date,pet_id,pet_cat,created_at,kind,source").not("pet_cat", "is", null).order("date", { ascending: false }).limit(300),
    sb.from("fin_recurring").select("id,name,amount,day,pet_id,pet_cat,active,start_ym").not("pet_cat", "is", null),
  ]);
  const [prof, tasks, events, projects, areas, notes, inbox, acc, txs, rec, debts, goals, boxes, moves, cal, pp, pr, pl, ph, pt, prc] = q;
  // Meus Pets (se as tabelas ainda não existem, pp.error vem preenchido e a parte de pets fica de fora).
  const pets = { pets: num<Pet>(pp.data), routines: (pr.data ?? []) as Routine[], logs: (pl.data ?? []) as PetLog[], health: num<Health>(ph.data), txs: num<PetTx>(pt.data), rec: num<PetRec>(prc.data) };
  const accounts = num<Account>(acc.data);
  const summary = lifeSummary({
    profile: prof.data, tasks: tasks.data ?? [], events: events.data ?? [], projects: projects.data ?? [], areas: areas.data ?? [],
    notes: notes.data ?? [], inbox: inbox.data ?? [], accounts, txs: num<Tx>(txs.data), recurring: num<Recurring>(rec.data),
    debts: num<Debt>(debts.data), goals: num<PlanGoal>(goals.data), boxes: boxes.data ?? [],
    boxMoves: num<{ box_id: string; amount: number; from_balance: boolean }>(moves.data), cal: (cal.data?.data as never) ?? null,
    pets: pp.error ? undefined : pets,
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
      description: "Lança um gasto ou uma receita em Finanças. Para gastos com pets use lancar_gasto_pet.",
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


  // ---------- Meus Pets ----------
  const petOrAsk = (nome?: string) => {
    if (pp.error) return { erro: "O Meus Pets ainda não está ativo nesta conta." };
    if (!pets.pets.length) return { erro: "Nenhum pet cadastrado. Ofereça cadastrar." };
    const p = findPet(pets.pets, nome);
    return p ? { p } : { erro: `Não sei qual pet. Pets cadastrados: ${pets.pets.map((x) => x.name).join(", ")}. Pergunte qual.` };
  };
  const petTools = {
    cadastrar_pet: tool({
      description: "Cadastra um animal de estimação em Meus Pets.",
      inputSchema: jsonSchema<{ nome: string; especie: string; especie_outra?: string; raca?: string; sexo?: "macho" | "femea"; nascimento?: string; peso_kg?: number }>({ type: "object", properties: {
        nome: { type: "string" }, especie: { type: "string", enum: SPECIES.map((x) => x[0]) }, especie_outra: { type: "string", description: "se especie=outro" },
        raca: { type: "string" }, sexo: { type: "string", enum: ["macho", "femea"] }, nascimento: { type: "string", description: "AAAA-MM-DD, se souber" }, peso_kg: { type: "number" } }, required: ["nome", "especie"] }),
      execute: async ({ nome, especie, especie_outra, raca, sexo, nascimento, peso_kg }) => {
        if (pp.error) return { ok: false, erro: "O Meus Pets ainda não está ativo nesta conta." };
        const row = { name: nome.slice(0, 60), species: SPECIES.some((x) => x[0] === especie) ? especie : "outro", species_other: especie === "outro" ? especie_outra ?? null : null,
          breed: raca ?? null, sex: sexo ?? null, birth: nascimento && /^\d{4}-\d\d-\d\d$/.test(nascimento) ? nascimento : null, weight: peso_kg && peso_kg > 0 ? peso_kg : null };
        const { data, error } = await sb.from("pets").insert(row).select().single();
        if (!error && data) pets.pets.push(data as Pet);
        return ok("pet", `${nome} cadastrado em Meus Pets`, error);
      },
    }),
    criar_cuidado_pet: tool({
      description: "Cria um cuidado na rotina de um pet (alimentação, água, passeio, remédio...) com lembrete no celular. Vários horários no mesmo dia = um cuidado só com vários horários.",
      inputSchema: jsonSchema<{ pet?: string; categoria: string; titulo: string; horarios: string[]; repeticao: "once" | "daily" | "weekly" | "monthly" | "every"; dias_semana?: number[]; a_cada_dias?: number; inicio?: string; observacoes?: string }>({ type: "object", properties: {
        pet: { type: "string", description: "nome do pet" }, categoria: { type: "string", enum: CARE.map((c) => c[0]) }, titulo: { type: "string", description: "ex.: Refeição, Passeio, Vermífugo" },
        horarios: { type: "array", items: { type: "string" }, description: "HH:MM (Brasília)" },
        repeticao: { type: "string", enum: ["once", "daily", "weekly", "monthly", "every"], description: "once=uma vez, daily=todo dia, weekly=dias da semana, monthly=todo mês no mesmo dia, every=a cada X dias" },
        dias_semana: { type: "array", items: { type: "number" }, description: "0=domingo … 6=sábado (se weekly)" }, a_cada_dias: { type: "number" },
        inicio: { type: "string", description: "AAAA-MM-DD; padrão hoje" }, observacoes: { type: "string" } }, required: ["categoria", "titulo", "horarios", "repeticao"] }),
      execute: async (a) => {
        const r = petOrAsk(a.pet); if (!("p" in r) || !r.p) return { ok: false, ...r };
        const times = cleanTimes(a.horarios);
        if (!times.length) return { ok: false, erro: "horários inválidos" };
        const start = a.inicio && /^\d{4}-\d\d-\d\d$/.test(a.inicio) ? a.inicio : brYmd(new Date());
        const row = { pet_id: r.p.id, category: CARE.some((c) => c[0] === a.categoria) ? a.categoria : "outro", title: a.titulo.slice(0, 80), start_date: start, times, repeat: a.repeticao,
          weekdays: a.repeticao === "weekly" ? (a.dias_semana ?? []).filter((x) => x >= 0 && x <= 6) : [], every_days: a.repeticao === "every" ? Math.max(1, Math.min(365, Math.round(a.a_cada_dias ?? 1))) : null,
          notes: a.observacoes ?? null, notify: true };
        const { error } = await sb.from("pet_routines").insert(row);
        return ok("pet_cuidado", `${a.titulo} de ${r.p.name} (${times.join(" e ")})`, error);
      },
    }),
    lancar_gasto_pet: tool({
      description: "Lança um gasto com pet. Vai para Finanças (categoria Pets) ligado ao animal. Pode também virar gasto fixo mensal (previsão) e criar lembrete de reposição.",
      inputSchema: jsonSchema<{ pet?: string; valor: number; categoria: string; descricao?: string; data?: string; repete_todo_mes?: boolean; dura_dias?: number }>({ type: "object", properties: {
        pet: { type: "string", description: "nome do pet; vazio = todos os pets" }, valor: { type: "number" }, categoria: { type: "string", enum: PET_COSTS.map((c) => c[0]) },
        descricao: { type: "string" }, data: { type: "string", description: "AAAA-MM-DD; padrão hoje" },
        repete_todo_mes: { type: "boolean", description: "só se a pessoa confirmou que é recorrente" }, dura_dias: { type: "number", description: "só se a pessoa quer lembrete de reposição" } }, required: ["valor", "categoria"] }),
      execute: async (a) => {
        if (pp.error) return { ok: false, erro: "O Meus Pets ainda não está ativo nesta conta." };
        if (!(a.valor > 0)) return { ok: false, erro: "valor inválido" };
        const p = a.pet ? findPet(pets.pets, a.pet) : pets.pets.length === 1 ? pets.pets[0] : null;
        if (a.pet && !p) return { ok: false, erro: `Pet não encontrado. Pets: ${pets.pets.map((x) => x.name).join(", ")}` };
        const cat = PET_COSTS.some((c) => c[0] === a.categoria) ? a.categoria : "outros";
        const date = a.data && /^\d{4}-\d\d-\d\d$/.test(a.data) ? a.data : ymd(now);
        const desc = ((a.descricao?.trim() || costLabel(cat)) + (p ? ` · ${p.name}` : "")).slice(0, 120);
        const amount = Math.round(a.valor * 100) / 100;
        const { error } = await sb.from("fin_transactions").insert({ kind: "expense", amount, description: desc, category: "Pets", date, account_id: mainAcc?.id ?? null, pet_id: p?.id ?? null, pet_cat: cat });
        const res = ok("financa", `Gasto de R$ ${a.valor.toFixed(2).replace(".", ",")} (${desc})`, error);
        if (error) return res;
        if (a.repete_todo_mes) {
          const [y, m, d] = date.split("-").map(Number); const nx = new Date(y, m, 1);
          const e2 = (await sb.from("fin_recurring").insert({ kind: "bill", name: desc.slice(0, 80), amount, day: d, category: "Pets", account_id: mainAcc?.id ?? null, active: true,
            start_ym: `${nx.getFullYear()}-${String(nx.getMonth() + 1).padStart(2, "0")}`, pet_id: p?.id ?? null, pet_cat: cat })).error;
          ok("financa", `Previsão mensal: ${desc}`, e2);
        }
        if (a.dura_dias && a.dura_dias > 0 && p) {
          const t = new Date(`${date}T12:00:00Z`); t.setUTCDate(t.getUTCDate() + Math.max(1, Math.round(a.dura_dias) - 3));
          const e3 = (await sb.from("pet_routines").insert({ pet_id: p.id, category: cat === "alimentacao" ? "alimentacao" : "outro", title: `Repor: ${(a.descricao?.trim() || costLabel(cat)).slice(0, 60)}`,
            start_date: t.toISOString().slice(0, 10), times: ["09:00"], repeat: "once", notify: true })).error;
          ok("pet_cuidado", `Lembrete de repor em ${t.toISOString().slice(0, 10).split("-").reverse().join("/")}`, e3);
        }
        return res;
      },
    }),
    registrar_saude_pet: tool({
      description: "Registra na carteira de saúde do pet: vacina, consulta, medicamento (o que o veterinário passou), vermífugo, antipulgas, exame, alergia, peso ou observação. Próxima dose/retorno opcional.",
      inputSchema: jsonSchema<{ pet?: string; tipo: string; titulo: string; data?: string; proxima_data?: string; peso_kg?: number; observacoes?: string }>({ type: "object", properties: {
        pet: { type: "string" }, tipo: { type: "string", enum: HEALTH.map((h) => h[0]) }, titulo: { type: "string" }, data: { type: "string", description: "AAAA-MM-DD" },
        proxima_data: { type: "string", description: "AAAA-MM-DD da próxima dose/retorno" }, peso_kg: { type: "number" }, observacoes: { type: "string" } }, required: ["tipo", "titulo"] }),
      execute: async (a) => {
        const r = petOrAsk(a.pet); if (!("p" in r) || !r.p) return { ok: false, ...r };
        const dt = (s?: string) => (s && /^\d{4}-\d\d-\d\d$/.test(s) ? s : null);
        const { error } = await sb.from("pet_health").insert({ pet_id: r.p.id, kind: HEALTH.some((h) => h[0] === a.tipo) ? a.tipo : "obs", title: a.titulo.slice(0, 120),
          date: dt(a.data) ?? ymd(now), next_date: dt(a.proxima_data), weight: a.tipo === "peso" && a.peso_kg ? a.peso_kg : null, notes: a.observacoes ?? null });
        if (!error && a.tipo === "peso" && a.peso_kg) await sb.from("pets").update({ weight: a.peso_kg }).eq("id", r.p.id);
        return ok("pet_saude", `${a.titulo} na carteira de ${r.p.name}`, error);
      },
    }),
    marcar_cuidado_feito: tool({
      description: "Marca como feito um cuidado de HOJE de um pet (ex.: 'já dei a ração do Thor').",
      inputSchema: jsonSchema<{ pet?: string; cuidado: string; horario?: string }>({ type: "object", properties: {
        pet: { type: "string" }, cuidado: { type: "string", description: "nome ou categoria do cuidado" }, horario: { type: "string", description: "HH:MM, se houver vários" } }, required: ["cuidado"] }),
      execute: async (a) => {
        const r = petOrAsk(a.pet); if (!("p" in r) || !r.p) return { ok: false, ...r };
        const pid = r.p.id;
        const today = brYmd(new Date());
        const q2 = a.cuidado.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
        const slots = agenda(pets.routines.filter((x) => x.pet_id === pid), pets.logs, today, today)
          .filter((s) => s.state !== "done" && (s.r.title.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().includes(q2) || s.r.category.includes(q2) || q2.includes(s.r.category)));
        const hmOf = (d: Date) => d.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
        const pick = a.horario ? slots.find((s) => hmOf(s.at) === a.horario) : slots.filter((s) => s.at.getTime() <= Date.now() + 3600_000).pop() ?? slots[0];
        if (!pick) return { ok: false, erro: "Não achei esse cuidado pendente hoje." };
        const { error } = await sb.from("pet_logs").upsert({ routine_id: pick.r.id, pet_id: pid, due_at: pick.at.toISOString(), status: "done", done_at: new Date().toISOString() }, { onConflict: "routine_id,due_at" });
        return ok("pet_feito", `${pick.r.title} de ${r.p.name} (${hmOf(pick.at)}) feito`, error);
      },
    }),
  };

  try {
    const { text } = await runAI(conf, {
      instructions: dropinhoSystem(summary, nowLabel, u.user.user_metadata?.bot_name as string | undefined, u.user.user_metadata?.bot_gender) + langRule(u.user.user_metadata?.lang), messages, tools: { ...tools, ...petTools }, stopWhen: stepCountIs(5), maxOutputTokens: 6000,
      userId: u.user.id, tags: ["dropinho"], canRetry: () => made.length === 0,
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
