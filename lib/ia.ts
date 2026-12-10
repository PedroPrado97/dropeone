import { generateText } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";

/** Qual IA o site usa. Se o Drope colou uma chave do Google Gemini na aba Admin, usa o Gemini (rápido e mais esperto).
 * Senão (ou se o Gemini falhar, ex.: limite grátis acabou), cai no modelo grátis da Vercel AI Gateway.
 * A chave fica no banco (app_secrets) e só o servidor lê, pela função admin-testers, mostrando o crachá OIDC da Vercel
 * (um token assinado pela Vercel que prova que o pedido vem deste projeto; não precisa de senha guardada em lugar nenhum). */
const FALLBACK = process.env.AI_GATEWAY_MODEL || "nvidia/nemotron-3.5-lightning-free";
const ENV_DAILY = Number(process.env.AGENTES_DAILY_LIMIT || 20);

type Conf = { key: string | null; model: string | null; daily: number };
let cache: { at: number; conf: Conf } | null = null;

/** Lê a configuração (guardada 60 s na memória do servidor para não atrasar cada pergunta). */
export async function aiConf(req: Request, userToken: string): Promise<Conf> {
  if (cache && Date.now() - cache.at < 60_000) return cache.conf;
  const tok = req.headers.get("x-vercel-oidc-token") || process.env.VERCEL_OIDC_TOKEN;
  let conf: Conf = { key: null, model: null, daily: ENV_DAILY };
  if (tok) {
    try {
      const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/admin-testers`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${userToken}`, apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, "x-ai-server": tok },
        body: "{}", signal: AbortSignal.timeout(4000),
      });
      if (r.ok) {
        const j = await r.json();
        conf = { key: j.key || null, model: j.model || null, daily: Number(j.daily) > 0 ? Number(j.daily) : ENV_DAILY };
      } else console.error("ia config", r.status);
    } catch (e) { console.error("ia config", e); }
  }
  cache = { at: Date.now(), conf };
  return conf;
}

type Opts = Omit<Parameters<typeof generateText>[0], "model" | "providerOptions"> & { userId: string; tags: string[]; canRetry?: () => boolean };

/** Gera a resposta: Gemini primeiro (pensando pouco = responde rápido), modelo grátis da Vercel se ele falhar. */
export async function runAI(conf: Conf, opts: Opts) {
  const { userId, tags, maxOutputTokens, canRetry, ...rest } = opts;
  if (conf.key && conf.model) {
    try {
      const google = createGoogleGenerativeAI({ apiKey: conf.key });
      const thinkingConfig = /^gemini-2\./.test(conf.model) ? { thinkingBudget: 0 } : { thinkingLevel: "low" as const };
      return await generateText({
        ...rest, model: google(conf.model), maxOutputTokens: Math.min(Number(maxOutputTokens) || 4000, 4000),
        providerOptions: { google: { thinkingConfig } },
        maxRetries: 0, abortSignal: AbortSignal.timeout(40_000),
      } as Parameters<typeof generateText>[0]);
    } catch (e) {
      console.error("gemini falhou, usando o modelo grátis", (e as Error)?.message ?? e);
      // Se a IA já criou algo (tarefa, gasto...) antes de falhar, não repete para não duplicar.
      if (canRetry && !canRetry()) throw e;
    }
  }
  return generateText({
    ...rest, model: FALLBACK, maxOutputTokens,
    providerOptions: { gateway: { user: userId, tags } },
  } as Parameters<typeof generateText>[0]);
}
