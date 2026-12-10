// Aba Admin do Drope One: só o dono (app_metadata.role = "admin") usa.
// Roda no servidor do Supabase, onde a chave secreta (service role) já existe; ela nunca vai para o navegador.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const url = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const BAN = "876000h"; // ~100 anos = desativado

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  // Quem está chamando? Confere o login e se é admin (o servidor lê do banco, não confia no navegador).
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: me, error: meErr } = await admin.auth.getUser(token);
  if (meErr || !me.user) return json({ error: "Entre de novo para continuar." }, 401);
  if (me.user.app_metadata?.role !== "admin") return json({ error: "Só o dono do Drope One pode fazer isso." }, 403);

  let body: { action?: string; id?: string; email?: string; password?: string; name?: string };
  try { body = await req.json(); } catch { return json({ error: "Pedido inválido." }, 400); }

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
      // Apaga as imagens do testador (pasta <id>/ no bucket "anexos"); o resto some junto com a conta.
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
      const files = await walk(t.user.id);
      for (let i = 0; i < files.length; i += 100) await bucket.remove(files.slice(i, i + 100));
      const { error } = await admin.auth.admin.deleteUser(t.user.id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }
    default:
      return json({ error: "Ação desconhecida." }, 400);
  }
});
