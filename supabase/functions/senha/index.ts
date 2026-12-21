// Trocar senha e "Esqueci minha senha". Só mexe em contas que JÁ existem: nada aqui cria conta nem abre cadastro.
// Roda no servidor do Supabase. A chave secreta (service role) e o token do e-mail nunca vão para o navegador.
//
//  forgot / reset        → esqueceu a senha: código de 6 números no e-mail + senha nova
//  change                → está logado e sabe a senha atual
//  recovery / recovery_ok → quem entra só com nome de usuário cadastra um e-mail para receber o código um dia
import { createClient, type User } from "npm:@supabase/supabase-js@2";
import { emailCodigo } from "./email.ts";

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void };

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const SUPA = Deno.env.get("SUPABASE_URL")!, KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const novoCliente = () => createClient(SUPA, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const db = novoCliente();

const USER_DOMAIN = "@usuarios.droppex.app"; // igual a lib/login.ts: e-mail interno de quem entra com usuário
const ehEmail = (s: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s) && !s.endsWith(USER_DOMAIN);
const MIN = 15;             // minutos que o código vale
const ESPERA = 60_000;      // entre um código e outro
const MAX_ENVIOS = 6;       // códigos por conta em 24 h
const MAX_ERROS = 15;       // tentativas por conta em 24 h (somando todos os códigos), contra chute
const DIA = 86_400_000;
const CODIGO_RUIM = "Código errado ou vencido. Confira no e-mail ou peça um novo.";

const sha = async (t: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))).map((x) => x.toString(16).padStart(2, "0")).join("");
const novoCodigo = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");

/** Manda e-mail pela caixa dropeone@dropestudio.com.br (Mail API da Hostinger). */
async function mandaEmail(to: string, m: { subject: string; html: string; text: string }) {
  const { data } = await db.from("app_secrets").select("value").eq("name", "mail").maybeSingle();
  let c: { token?: string; mailbox?: string; from_name?: string } = {};
  try { c = JSON.parse(data?.value ?? "{}"); } catch { /* sem config */ }
  if (!c.token || !c.mailbox) { console.log("senha: e-mail não configurado"); return false; }
  const r = await fetch(`https://api.mail.hostinger.com/api/v1/mailboxes/${c.mailbox}/send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${c.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ to: [to], displayName: c.from_name ?? "Drope One", ...m }),
  }).catch(() => null);
  if (!r?.ok) console.log("senha: e-mail não saiu", r?.status, r ? (await r.text()).slice(0, 300) : "sem conexão");
  return !!r?.ok;
}

/** Procura a conta pelo login ou pelo e-mail de recuperação confirmado. O login sempre ganha. */
async function achaConta(login: string): Promise<User | null> {
  let rec: User | null = null;
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    for (const u of data.users) {
      if (u.email?.toLowerCase() === login) return u;
      if (u.app_metadata?.recovery_email === login) rec = u;
    }
    if (data.users.length < 1000) return rec;
  }
}
/** Para onde vai o código: o e-mail do login ou, em conta só com usuário, o de recuperação. */
const destino = (u: User): string | null =>
  u.email && !u.email.endsWith(USER_DOMAIN) ? u.email : (u.app_metadata?.recovery_email as string) ?? null;

// Os códigos moram na tabela purchases (que já tem as colunas de código e é fechada ao navegador), numa linha por conta:
// "senha-<id>" ou "recupera-<id>", status "codigo". created_at = começo da janela de 24 h; amount = códigos mandados nela.
type Tipo = "senha" | "recupera";
const chave = (tipo: Tipo, id: string) => `${tipo}-${id}`;

async function criaCodigo(tipo: Tipo, u: User, para: string): Promise<"ok" | "espere" | "falhou"> {
  const order_nsu = chave(tipo, u.id), agora = Date.now();
  const { data: r } = await db.from("purchases").select("*").eq("order_nsu", order_nsu).maybeSingle();
  const mesmaJanela = !!r && agora - Date.parse(r.created_at) < DIA;
  if (r?.code_sent_at && agora - Date.parse(r.code_sent_at) < ESPERA) return "espere";
  if (mesmaJanela && ((r.amount ?? 0) >= MAX_ENVIOS || r.code_tries >= MAX_ERROS)) return "espere";
  const code = novoCodigo();
  const { error } = await db.from("purchases").upsert({
    order_nsu, status: "codigo", user_id: u.id, code_email: para, code_hash: await sha(`${order_nsu}:${code}`),
    code_sent_at: new Date(agora).toISOString(), code_expires: new Date(agora + MIN * 60_000).toISOString(),
    created_at: mesmaJanela ? r.created_at : new Date(agora).toISOString(),
    amount: mesmaJanela ? (r.amount ?? 0) + 1 : 1, code_tries: mesmaJanela ? r.code_tries : 0,
  });
  if (error) { console.log("senha: não guardei o código", error.message); return "falhou"; }
  return (await mandaEmail(para, emailCodigo({ code, minutos: MIN, tipo: tipo === "senha" ? "trocar" : "recuperar" }))) ? "ok" : "falhou";
}

/** Confere o código. Cada tentativa é contada ANTES de comparar, e só passa quem conseguiu contar (nada de tentar em paralelo). */
async function confereCodigo(tipo: Tipo, id: string, code: string) {
  const order_nsu = chave(tipo, id);
  const { data: r } = await db.from("purchases").select("*").eq("order_nsu", order_nsu).maybeSingle();
  if (!r?.code_hash || Date.parse(r.code_expires) < Date.now() || r.code_tries >= MAX_ERROS) return null;
  const { data: contou } = await db.from("purchases").update({ code_tries: r.code_tries + 1 })
    .eq("order_nsu", order_nsu).eq("code_tries", r.code_tries).eq("code_hash", r.code_hash).select("order_nsu").maybeSingle();
  if (!contou || (await sha(`${order_nsu}:${code}`)) !== r.code_hash) return null;
  return { email: r.code_email as string };
}
/** Código usado não vale de novo. */
const gastaCodigo = (tipo: Tipo, id: string) => db.from("purchases").update({ code_hash: null, code_email: null }).eq("order_nsu", chave(tipo, id));

const senhaCerta = async (email: string, password: string) => {
  const c = novoCliente(); // cliente separado: o login não pode "grudar" no cliente do servidor
  const { data } = await c.auth.signInWithPassword({ email, password });
  return data.session ? c : null;
};
/** Grava a senha nova e desconecta todos os aparelhos (quem trocou entra de novo na hora, pela tela). */
async function gravaSenha(u: User, password: string): Promise<string | null> {
  const { error } = await db.auth.admin.updateUserById(u.id, { password });
  if (error) {
    console.log("senha: não gravei", error.message);
    return /weak|pwned|leaked|guess/i.test(`${error.code} ${error.message}`) ? "Essa senha é fácil demais de adivinhar. Escolha outra." : "Não consegui trocar a senha agora. Tente de novo.";
  }
  const c = await senhaCerta(u.email!, password);
  const out = await c?.auth.signOut({ scope: "global" });
  if (out?.error) console.log("senha: não desconectei os outros aparelhos", out.error.message);
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);
  const b = await req.json().catch(() => ({}));
  const login = String(b.login ?? "").trim().toLowerCase();
  const code = String(b.code ?? "").replace(/\D/g, "");
  const password = String(b.password ?? "");

  // ---- Sem estar logado ----
  if (b.action === "forgot") {
    // Responde sempre igual e na hora, exista a conta ou não: assim ninguém descobre quem é cliente.
    if (login) EdgeRuntime.waitUntil((async () => {
      const u = await achaConta(login);
      const para = u && destino(u);
      if (para) await criaCodigo("senha", u, para);
    })().catch((e) => console.log("senha: forgot falhou", String(e))));
    return json({ ok: true });
  }
  if (b.action === "reset") {
    if (password.length < 8) return json({ error: "A senha precisa de pelo menos 8 caracteres." }, 400);
    const u = login && code.length === 6 ? await achaConta(login) : null;
    if (!u || !(await confereCodigo("senha", u.id, code))) return json({ error: CODIGO_RUIM }, 400);
    const erro = await gravaSenha(u, password);
    if (erro) return json({ error: erro }, 400);
    await gastaCodigo("senha", u.id);
    return json({ ok: true, email: u.email });
  }

  // ---- Logado ----
  const { data: me } = await db.auth.getUser((req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, ""));
  const eu = me?.user;
  if (!eu?.email) return json({ error: "Entre de novo para continuar." }, 401);

  switch (b.action) {
    case "change": {
      if (password.length < 8) return json({ error: "A senha precisa de pelo menos 8 caracteres." }, 400);
      if (!(await senhaCerta(eu.email, String(b.current ?? "")))) return json({ error: "A senha atual está errada." }, 400);
      const erro = await gravaSenha(eu, password);
      return erro ? json({ error: erro }, 400) : json({ ok: true, email: eu.email });
    }
    // Pede a senha atual: quem só pegou o aparelho aberto não consegue pôr o próprio e-mail na conta.
    case "recovery": {
      const email = String(b.email ?? "").trim().toLowerCase();
      if (!ehEmail(email)) return json({ error: "Esse e-mail não parece certo." }, 400);
      if (!(await senhaCerta(eu.email, String(b.current ?? "")))) return json({ error: "A senha atual está errada." }, 400);
      const outro = await achaConta(email);
      if (outro && outro.id !== eu.id) return json({ error: "Esse e-mail já é usado em outra conta." }, 400);
      const r = await criaCodigo("recupera", eu, email);
      if (r === "espere") return json({ error: "Muitos pedidos. Espere um pouco e tente de novo." }, 429);
      return r === "ok" ? json({ ok: true }) : json({ error: "Não consegui mandar o e-mail agora. Tente de novo em instantes." }, 502);
    }
    case "recovery_ok": {
      const c = await confereCodigo("recupera", eu.id, code);
      if (!c) return json({ error: CODIGO_RUIM }, 400);
      const { error } = await db.auth.admin.updateUserById(eu.id, { app_metadata: { ...eu.app_metadata, recovery_email: c.email } });
      if (error) return json({ error: "Não consegui salvar. Tente de novo." }, 500);
      await gastaCodigo("recupera", eu.id);
      return json({ ok: true });
    }
    default:
      return json({ error: "Pedido inválido." }, 400);
  }
});
