import { supabase } from "./supabase";
import { t } from "./i18n";

type Resp = { ok?: boolean; error?: string; email?: string };

/** Fala com a função "senha" do servidor. A mensagem de erro já volta traduzida. */
export async function pedeSenha(body: Record<string, unknown>): Promise<Resp> {
  const { data, error } = await supabase.functions.invoke("senha", { body });
  let d = data as Resp | null;
  if (!d) try { d = await (error as { context?: Response })?.context?.json() ?? null; } catch { /* sem resposta */ }
  if (d?.ok) return d;
  return { error: t(d?.error || "Não deu certo agora. Tente de novo.") };
}
