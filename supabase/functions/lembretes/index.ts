// Lembretes de compromissos no celular (DROPPEX).
// O banco chama esta função a cada 5 minutos ("cron"); ela vê quais compromissos estão chegando
// e manda a notificação para os celulares que ativaram os lembretes.
// Também responde ao site: "key" (chave pública para ativar) e "test" (manda um aviso de teste).
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const TZ = "America/Sao_Paulo";
const MIN = 60_000;

type Sub = { endpoint: string; user_id: string; p256dh: string; auth: string; minutes: number };
type Ev = { id: string; user_id: string; title: string; starts_at: string; kind: string; yearly: boolean };

async function secret(name: string) {
  const { data } = await db.from("app_secrets").select("value").eq("name", name).maybeSingle();
  return (data?.value as string | undefined) ?? null;
}

/** Chaves VAPID: criadas sozinhas na primeira vez e guardadas no banco (ninguém precisa copiar nada). */
async function vapid() {
  let pub = await secret("vapid_public"), priv = await secret("vapid_private");
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys();
    await db.from("app_secrets").upsert([{ name: "vapid_public", value: k.publicKey }, { name: "vapid_private", value: k.privateKey }], { onConflict: "name", ignoreDuplicates: true });
    pub = await secret("vapid_public"); priv = await secret("vapid_private");
  }
  webpush.setVapidDetails("https://droppex.vercel.app", pub!, priv!);
  return pub!;
}

async function send(s: Sub, payload: object) {
  try {
    await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 3600, urgency: "high" });
    return true;
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    if (code === 404 || code === 410) await db.from("push_subs").delete().eq("endpoint", s.endpoint); // celular desativou
    console.error("push falhou", code, String(e).slice(0, 200));
    return false;
  }
}

const hm = (d: Date) => d.toLocaleTimeString("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
const localYmd = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });
/** Dia inteiro = aniversário ou horário 00:00 (ex.: importado da Agenda do Google). */
const allDay = (e: Ev, at: Date) => e.kind === "birthday" || hm(at) === "00:00";

/** Quando avisar desse compromisso nesse celular, para a ocorrência perto de agora. */
function plan(e: Ev, s: Sub, now: Date) {
  const base = new Date(e.starts_at);
  const tries = e.yearly ? [-1, 0, 1].map((dy) => { const d = new Date(base); d.setUTCFullYear(now.getUTCFullYear() + dy); return d; }) : [base];
  for (const at of tries) {
    const day = allDay(e, at);
    // Dia inteiro: avisa às 8h da manhã do dia. Com horário: X minutos antes.
    const r = day ? new Date(new Date(`${localYmd(at)}T08:00:00-03:00`).getTime()) : new Date(at.getTime() - s.minutes * MIN);
    if (r.getTime() <= now.getTime() && r.getTime() > now.getTime() - 10 * MIN) return { at, day };
  }
  return null;
}

function message(e: Ev, at: Date, day: boolean, now: Date) {
  const emoji = e.kind === "birthday" ? "🎂" : e.kind === "reminder" ? "🔔" : "📅";
  if (e.kind === "birthday") return { title: `${emoji} ${e.title}`, body: "É hoje! Não esquece de dar os parabéns." };
  if (day) return { title: `${emoji} ${e.title}`, body: "Hoje, o dia todo." };
  const left = Math.max(0, Math.round((at.getTime() - now.getTime()) / MIN));
  const when = left <= 1 ? "Agora" : left < 60 ? `Daqui a ${left} min` : left % 60 === 0 ? `Daqui a ${left / 60} h` : `Daqui a ${Math.floor(left / 60)} h ${left % 60} min`;
  return { title: `${emoji} ${e.title}`, body: `${when} · às ${hm(at)}` };
}

async function cron() {
  const now = new Date();
  const { data: subs } = await db.from("push_subs").select("*");
  if (!subs?.length) return { sent: 0 };
  const users = [...new Set(subs.map((s) => s.user_id))];
  const lo = new Date(now.getTime() - 26 * 3600_000).toISOString(), hi = new Date(now.getTime() + 2 * 86400_000).toISOString();
  const { data: evs, error } = await db.from("events").select("id,user_id,title,starts_at,kind,yearly").in("user_id", users)
    .or(`yearly.eq.true,and(starts_at.gte."${lo}",starts_at.lte."${hi}")`);
  if (error) throw error;
  let sent = 0;
  for (const s of subs as Sub[]) {
    for (const e of (evs as Ev[]).filter((x) => x.user_id === s.user_id)) {
      const p = plan(e, s, now);
      if (!p) continue;
      // Marca antes de mandar: se já estava marcado, outro disparo já avisou.
      const { error: dup } = await db.from("push_sent").insert({ event_id: e.id, at: p.at.toISOString(), endpoint: s.endpoint });
      if (dup) continue;
      if (await send(s, { ...message(e, p.at, p.day, now), url: "/#agenda", tag: `ev-${e.id}` })) sent++;
    }
  }
  await db.from("push_sent").delete().lt("sent_at", new Date(now.getTime() - 40 * 86400_000).toISOString());
  return { sent };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);
  let body: { mode?: string; endpoint?: string };
  try { body = await req.json(); } catch { return json({ error: "Pedido inválido." }, 400); }

  if (body.mode === "cron") {
    const key = await secret("cron");
    if (!key || req.headers.get("x-cron") !== key) return json({ error: "Não autorizado." }, 401);
    await vapid();
    try { return json(await cron()); } catch (e) { console.error(e); return json({ error: String(e) }, 500); }
  }

  if (body.mode === "key") return json({ key: await vapid() });

  if (body.mode === "test") {
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: me } = await db.auth.getUser(token);
    if (!me?.user) return json({ error: "Entre de novo para continuar." }, 401);
    await vapid();
    let q = db.from("push_subs").select("*").eq("user_id", me.user.id);
    if (body.endpoint) q = q.eq("endpoint", body.endpoint);
    const { data: subs } = await q;
    if (!subs?.length) return json({ error: "Este celular ainda não ativou os lembretes." }, 404);
    let ok = 0;
    for (const s of subs as Sub[]) if (await send(s, { title: "🔔 Tudo certo!", body: "É assim que o Dropinho vai te lembrar dos compromissos.", url: "/#agenda", tag: "teste" })) ok++;
    return ok ? json({ ok }) : json({ error: "O aviso não saiu. Tente desativar e ativar de novo." }, 502);
  }
  return json({ error: "Pedido desconhecido." }, 400);
});
