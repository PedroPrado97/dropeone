import { genderOf } from "@/lib/genero";
import { aiConf, langRule, runAI } from "@/lib/ia";
import { createClient } from "@supabase/supabase-js";
import { AGENTS, systemFor, type AgentKind } from "@/lib/agentes";
import { destinoDe, lugaresReais, lugaresTexto } from "@/lib/lugaresReais";

/** Agentes com IA de verdade (Gemini se houver chave no Admin, senão o modelo grátis). Só para quem está logado,
 * com limite de perguntas por dia (o Drope muda o limite no Admin). */

type Msg = { role: "user" | "assistant"; content: string };
const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return fail("Preciso que você entre de novo na sua conta.", 401);
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false },
  });
  const { data: u } = await sb.auth.getUser(token);
  if (!u.user) return fail("Preciso que você entre de novo na sua conta.", 401);

  let body: { kind?: string; messages?: Msg[]; name?: string; persona?: string; age?: number; city?: string; today?: string };
  try { body = await req.json(); } catch { return fail("Não entendi a mensagem, pode mandar de novo?", 400); }
  const kind = body.kind as AgentKind;
  if (!kind || !(kind in AGENTS)) return fail("Agente desconhecido.", 400);
  const messages = (body.messages ?? [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-14).map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  if (!messages.length || messages[messages.length - 1].role !== "user") return fail("Não entendi a mensagem, pode mandar de novo?", 400);

  // Conta a pergunta e barra quem passou do limite do dia (função no banco; a pessoa não mexe no contador).
  const conf = await aiConf(req, token);
  const DAILY = conf.daily;
  const { data: used, error: limErr } = await sb.rpc("ai_bump", { lim: DAILY });
  if (limErr) { console.error("agente limite", limErr.message); return fail("Não consegui falar com o banco agora.", 503); }
  if (used === -1) {
    const l = u.user.user_metadata?.lang;
    const text = l === "en" ? `You've already used today's ${DAILY} questions. 😅 I'll be back tomorrow! Meanwhile, you can save our conversation in Notes.`
      : l === "es" ? `Hoy ya usaste las ${DAILY} preguntas del día. 😅 ¡Mañana vuelvo con todo! Mientras tanto, puedes guardar lo que hablamos en Notas.`
      : `Hoje você já usou as ${DAILY} perguntas do dia. 😅 Amanhã eu volto com tudo! Enquanto isso, dá pra salvar o que conversamos em Notas.`;
    return Response.json({ text, limit: true, left: 0 });
  }

  try {
    const instructions = systemFor(kind, {
      name: body.name ? String(body.name).slice(0, 40) : undefined,
      persona: body.persona ? String(body.persona).slice(0, 30) : null,
      age: Number.isInteger(body.age) && body.age! > 0 && body.age! < 120 ? body.age : null,
      city: body.city ? String(body.city).slice(0, 60) : null,
      today: String(body.today || new Date().toISOString().slice(0, 10)).slice(0, 40),
    });
    // O mascote tem o nome que a pessoa escolheu no cadastro.
    const bot = String(u.user.user_metadata?.bot_name || "").replace(/[^\p{L}\p{N} '-]/gu, "").trim().slice(0, 20);
    let sys = bot ? instructions.replace(/Dropinho/g, bot) : instructions;
    if (bot && genderOf(bot, u.user.user_metadata?.bot_gender) === "f") sys = sys.replace(new RegExp(`\\bo ${bot}, o mascote`, "g"), `a ${bot}, a mascote`);
    if (kind === "viagens") {
      const dest = destinoDe(messages[0].content);
      const real = dest ? await lugaresReais(dest) : null;
      if (real) sys += "\n\n" + lugaresTexto(real);
    }
    sys += langRule(u.user.user_metadata?.lang);
    const { text } = await runAI(conf, { instructions: sys, messages, maxOutputTokens: 9000, userId: u.user.id, tags: ["agente", kind] });
    return Response.json({ text, left: Math.max(0, DAILY - Number(used)) });
  } catch (e) {
    console.error("agente ia", e);
    return fail("A IA não respondeu agora.", 502);
  }
}
