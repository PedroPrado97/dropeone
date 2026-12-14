// Aba Admin do Drope One: só o dono (app_metadata.role = "admin") usa.
// Roda no servidor do Supabase, onde a chave secreta (service role) já existe; ela nunca vai para o navegador.
import { createClient } from "npm:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-ai-server",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const url = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const BAN = "876000h"; // ~100 anos = desativado

// ---------- IA (chave do Google Gemini) ----------
// A configuração fica na tabela app_secrets (sem acesso pelo navegador). Só o servidor do site na Vercel lê a chave:
// ele prova quem é com o crachá OIDC da Vercel (cabeçalho x-ai-server), assinado pela Vercel e preso a este projeto.
// O navegador do admin só vê se tem chave e os 4 últimos caracteres.
type AiConf = { key?: string; model?: string; daily?: number; on?: boolean; search?: boolean };
const GEM = "https://generativelanguage.googleapis.com/v1beta";
const secret = async (name: string) => (await admin.from("app_secrets").select("value").eq("name", name).maybeSingle()).data?.value as string | undefined;
const readAi = async (): Promise<AiConf> => { try { return JSON.parse((await secret("ai")) ?? "{}"); } catch { return {}; } };
const saveAi = (c: AiConf) => admin.from("app_secrets").upsert({ name: "ai", value: JSON.stringify(c) });
const DEFAULT_DAILY = 20;
const VERCEL_TEAM = "drope-studio", VERCEL_TEAM_ID = "team_2LJ5skV9HGhgAc847kM8lj8H", VERCEL_PROJECT_ID = "prj_9p0YZtc8QgAZgfXE0xmjeapl05BW";
const ISSUERS = ["https://oidc.vercel.com", `https://oidc.vercel.com/${VERCEL_TEAM}`];
const jwks = Object.fromEntries(ISSUERS.map((i) => [i, createRemoteJWKSet(new URL(`${i}/.well-known/jwks`))]));
async function isVercelServer(token: string) {
  try {
    const iss = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).iss as string;
    if (!ISSUERS.includes(iss)) return false;
    const { payload } = await jwtVerify(token, jwks[iss], { issuer: iss, audience: `https://vercel.com/${VERCEL_TEAM}` });
    return payload.owner_id === VERCEL_TEAM_ID && payload.project_id === VERCEL_PROJECT_ID && ["production", "preview"].includes(String(payload.environment));
  } catch { return false; }
}
/** Modelos de texto que a chave pode usar (sem voz, imagem, ao vivo etc.). */
async function gemModels(key: string): Promise<{ ok: boolean; models: string[]; error?: string }> {
  const r = await fetch(`${GEM}/models?pageSize=1000`, { headers: { "x-goog-api-key": key } }).catch(() => null);
  if (!r) return { ok: false, models: [], error: "Não consegui falar com o Google agora." };
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return { ok: false, models: [], error: r.status === 400 || r.status === 403 ? "O Google recusou essa chave. Confira se copiou ela inteira." : (j?.error?.message ?? `Erro ${r.status}`) };
  const models = ((j.models ?? []) as { name: string; supportedGenerationMethods?: string[] }[])
    .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
    .map((m) => m.name.replace(/^models\//, ""))
    .filter((n) => /^gemini-/.test(n) && !/(tts|image|live|audio|embed|transcrib|translate|robotics|computer|customtools|exp|native)/.test(n));
  return { ok: true, models: models.sort(rankModel) };
}
/** Uma pergunta direta ao Gemini (para testar a chave e a pesquisa). */
async function gemCall(key: string, model: string, text: string, search: boolean) {
  const t0 = Date.now();
  const r = await fetch(`${GEM}/models/${model}:generateContent`, {
    method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text }] }],
      ...(search ? { tools: [{ googleSearch: {} }] } : {}),
      generationConfig: { maxOutputTokens: 1000, thinkingConfig: /^gemini-2\./.test(model) ? { thinkingBudget: 0 } : { thinkingLevel: "low" } },
    }),
  }).catch(() => null);
  const ms = Date.now() - t0;
  if (!r) return { ok: false as const, status: 0, error: "Não consegui falar com o Google agora." };
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return { ok: false as const, status: r.status, error: r.status === 429 ? "O limite grátis desse modelo acabou por agora. Tente outro modelo ou espere um pouco." : (j?.error?.message ?? `Erro ${r.status}`) };
  return { ok: true as const, ms, text: (j.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("").trim() };
}
// Ordem: Flash mais novo primeiro (rápido e esperto), depois Flash-Lite, depois o resto.
function rankModel(a: string, b: string) {
  const score = (n: string) => (/flash-lite/.test(n) ? 1 : /flash/.test(n) ? 0 : 2) * 1000 - (parseFloat(n.replace(/^gemini-/, "")) || 0) * 10 + (/preview/.test(n) ? 5 : 0);
  return score(a) - score(b) || a.localeCompare(b);
}

/** Apaga todas as imagens de uma pessoa (pasta <id>/ no bucket "anexos"). */
async function removeFiles(uid: string) {
  const bucket = admin.storage.from("anexos");
  const walk = async (dir: string): Promise<string[]> => {
    const { data } = await bucket.list(dir, { limit: 1000 });
    const out: string[] = [];
    for (const f of data ?? []) {
      const p = `${dir}/${f.name}`;
      if (f.id) out.push(p); else out.push(...(await walk(p)));
    }
    return out;
  };
  const files = await walk(uid);
  for (let i = 0; i < files.length; i += 100) await bucket.remove(files.slice(i, i + 100));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  // O servidor do site (Vercel) pede a configuração da IA mostrando o crachá OIDC dele.
  const srv = req.headers.get("x-ai-server");
  if (srv) {
    if (!(await isVercelServer(srv))) return json({ error: "Sem permissão." }, 403);
    const c = await readAi();
    return json({ key: c.on === false ? null : c.key ?? null, model: c.model ?? null, daily: c.daily ?? DEFAULT_DAILY, search: c.search === true });
  }

  // Quem está chamando? Confere o login e se é admin (o servidor lê do banco, não confia no navegador).
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: me, error: meErr } = await admin.auth.getUser(token);
  if (meErr || !me.user) return json({ error: "Entre de novo para continuar." }, 401);
  let body: { action?: string; id?: string; email?: string; password?: string; name?: string; key?: string; model?: string; daily?: number; on?: boolean; search?: boolean; confirm?: string };
  try { body = await req.json(); } catch { return json({ error: "Pedido inválido." }, 400); }

  // Qualquer cliente pode apagar a PRÓPRIA conta (Ajustes > Apagar minha conta). Apaga imagens + conta; o banco apaga o resto em cascata.
  if (body.action === "delete_me") {
    if (body.confirm !== "APAGAR") return json({ error: "Digite APAGAR para confirmar." }, 400);
    if (me.user.app_metadata?.role === "admin") return json({ error: "A conta do dono não pode ser apagada por aqui." }, 403);
    await removeFiles(me.user.id);
    const { error } = await admin.auth.admin.deleteUser(me.user.id);
    if (error) return json({ error: error.message }, 500);
    return json({ ok: true });
  }

  if (me.user.app_metadata?.role !== "admin") return json({ error: "Só o dono do Drope One pode fazer isso." }, 403);

  // Garante que o alvo existe e não é admin (o dono não se desativa nem se apaga por engano).
  const target = async (id?: string) => {
    if (!id) return { err: json({ error: "Faltou dizer qual testador." }, 400) };
    const { data, error } = await admin.auth.admin.getUserById(id);
    if (error || !data.user) return { err: json({ error: "Testador não encontrado." }, 404) };
    if (data.user.app_metadata?.role === "admin") return { err: json({ error: "Essa conta é de admin." }, 400) };
    return { user: data.user };
  };

  switch (body.action) {
    case "list": {
      const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (error) return json({ error: error.message }, 500);
      const users = data.users
        .map((u) => ({
          id: u.id,
          email: u.email,
          name: (u.user_metadata?.name as string) || "",
          admin: u.app_metadata?.role === "admin",
          active: !u.banned_until || new Date(u.banned_until) < new Date(),
          created_at: u.created_at,
          last_sign_in_at: u.last_sign_in_at ?? null,
          plan: (u.app_metadata?.plan as string) || null,
          paid_until: (u.app_metadata?.paid_until as string) || null,
        }))
        .sort((a, b) => Number(b.admin) - Number(a.admin) || b.created_at.localeCompare(a.created_at));
      return json({ users });
    }
    case "create": {
      const email = (body.email ?? "").trim().toLowerCase();
      const name = (body.name ?? "").trim();
      const password = body.password ?? "";
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "E-mail inválido." }, 400);
      if (!name) return json({ error: "Escreva o nome do testador." }, 400);
      if (password.length < 8) return json({ error: "A senha precisa de pelo menos 8 caracteres." }, 400);
      // Libera esse e-mail no bloqueio de cadastro; o próprio bloqueio apaga a liberação quando a conta nasce.
      const allow = await admin.from("signup_allowlist").upsert({ email });
      if (allow.error) return json({ error: allow.error.message }, 500);
      const { data, error } = await admin.auth.admin.createUser({
        email, password, email_confirm: true, user_metadata: { name },
      });
      if (error) {
        await admin.from("signup_allowlist").delete().eq("email", email);
        const msg = /already|registered|exists/i.test(error.message) ? "Esse e-mail já tem conta." : error.message;
        return json({ error: msg }, 400);
      }
      return json({ user: { id: data.user.id, email } });
    }
    case "deactivate":
    case "activate": {
      const t = await target(body.id); if (t.err) return t.err;
      const { error } = await admin.auth.admin.updateUserById(t.user.id, { ban_duration: body.action === "deactivate" ? BAN : "none" });
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }
    case "password": {
      const t = await target(body.id); if (t.err) return t.err;
      if ((body.password ?? "").length < 8) return json({ error: "A senha precisa de pelo menos 8 caracteres." }, 400);
      const { error } = await admin.auth.admin.updateUserById(t.user.id, { password: body.password });
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }
    case "delete": {
      const t = await target(body.id); if (t.err) return t.err;
      await removeFiles(t.user.id); // imagens; o resto some junto com a conta
      const { error } = await admin.auth.admin.deleteUser(t.user.id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }
    case "ai_get": {
      const c = await readAi();
      const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
      const { data: use } = await admin.from("ai_usage").select("user_id,count").in("day", [today, new Date().toISOString().slice(0, 10)]);
      const byUser: Record<string, number> = {};
      for (const r of use ?? []) byUser[r.user_id] = Math.max(byUser[r.user_id] ?? 0, r.count);
      const models = c.key ? await gemModels(c.key) : null;
      return json({
        has_key: !!c.key, hint: c.key ? c.key.slice(-4) : null, model: c.model ?? null, daily: c.daily ?? DEFAULT_DAILY, on: c.on !== false, search: c.search === true,
        models: models?.models ?? [], key_error: models && !models.ok ? models.error : null,
        usage: { total: Object.values(byUser).reduce((a, b) => a + b, 0), byUser },
      });
    }
    case "ai_set": {
      const c = await readAi();
      let models: string[] | undefined;
      if (typeof body.key === "string") {
        const key = body.key.trim();
        // O Google já teve mais de um formato de chave (AIza…, AQ.…); quem decide se vale é o próprio Google, logo abaixo.
        if (key.length < 20 || key.length > 400 || /[\s"'<>]/.test(key)) return json({ error: "Essa chave não parece completa. Copie de novo no Google AI Studio, inteira." }, 400);
        const m = await gemModels(key);
        if (!m.ok) return json({ error: m.error }, 400);
        if (!m.models.length) return json({ error: "Essa chave não tem nenhum modelo de texto liberado." }, 400);
        c.key = key; models = m.models;
        if (!c.model || !m.models.includes(c.model)) c.model = m.models[0];
        c.on = true;
      }
      if (typeof body.model === "string" && body.model) {
        if (!/^gemini-[a-z0-9.\-]{1,60}$/.test(body.model)) return json({ error: "Modelo inválido." }, 400);
        c.model = body.model;
      }
      if (body.daily !== undefined) {
        const d = Math.round(Number(body.daily));
        if (!(d >= 1 && d <= 1000)) return json({ error: "O limite precisa ser de 1 a 1000 perguntas." }, 400);
        c.daily = d;
      }
      if (typeof body.on === "boolean") c.on = body.on;
      if (typeof body.search === "boolean") {
        // Antes de ligar, confere se a chave pode pesquisar no Google (no plano grátis pode não estar liberado).
        if (body.search) {
          if (!c.key || !c.model) return json({ error: "Cole a chave primeiro." }, 400);
          const t = await gemCall(c.key, c.model, "Qual foi a principal notícia do Brasil hoje? Uma frase.", true);
          if (!t.ok) return json({ error: t.status === 429 || t.status === 400 || t.status === 403
            ? `O Google não liberou a pesquisa para essa chave (no plano grátis ela costuma não estar disponível). Detalhe: ${t.error}`
            : t.error }, 400);
        }
        c.search = body.search;
      }
      const { error } = await saveAi(c);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, model: c.model, models });
    }
    case "ai_clear": {
      const c = await readAi();
      delete c.key; c.on = false;
      const { error } = await saveAi(c);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }
    case "ai_test": {
      const c = await readAi();
      if (!c.key || !c.model) return json({ error: "Cole a chave primeiro." }, 400);
      const t = await gemCall(c.key, c.model, "Diga oi em uma frase curta e animada, em português.", false);
      if (!t.ok) return json({ error: t.error }, t.status ? 400 : 502);
      return json({ ok: true, ms: t.ms, text: t.text });
    }
    default:
      return json({ error: "Ação desconhecida." }, 400);
  }
});
