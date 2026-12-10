// Lembretes no celular: ativa/desativa a notificação neste aparelho e guarda no banco.
import { supabase } from "./supabase";
import { t } from "./i18n";

export type PushState =
  | "unsupported"   // navegador não sabe receber notificação
  | "ios-install"   // iPhone: precisa abrir pelo ícone da tela inicial
  | "denied"        // a pessoa bloqueou as notificações
  | "off" | "on";

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

export const fn = (body: object) => supabase.functions.invoke("lembretes", { body });

async function reg() {
  return (await navigator.serviceWorker.getRegistration("/")) ?? navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

export async function pushState(): Promise<PushState> {
  if (typeof window === "undefined") return "unsupported";
  if (isIos() && !standalone()) return "ios-install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const r = await navigator.serviceWorker.getRegistration("/");
  const sub = await r?.pushManager.getSubscription();
  return sub && Notification.permission === "granted" ? "on" : "off";
}

function keyBytes(b64: string) {
  const s = atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

/** Pede permissão, cria a inscrição e salva. Devolve uma mensagem de erro ou null. */
export async function enablePush(minutes: number): Promise<string | null> {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return perm === "denied" ? t("Você bloqueou as notificações. Libere nas configurações do celular.") : t("Sem permissão, não dá pra avisar.");
  const { data, error } = await fn({ mode: "key" });
  if (error || !data?.key) return t("Não consegui falar com o servidor. Tente de novo.");
  const r = await reg();
  await navigator.serviceWorker.ready;
  let sub = await r.pushManager.getSubscription();
  if (!sub) sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(data.key) });
  const j = sub.toJSON();
  const { error: e2 } = await supabase.from("push_subs").upsert({ endpoint: sub.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth, minutes }, { onConflict: "endpoint" });
  return e2 ? t("Não consegui salvar: ") + e2.message : null;
}

export async function disablePush() {
  const r = await navigator.serviceWorker.getRegistration("/");
  const sub = await r?.pushManager.getSubscription();
  if (!sub) return;
  await supabase.from("push_subs").delete().eq("endpoint", sub.endpoint);
  await sub.unsubscribe();
}

export async function currentEndpoint() {
  const r = await navigator.serviceWorker.getRegistration("/");
  return (await r?.pushManager.getSubscription())?.endpoint ?? null;
}

export async function getMinutes(): Promise<number | null> {
  const ep = await currentEndpoint();
  if (!ep) return null;
  const { data } = await supabase.from("push_subs").select("minutes").eq("endpoint", ep).maybeSingle();
  return (data?.minutes as number | undefined) ?? null;
}

export async function setMinutes(minutes: number) {
  const ep = await currentEndpoint();
  if (ep) await supabase.from("push_subs").update({ minutes }).eq("endpoint", ep);
}

export async function testPush(): Promise<string | null> {
  const endpoint = await currentEndpoint();
  const { data, error } = await fn({ mode: "test", endpoint });
  if (error) {
    try { const b = await (error as { context?: Response }).context?.json(); if (b?.error) return b.error; } catch { /* sem corpo */ }
    return t("O aviso não saiu. Tente de novo.");
  }
  return data?.ok ? null : t("O aviso não saiu.");
}
