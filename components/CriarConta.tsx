"use client";
// Tela de cadastro de quem acabou de pagar a pré-venda. A InfinitePay devolve a pessoa pra cá com os dados do pagamento
// no endereço; o servidor confere com a InfinitePay antes de liberar a conta.
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Ref = { order_nsu: string; transaction_nsu: string; slug: string };
type Fase = "conferindo" | "email" | "codigo" | "senha" | "usado" | "naopago" | "semcompra" | "pronto" | "renovado";

async function chama(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("compra", { body });
  if (data) return data;
  try { return (await (error as { context?: Response })?.context?.json()) ?? {}; } catch { return { error: "Não deu certo agora. Tente de novo." }; }
}

export default function CriarConta() {
  const [ref, setRef] = useState<Ref | null>(null);
  const [fase, setFase] = useState<Fase>("conferindo");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [pass, setPass] = useState("");
  const [ver, setVer] = useState(false);
  const [msg, setMsg] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  async function conferir(r: Ref) {
    setFase("conferindo"); setMsg("");
    const d = await chama({ action: "check", ...r });
    if (d?.paid && d.renew) {
      // Renovação de quem já tem conta: só estende a data e volta pro Drope One.
      const r2 = await chama({ action: "renew", ...r });
      if (r2?.ok) { setFase("renovado"); await supabase.auth.refreshSession(); setTimeout(() => { window.location.href = "/"; }, 2200); return; }
    }
    setFase(d?.paid ? (d.used ? "usado" : "email") : "naopago");
  }

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const r = { order_nsu: p.get("order_nsu") ?? "", transaction_nsu: p.get("transaction_nsu") ?? "", slug: p.get("slug") ?? "" };
    if (!r.order_nsu || !r.transaction_nsu || !r.slug) { setFase("semcompra"); return; }
    setRef(r); conferir(r);
  }, []);

  async function passo(e: React.FormEvent | null, body: Record<string, unknown>, next: (d: Record<string, unknown>) => void) {
    e?.preventDefault(); if (!ref) return;
    setBusy(true); setMsg(""); setInfo("");
    const d = await chama({ ...ref, ...body });
    setBusy(false);
    if (d?.used) { setFase("usado"); return; }
    if (!d?.ok) { setMsg(String(d?.error ?? "Não deu certo agora. Tente de novo.")); return; }
    next(d);
  }

  const pedirCodigo = (e: React.FormEvent | null) => passo(e, { action: "code", email }, () => { setCode(""); setFase("codigo"); if (!e) setInfo("Mandamos um código novo."); });
  const conferirCodigo = (e: React.FormEvent) => passo(e, { action: "verify", code }, () => setFase("senha"));
  const criar = (e: React.FormEvent) => passo(e, { action: "signup", password: pass }, async (d) => {
    setFase("pronto");
    await supabase.auth.signInWithPassword({ email: String(d.email), password: pass });
    setTimeout(() => { window.location.href = "/"; }, 1800);
  });

  return (
    <div className="auth cc">
      <div className="cc-box">
        <img src="/droppex-icon.png" alt="" width={64} height={64} className="cc-logo" />
        {fase === "conferindo" && <><h1>Conferindo seu pagamento…</h1><p>Só um instante.</p></>}

        {fase === "email" && <>
          <h1>Entre para o Drope One</h1>
          <p>Pagamento confirmado! Qual e-mail você quer usar na sua conta?</p>
          <form onSubmit={pedirCodigo} className="cc-form">
            <label className="cc-f"><span>Seu e-mail</span><input type="email" required autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <button className="cc-btn" disabled={busy}>{busy ? "Enviando…" : "Receber código"}</button>
            {msg && <p className="err" role="alert">{msg}</p>}
          </form>
        </>}

        {fase === "codigo" && <>
          <h1>Confira seu e-mail</h1>
          <p>Mandamos um código de 6 números para <b>{email}</b>. Cole aqui embaixo.</p>
          <form onSubmit={conferirCodigo} className="cc-form">
            <label className="cc-f"><span>Código</span><input className="cc-code" required inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}"
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} /></label>
            <button className="cc-btn" disabled={busy || code.length < 6}>{busy ? "Conferindo…" : "Confirmar"}</button>
            {msg && <p className="err" role="alert">{msg}</p>}
            {info && <p className="cc-legal">{info}</p>}
            <p className="cc-legal">Não chegou? Olhe no spam ou <button type="button" className="cc-lnk" disabled={busy} onClick={() => pedirCodigo(null)}>mande de novo</button> · <button type="button" className="cc-lnk" onClick={() => { setFase("email"); setMsg(""); }}>trocar e-mail</button></p>
          </form>
        </>}

        {fase === "senha" && <>
          <h1>E-mail confirmado ✅</h1>
          <p>Agora crie uma senha para entrar no Drope One.</p>
          <form onSubmit={criar} className="cc-form">
            <label className="cc-f"><span>Crie uma senha</span>
              <input type={ver ? "text" : "password"} required minLength={8} autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} />
              <button type="button" className="cc-ver" onClick={() => setVer(!ver)}>{ver ? "Esconder" : "Mostrar"}</button>
            </label>
            <small className="cc-dica">Pelo menos 8 caracteres.</small>
            <button className="cc-btn" disabled={busy}>{busy ? "Criando…" : "Criar conta"}</button>
            {msg && <p className="err" role="alert">{msg}</p>}
            <p className="cc-legal">Ao criar a conta, você concorda com os <a href="/termos" target="_blank">Termos de Uso</a> e a <a href="/privacidade" target="_blank">Política de Privacidade</a>.</p>
          </form>
        </>}

        {fase === "pronto" && <><h1>Conta criada! 🎉</h1><p>Mandamos um e-mail de boas-vindas pra você. Agora vamos nos conhecer…</p></>}

        {fase === "renovado" && <><h1>Plano renovado! 🎉</h1><p>Obrigado por continuar com a gente. Voltando pro seu Drope One…</p></>}

        {fase === "usado" && <><h1>Sua conta já existe</h1><p>Esse pagamento já virou uma conta. É só entrar com seu e-mail e senha.</p><a className="cc-btn" href="/">Fazer login</a></>}

        {fase === "naopago" && <><h1>Ainda não vimos seu pagamento</h1><p>Se você acabou de pagar (principalmente no Pix), pode levar um minutinho para cair.</p>
          <button className="cc-btn" onClick={() => ref && conferir(ref)}>Conferir de novo</button></>}

        {fase === "semcompra" && <><h1>Entre para o Drope One</h1><p>Para criar sua conta, primeiro garanta seu acesso na pré-venda.</p><a className="cc-btn" href="/comprar">Garantir meu acesso</a></>}

        {fase !== "pronto" && fase !== "renovado" && <p className="cc-alt">Já tem uma conta? <a href="/">Faça login</a></p>}
      </div>
    </div>
  );
}
