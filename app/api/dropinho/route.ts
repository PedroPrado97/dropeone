import { generateText } from "ai";
import { createClient } from "@supabase/supabase-js";

/** Dropinho com IA de verdade (Vercel AI Gateway). Só para quem está logado, com limite de mensagens por dia. */
const MODEL = process.env.AI_GATEWAY_MODEL || "anthropic/claude-haiku-5.5";
const DAILY = Number(process.env.DROPINHO_DAILY_LIMIT || 40);

const INSTRUCTIONS = `Você é o Dropinho, o mascote robô do DROPPEX, um site brasileiro de organização pessoal.
Fale sempre em português do Brasil, de um jeito simpático, leve e curto (no máximo 4 frases, a não ser que peçam mais detalhe). Pode usar 1 emoji às vezes.
Responda qualquer pergunta do dia a dia, como um assistente tipo ChatGPT. Não invente fatos; se não souber, diga.
Nunca diga "segundo cérebro". Não fale de você como modelo de IA de empresa nenhuma: você é o Dropinho.
Sobre o DROPPEX (use quando perguntarem como fazer algo):
- Hoje: campo "O que está na sua cabeça agora?" (texto ou microfone) que manda pra Caixa de entrada; gastos tipo "gastei 30 no almoço" vão direto pra Finanças.
- Caixa de entrada: o DROPPEX sugere o destino de cada item; é só confirmar.
- Tarefas: data, repetição (todo dia, dias úteis, semana, mês, ano) e prioridade; atrasadas ficam vermelhas.
- Projetos (método P.A.R.A. do Tiago Forte): Projetos têm fim, Áreas são contínuas, Recursos são interesses, Arquivo guarda o que acabou.
- Notas: ideias e resumos, com imagens; "Destilar +1" é o resumo progressivo.
- Calendário: Planejamento do ano (palavra do ano, trimestres, hábitos) e Compromissos com dia e hora.
- Finanças: lançar gastos falando, planejamento com renda e contas fixas, dívidas, metas; autônomos têm "A receber" e bolsos Pessoal/Trabalho; CLT vê 13º e férias.
- Lupa: busca em tudo. Engrenagem: nome, perfil, tema escuro, tutorial, baixar cópia dos dados, sair.`;

type Msg = { role: "user" | "assistant"; content: string };

export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return Response.json({ error: "Preciso que você entre de novo na sua conta pra eu conseguir responder." }, { status: 401 });
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false },
  });
  const { data: u } = await sb.auth.getUser(token);
  if (!u.user) return Response.json({ error: "Preciso que você entre de novo na sua conta pra eu conseguir responder." }, { status: 401 });

  let body: { messages?: Msg[]; name?: string; persona?: string };
  try { body = await req.json(); } catch { return Response.json({ error: "Não entendi a mensagem, pode mandar de novo?" }, { status: 400 }); }
  const messages = (body.messages ?? [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-12).map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
  if (!messages.length || messages[messages.length - 1].role !== "user") return Response.json({ error: "Não entendi a mensagem, pode mandar de novo?" }, { status: 400 });

  // Conta a mensagem e barra quem passou do limite do dia (função no banco, a pessoa não consegue mexer no contador).
  const { data: used, error: limErr } = await sb.rpc("ai_bump", { lim: DAILY });
  if (limErr) return Response.json({ error: "Não consegui falar com o banco agora." }, { status: 500 });
  if (used === -1) return Response.json({ text: `Ufa, hoje já conversamos bastante! 😅 Meu limite é de ${DAILY} mensagens por dia. Amanhã eu volto com tudo.`, limit: true });

  try {
    const who = [body.name && `O nome da pessoa é ${String(body.name).slice(0, 40)}.`, body.persona && `Perfil: ${String(body.persona).slice(0, 30)}.`].filter(Boolean).join(" ");
    const { text } = await generateText({
      model: MODEL,
      instructions: who ? `${INSTRUCTIONS}\n${who}` : INSTRUCTIONS,
      messages,
      maxOutputTokens: 600,
      providerOptions: { gateway: { user: u.user.id, tags: ["dropinho"] } },
    });
    return Response.json({ text });
  } catch (e) {
    console.error("dropinho ai", e);
    return Response.json({ error: "Deu um curto-circuito aqui. Tenta de novo daqui a pouco?" }, { status: 502 });
  }
}
