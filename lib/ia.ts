import { generateText } from "ai";
import { createGoogleGenerativeAI, googleModelCapabilities } from "@ai-sdk/google";

/** Qual IA o site usa. Se o Drope colou uma chave do Google Gemini na aba Admin, usa o Gemini (rápido e mais esperto).
 * Senão (ou se o Gemini falhar, ex.: limite grátis acabou), cai no modelo grátis da Vercel AI Gateway.
 * A chave fica no banco (app_secrets) e só o servidor lê, pela função admin-testers, mostrando o crachá OIDC da Vercel
 * (um token assinado pela Vercel que prova que o pedido vem deste projeto; não precisa de senha guardada em lugar nenhum). */
const FALLBACK = process.env.AI_GATEWAY_MODEL || "nvidia/nemotron-3.5-lightning-free";
const ENV_DAILY = Number(process.env.AGENTES_DAILY_LIMIT || 20);

type Conf = { key: string | null; model: string | null; daily: number; search: boolean };
let cache: { at: number; conf: Conf } | null = null;

/** Lê a configuração (guardada 60 s na memória do servidor para não atrasar cada pergunta). */
export async function aiConf(req: Request, userToken: string): Promise<Conf> {
  if (cache && Date.now() - cache.at < 60_000) return cache.conf;
  const tok = req.headers.get("x-vercel-oidc-token") || process.env.VERCEL_OIDC_TOKEN;
  let conf: Conf = { key: null, model: null, daily: ENV_DAILY, search: false };
  if (tok) {
    try {
      const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/admin-testers`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${userToken}`, apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, "x-ai-server": tok },
        body: "{}", signal: AbortSignal.timeout(4000),
      });
      if (r.ok) {
        const j = await r.json();
        conf = { key: j.key || null, model: j.model || null, daily: Number(j.daily) > 0 ? Number(j.daily) : ENV_DAILY, search: j.search === true };
      } else console.error("ia config", r.status);
    } catch (e) { console.error("ia config", e); }
  }
  cache = { at: Date.now(), conf };
  return conf;
}

/** Idioma que a pessoa escolheu em Ajustes (user_metadata.lang). As instruções da IA estão em português,
 * então esta regra vai no fim e manda responder no idioma escolhido. */
export function langRule(lang: unknown) {
  if (lang === "en") return "\n\nIDIOMA (regra mais importante): a pessoa escolheu INGLÊS. Responda SEMPRE em inglês (English), em todas as mensagens, mesmo que estas instruções e os dados estejam em português. Traduza nomes de seções do site quando citar (Hoje = Today, Caixa de entrada = Inbox, Tarefas = Tasks, Notas = Notes, Finanças = Finances, Calendário = Calendar, Ajustes = Settings). Valores continuam em reais (R$).";
  if (lang === "es") return "\n\nIDIOMA (regra mais importante): a pessoa escolheu ESPANHOL. Responda SEMPRE em espanhol (español), em todas as mensagens, mesmo que estas instruções e os dados estejam em português. Traduza nomes de seções do site quando citar (Hoje = Hoy, Caixa de entrada = Bandeja de entrada, Tarefas = Tareas, Notas = Notas, Finanças = Finanzas, Calendário = Calendario, Ajustes = Ajustes). Valores continuam em reais (R$).";
  return "";
}

type Opts = Omit<Parameters<typeof generateText>[0], "model" | "providerOptions"> & { userId: string; tags: string[]; canRetry?: () => boolean };

/** Data de hoje (Brasília) e como lidar com fatos recentes: o modelo "sabe" só até a data em que foi treinado. */
function freshNote(search: boolean) {
  const hoje = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return `\n\nDATA DE HOJE: ${hoje}. Use sempre esta data; o que você aprendeu pode estar desatualizado.` + (search
    ? "\nPara qualquer pergunta sobre algo que muda com o tempo (notícias, esportes, campeonatos, lançamentos de filmes/jogos/produtos, preços, eventos, pessoas públicas), PESQUISE NO GOOGLE antes de responder e responda com o que achou, citando a data dos fatos."
    : "\nVocê NÃO tem acesso à internet. Em perguntas sobre algo que muda com o tempo (notícias, esportes, lançamentos, preços), diga que sua informação pode estar desatualizada, diga até quando você sabe, e nunca afirme que algo não existe ou não tem data só porque você não sabe; sugira conferir numa fonte atual.");
}

/** Gera a resposta: Gemini primeiro (pensando pouco = responde rápido; com pesquisa no Google se ligada no Admin),
 * modelo grátis da Vercel se o Gemini falhar. */
export async function runAI(conf: Conf, opts: Opts) {
  const { userId, tags, maxOutputTokens, canRetry, instructions, tools, ...rest } = opts;
  const retryOk = () => !canRetry || canRetry();
  if (conf.key && conf.model) {
    const google = createGoogleGenerativeAI({ apiKey: conf.key });
    const thinkingConfig = /^gemini-2\./.test(conf.model) ? { thinkingBudget: 0 } : { thinkingLevel: "low" as const };
    // Pesquisa junto com as ferramentas (criar tarefa etc.) só nos modelos que aceitam as duas coisas juntas.
    const caps = googleModelCapabilities(conf.model)?.endpoints?.generateContent?.capabilities as { tools?: { mixed?: boolean } } | undefined;
    const hasTools = !!tools && Object.keys(tools).length > 0;
    const canSearch = conf.search && (!hasTools || caps?.tools?.mixed === true || (!caps && !/^gemini-2\./.test(conf.model)));
    const tries = canSearch ? [true, false] : [false];
    for (const search of tries) {
      try {
        return await generateText({
          ...rest, instructions: String(instructions ?? "") + freshNote(search), model: google(conf.model),
          tools: search ? { ...(tools ?? {}), google_search: google.tools.googleSearch({}) } : tools,
          maxOutputTokens: Math.min(Number(maxOutputTokens) || 4000, 4000),
          providerOptions: { google: { thinkingConfig } },
          maxRetries: 0, abortSignal: AbortSignal.timeout(40_000),
        } as Parameters<typeof generateText>[0]);
      } catch (e) {
        console.error(search ? "gemini com pesquisa falhou" : "gemini falhou", (e as Error)?.message ?? e);
        // Se a IA já criou algo (tarefa, gasto...) antes de falhar, não repete para não duplicar.
        if (!retryOk()) throw e;
      }
    }
  }
  return generateText({
    ...rest, instructions: String(instructions ?? "") + freshNote(false), tools, model: FALLBACK, maxOutputTokens,
    providerOptions: { gateway: { user: userId, tags } },
  } as Parameters<typeof generateText>[0]);
}
