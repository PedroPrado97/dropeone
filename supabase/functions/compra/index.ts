// Compra do Drope One (pré-venda) → cadastro da própria conta → e-mail de agradecimento.
// Roda no servidor do Supabase. A chave secreta (service role) e o token do e-mail nunca vão para o navegador.
//
// Caminho: landing → one.dropestudio.com.br/comprar (cria um link de pagamento só desse pedido)
// → InfinitePay → volta para /cadastro?order_nsu=…&transaction_nsu=…&slug=… → a pessoa cria a conta.
// O pagamento é SEMPRE conferido direto na InfinitePay (payment_check); a volta pelo link sozinha não libera nada.
import { createClient } from "npm:@supabase/supabase-js@2";
import { emailAviso, emailCodigo, emailObrigado, emailTeste } from "./email.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const SUPA = Deno.env.get("SUPABASE_URL")!;
const db = createClient(SUPA, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });

const HANDLE = "drope97"; // InfiniteTag do Drope (sem o $)
const SITE = "https://one.dropestudio.com.br";
const IP = "https://api.checkout.infinitepay.io";
/** Planos (centavos). Anual: R$ 119,90 na pré-venda (até 30/dez/2026, Brasília), depois R$ 179,90. Mensal: R$ 24,90. */
const PRE_ATE = new Date("2026-12-31T03:00:00Z");
export type Plano = "anual" | "mensal";
export const preco = (plano: Plano, now = new Date()) => plano === "mensal" ? 2490 : now < PRE_ATE ? 11990 : 17990;
const NOME: Record<Plano, string> = { anual: "Drope One · plano anual", mensal: "Drope One · plano mensal" };
/** O plano vai no começo do número do pedido (ex.: "anual-…"), assim não precisa de coluna nova. */
const planoDe = (order: string): Plano => (/^(renova-)?mensal-/.test(order) ? "mensal" : "anual");
/** Renovação de quem já tem conta: pedido começa com "renova-" e já nasce ligado à conta (purchases.user_id). */
const ehRenova = (order: string) => order.startsWith("renova-");
/** Teste grátis de 7 dias (sem pagar, sem cartão): pedido "teste-<hash do e-mail>", 1 teste por e-mail. */
const TESTE_DIAS = 7;
const ehTeste = (order: unknown) => typeof order === "string" && /^teste-[0-9a-f]{64}$/.test(order);

type Ref = { order_nsu?: string; transaction_nsu?: string; slug?: string };
const okRef = (r: Ref) => [r.order_nsu, r.transaction_nsu, r.slug].every((v) => typeof v === "string" && /^[\w.\-]{1,120}$/.test(v!));

/** Pergunta à InfinitePay se esse pagamento caiu mesmo. Guarda o resultado na tabela purchases. */
async function confere(r: Ref) {
  if (!okRef(r)) return { paid: false };
  const { data: row } = await db.from("purchases").select("*").eq("order_nsu", r.order_nsu!).maybeSingle();
  if (row?.status === "paid" && row.transaction_nsu === r.transaction_nsu) return { paid: true, row };
  const res = await fetch(`${IP}/payment_check`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ handle: HANDLE, order_nsu: r.order_nsu, transaction_nsu: r.transaction_nsu, slug: r.slug }),
  }).catch(() => null);
  const j = res ? await res.json().catch(() => ({})) : {};
  if (!(j?.success && j?.paid)) return { paid: false };
  const up = {
    order_nsu: r.order_nsu!, status: "paid", transaction_nsu: r.transaction_nsu!, slug: r.slug!,
    paid_amount: Number(j.paid_amount) || null, capture_method: j.capture_method ?? null, paid_at: row?.paid_at ?? new Date().toISOString(),
  };
  const { data } = await db.from("purchases").upsert(up).select("*").single();
  return { paid: true, row: data };
}

/** Teste grátis não tem pagamento: só confere se o pedido de teste existe. O resto passa pela InfinitePay. */
async function valida(b: Ref) {
  if (!ehTeste(b.order_nsu)) return confere(b);
  const { data: row } = await db.from("purchases").select("*").eq("order_nsu", b.order_nsu!).eq("status", "trial").maybeSingle();
  return row ? { paid: true, row } : { paid: false };
}

/** Manda e-mail pela caixa dropeone@dropestudio.com.br (Mail API da Hostinger). */
async function mandaEmail(to: string, subject: string, html: string, text: string) {
  const { data } = await db.from("app_secrets").select("value").eq("name", "mail").maybeSingle();
  let c: { token?: string; mailbox?: string; from_name?: string } = {};
  try { c = JSON.parse(data?.value ?? "{}"); } catch { /* sem config */ }
  if (!c.token || !c.mailbox) return { ok: false, error: "E-mail ainda não configurado." };
  const r = await fetch(`https://api.mail.hostinger.com/api/v1/mailboxes/${c.mailbox}/send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${c.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ to: [to], displayName: c.from_name ?? "Drope One", subject, html, text }),
  }).catch(() => null);
  if (!r) return { ok: false, error: "Sem conexão com o e-mail." };
  if (!r.ok) return { ok: false, error: `E-mail recusado (${r.status}): ${(await r.text()).slice(0, 300)}` };
  return { ok: true };
}

const firstName = (n: string) => n.trim().split(/\s+/)[0] ?? "";
const sha = async (t: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))).map((x) => x.toString(16).padStart(2, "0")).join("");
/** Código de 6 dígitos totalmente aleatório (gerador seguro do servidor). */
const novoCodigo = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
const CODE_MIN = 15, CODE_TRIES = 5;
/** Até quando o acesso foi pago: anual = 1 ano a partir do lançamento (ou de hoje, o que vier depois); mensal = 1 mês. */
const ate = (p: Plano, desde?: string | null) => {
  const base = Math.max(Date.now(), Date.parse("2027-01-01T03:00:00Z"), desde ? Date.parse(`${desde}T12:00:00Z`) : 0);
  const d = new Date(base); if (p === "anual") d.setFullYear(d.getFullYear() + 1); else d.setMonth(d.getMonth() + 1);
  return d.toISOString().slice(0, 10);
};
const hojeBR = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
const diasAte = (dia: string) => Math.round((Date.parse(`${dia}T12:00:00Z`) - Date.parse(`${hojeBR()}T12:00:00Z`)) / 86_400_000);
const AVISO_DIAS = 5;
/** Dia AAAA-MM-DD + n dias. */
const maisDias = (dia: string, n: number) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const u = new URL(req.url);

  // Aviso da InfinitePay (webhook). Não tem assinatura, então só serve de "lembrete": conferimos no payment_check.
  if (u.searchParams.get("hook") === "1") {
    const p = await req.json().catch(() => ({}));
    await confere({ order_nsu: p.order_nsu, transaction_nsu: p.transaction_nsu, slug: p.invoice_slug ?? p.slug });
    return json({ ok: true });
  }
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);
  const b = await req.json().catch(() => ({}));

  switch (b.action) {
    // Cria um link de pagamento só para este pedido, com volta para o cadastro.
    case "link":
    case "renew_link": {
      const plano: Plano = b.plano === "mensal" ? "mensal" : "anual";
      // Renovação: precisa estar logado; o pedido já fica preso à conta dessa pessoa.
      let dono: { id: string; email?: string } | null = null;
      if (b.action === "renew_link") {
        const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
        const { data: me } = await db.auth.getUser(token);
        if (!me?.user) return json({ error: "Entre na sua conta para renovar." }, 401);
        dono = { id: me.user.id, email: me.user.email };
      }
      const order_nsu = `${dono ? "renova-" : ""}${plano}-${crypto.randomUUID()}`;
      const price = preco(plano);
      // Com a chave de API da InfinitePay dá pra desligar o endereço de entrega (produto digital).
      const { data: k } = await db.from("app_secrets").select("value").eq("name", "infinitepay").maybeSingle();
      const apiKey = (k?.value as string | undefined)?.trim();
      await db.from("purchases").insert({ order_nsu, status: "pending", amount: price, ...(dono ? { user_id: dono.id, email: dono.email } : {}) });
      const cria = (key?: string) => fetch(`${IP}/links`, {
        method: "POST", headers: { "Content-Type": "application/json", ...(key ? { "X-Api-Key": key } : {}) },
        body: JSON.stringify({
          handle: HANDLE, order_nsu,
          items: [{ quantity: 1, price, description: NOME[plano] }],
          redirect_url: `${SITE}/cadastro`,
          webhook_url: `${SUPA}/functions/v1/compra?hook=1`,
          ...(key ? { options: { require_delivery_address: false } } : {}),
        }),
      }).catch(() => null);
      let r = await cria(apiKey);
      if (apiKey && !r?.ok) { console.log("chave da InfinitePay recusada", r?.status); r = await cria(); } // chave errada: cria sem ela
      const j = r ? await r.json().catch(() => ({})) : {};
      const url = j.url ?? j.link ?? j.checkout_url ?? j.data?.url;
      if (!url) { console.log("infinitepay links falhou", r?.status, JSON.stringify(j).slice(0, 800)); return json({ error: "Não consegui abrir o pagamento agora.", detail: j }, 502); }
      return json({ url });
    }
    // Teste grátis, passo 1: a pessoa digita o e-mail e recebe o código (igual à compra, mas sem pagamento).
    case "trial": {
      const email = String(b.email ?? "").trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Esse e-mail não parece certo." }, 400);
      const order_nsu = `teste-${await sha(`teste:${email}`)}`;
      const { data: row } = await db.from("purchases").select("*").eq("order_nsu", order_nsu).maybeSingle();
      if (row?.used_at) return json({ error: "Esse e-mail já usou o teste grátis. Para continuar, escolha um plano." }, 409);
      if (row?.code_sent_at && Date.now() - new Date(row.code_sent_at).getTime() < 30_000) return json({ error: "Espere uns segundinhos antes de pedir outro código." }, 429);
      const { data: ja } = await db.rpc("email_has_account", { e: email });
      if (ja === true) return json({ error: "Esse e-mail já tem conta. Entre com sua senha." }, 400);
      const code = novoCodigo();
      await db.from("purchases").upsert({
        order_nsu, status: "trial", amount: 0, email,
        code_hash: await sha(`${order_nsu}:${code}`), code_email: email, code_tries: 0, code_ok_at: null,
        code_sent_at: new Date().toISOString(), code_expires: new Date(Date.now() + CODE_MIN * 60_000).toISOString(),
      });
      const m = emailCodigo({ code, minutos: CODE_MIN });
      const sent = await mandaEmail(email, m.subject, m.html, m.text);
      if (!sent.ok) return json({ error: "Não consegui mandar o e-mail agora. Tente de novo em instantes." }, 502);
      return json({ ok: true, order_nsu });
    }
    // A tela de cadastro pergunta: esse pagamento é válido e ainda não virou conta?
    case "check": {
      const c = await confere(b);
      if (!c.paid) return json({ paid: false });
      return json({ paid: true, used: !!c.row?.used_at, renew: ehRenova(String(b.order_nsu)) });
    }
    // Passo 1: a pessoa digita só o e-mail. Mandamos um código de 6 dígitos pra ele.
    case "code": {
      const email = String(b.email ?? "").trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Esse e-mail não parece certo." }, 400);
      const c = await confere(b);
      if (!c.paid) return json({ error: "Não encontramos esse pagamento. Se você acabou de pagar, espere um minutinho e tente de novo." }, 402);
      if (c.row?.used_at) return json({ error: "Esse pagamento já criou uma conta. É só entrar com seu e-mail e senha.", used: true }, 409);
      if (c.row?.code_sent_at && Date.now() - new Date(c.row.code_sent_at).getTime() < 30_000) return json({ error: "Espere uns segundinhos antes de pedir outro código." }, 429);
      const { data: ja } = await db.rpc("email_has_account", { e: email });
      if (ja === true) return json({ error: "Esse e-mail já tem conta. Use outro ou entre com sua senha." }, 400);
      const code = novoCodigo();
      await db.from("purchases").update({
        code_hash: await sha(`${b.order_nsu}:${code}`), code_email: email, code_tries: 0, code_ok_at: null,
        code_sent_at: new Date().toISOString(), code_expires: new Date(Date.now() + CODE_MIN * 60_000).toISOString(),
      }).eq("order_nsu", b.order_nsu);
      const m = emailCodigo({ code, minutos: CODE_MIN });
      const sent = await mandaEmail(email, m.subject, m.html, m.text);
      if (!sent.ok) return json({ error: "Não consegui mandar o e-mail agora. Tente de novo em instantes." }, 502);
      return json({ ok: true });
    }
    // Passo 2: a pessoa cola o código que chegou.
    case "verify": {
      const code = String(b.code ?? "").replace(/\D/g, "");
      const c = await valida(b);
      const r = c.row;
      if (!c.paid || !r?.code_hash) return json({ error: "Peça o código primeiro." }, 400);
      if (r.used_at) return json({ error: "Esse pagamento já criou uma conta.", used: true }, 409);
      if (new Date(r.code_expires) < new Date()) return json({ error: "Esse código venceu. Peça um novo." }, 400);
      if ((r.code_tries ?? 0) >= CODE_TRIES) return json({ error: "Muitas tentativas. Peça um novo código." }, 429);
      if ((await sha(`${b.order_nsu}:${code}`)) !== r.code_hash) {
        await db.from("purchases").update({ code_tries: (r.code_tries ?? 0) + 1 }).eq("order_nsu", b.order_nsu);
        return json({ error: "Código errado. Confira no e-mail e tente de novo." }, 400);
      }
      await db.from("purchases").update({ code_ok_at: new Date().toISOString() }).eq("order_nsu", b.order_nsu);
      return json({ ok: true, email: r.code_email });
    }
    // Passo 3: com o e-mail confirmado, a pessoa cria a senha. A conta nasce e chega o e-mail de boas-vindas.
    // (Nome, nascimento, cidade e mascote ela preenche logo depois, na tela "Vamos nos conhecer".)
    case "signup": {
      const password = String(b.password ?? "");
      if (password.length < 8) return json({ error: "A senha precisa de pelo menos 8 caracteres." }, 400);
      const teste = ehTeste(b.order_nsu);
      const c = await valida(b);
      if (!c.paid) return json({ error: "Não encontramos esse pagamento." }, 402);
      const r = c.row;
      if (!r?.code_ok_at || !r.code_email) return json({ error: "Confirme o código do e-mail primeiro." }, 400);
      if (Date.now() - new Date(r.code_ok_at).getTime() > 60 * 60_000) return json({ error: "Demorou demais. Peça um novo código." }, 400);
      const email = r.code_email as string;
      // "Pega" o pagamento de uma vez só: se duas abas tentarem, só uma ganha.
      const { data: claim } = await db.from("purchases").update({ used_at: new Date().toISOString(), email })
        .eq("order_nsu", b.order_nsu).in("status", ["paid", "trial"]).is("used_at", null).select("order_nsu").maybeSingle();
      if (!claim) return json({ error: "Esse pagamento já criou uma conta. É só entrar com seu e-mail e senha.", used: true }, 409);
      await db.from("signup_allowlist").upsert({ email });
      const app_metadata = teste
        ? { trial_order: b.order_nsu, plan: "teste", paid_until: maisDias(hojeBR(), TESTE_DIAS) }
        : { paid_order: b.order_nsu, plan: planoDe(String(b.order_nsu)), paid_until: ate(planoDe(String(b.order_nsu))) };
      const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, app_metadata });
      // Plano e vencimento ficam em app_metadata: só o servidor muda. (user_metadata a própria pessoa conseguiria editar.)
      if (error) {
        await db.from("signup_allowlist").delete().eq("email", email);
        await db.from("purchases").update({ used_at: null, email: null }).eq("order_nsu", b.order_nsu);
        return json({ error: /already|registered|exists/i.test(error.message) ? "Esse e-mail já tem conta. Entre com sua senha." : error.message }, 400);
      }
      await db.from("purchases").update({ user_id: data.user.id, code_hash: null }).eq("order_nsu", b.order_nsu);
      const m = teste ? emailTeste({ dia: app_metadata.paid_until, site: SITE }) : emailObrigado({ nome: "", email, site: SITE, valor: r.paid_amount ?? r.amount ?? null });
      const sent = await mandaEmail(email, m.subject, m.html, m.text);
      await db.from("purchases").update({ email_sent: sent.ok, email_error: sent.ok ? null : sent.error }).eq("order_nsu", b.order_nsu);
      return json({ ok: true, email, email_sent: sent.ok });
    }
    // Renovação paga: estende a data da conta ligada ao pedido (a partir do vencimento atual, se ainda não venceu).
    case "renew": {
      const c = await confere(b);
      if (!c.paid || !ehRenova(String(b.order_nsu)) || !c.row?.user_id) return json({ error: "Não encontramos esse pagamento." }, 402);
      const { data: claim } = await db.from("purchases").update({ used_at: new Date().toISOString() })
        .eq("order_nsu", b.order_nsu).eq("status", "paid").is("used_at", null).select("user_id").maybeSingle();
      if (!claim) return json({ ok: true, already: true });
      const { data: u } = await db.auth.admin.getUserById(claim.user_id);
      if (!u?.user) return json({ error: "Conta não encontrada." }, 404);
      const plano = planoDe(String(b.order_nsu));
      const am = u.user.app_metadata ?? {};
      const paid_until = ate(plano, am.paid_until);
      await db.auth.admin.updateUserById(u.user.id, { app_metadata: { ...am, plan: plano, paid_until, reminded_for: null } });
      return json({ ok: true, paid_until, plan: plano });
    }
    // Rodado 1x por dia (pg_cron): avisa por e-mail quem vence nos próximos dias. Cada vencimento só recebe 1 aviso.
    case "remind": {
      let page = 1, enviados = 0;
      for (;;) {
        const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
        if (error || !data.users.length) break;
        for (const u of data.users) {
          const md = u.app_metadata ?? {};
          const dia = md.paid_until as string | undefined;
          if (!dia || !u.email || md.reminded_for === dia || md.role === "admin") continue;
          const dias = diasAte(dia);
          const teste = md.plan === "teste";
          // Teste grátis: avisa 2 dias antes de acabar (5 dias antes seria logo no 2º dia de uso).
          if (dias < 0 || dias > (teste ? 2 : AVISO_DIAS)) continue;
          const m = emailAviso({ dias, dia, plano: teste ? "teste" : md.plan === "mensal" ? "mensal" : "anual", site: SITE });
          const s = await mandaEmail(u.email, m.subject, m.html, m.text);
          if (s.ok) { enviados++; await db.auth.admin.updateUserById(u.id, { app_metadata: { ...md, reminded_for: dia } }); }
        }
        if (data.users.length < 1000) break;
        page++;
      }
      return json({ ok: true, enviados });
    }
    default:
      return json({ error: "Pedido inválido." }, 400);
  }
});
