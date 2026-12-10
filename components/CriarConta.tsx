"use client";
// Tela de cadastro de quem acabou de pagar a pré-venda. A InfinitePay devolve a pessoa pra cá com os dados do pagamento
// no endereço; o servidor confere com a InfinitePay antes de liberar a conta.
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Ref = { order_nsu: string; transaction_nsu: string; slug: string };
type Fase = "conferindo" | "form" | "usado" | "naopago" | "semcompra" | "pronto";

export default function CriarConta() {
  const [ref, setRef] = useState<Ref | null>(null);
  const [fase, setFase] = useState<Fase>("conferindo");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [ver, setVer] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function conferir(r: Ref) {
    setFase("conferindo"); setMsg("");
    const { data } = await supabase.functions.invoke("compra", { body: { action: "check", ...r } });
    setFase(data?.paid ? (data.used ? "usado" : "form") : "naopago");
  }

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const r = { order_nsu: p.get("order_nsu") ?? "", transaction_nsu: p.get("transaction_nsu") ?? "", slug: p.get("slug") ?? "" };
    if (!r.order_nsu || !r.transaction_nsu || !r.slug) { setFase("semcompra"); return; }
    setRef(r); conferir(r);
  }, []);

  async function criar(e: React.FormEvent) {
    e.preventDefault(); if (!ref) return;
    setBusy(true); setMsg("");
    const { data, error } = await supabase.functions.invoke("compra", { body: { action: "signup", ...ref, name: nome, email, password: pass } });
    let erro = data?.error as string | undefined;
    if (error && !erro) { try { erro = (await (error as { context?: Response }).context?.json())?.error; } catch { /* */ } }
    if (!data?.ok) { setBusy(false); setMsg(erro ?? "Não deu certo agora. Tente de novo."); return; }
    setFase("pronto");
    await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: pass });
    setTimeout(() => { window.location.href = "/"; }, 2200);
  }

  return (
    <div className="auth cc">
      <div className="cc-box">
        <img src="/droppex-icon.png" alt="" width={64} height={64} className="cc-logo" />
        {fase === "conferindo" && <><h1>Conferindo seu pagamento…</h1><p>Só um instante.</p></>}

        {fase === "form" && <>
          <h1>Entre para o Drope One</h1>
          <p>Pagamento confirmado! Agora crie sua conta.</p>
          <form onSubmit={criar} className="cc-form">
            <label className="cc-f"><span>Seu nome</span><input required autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} /></label>
            <label className="cc-f"><span>E-mail</span><input type="email" required autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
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

        {fase === "pronto" && <><h1>Conta criada! 🎉</h1><p>Mandamos um e-mail de boas-vindas com seu login para <b>{email}</b>. Entrando…</p></>}

        {fase === "usado" && <><h1>Sua conta já existe</h1><p>Esse pagamento já virou uma conta. É só entrar com seu e-mail e senha.</p><a className="cc-btn" href="/">Fazer login</a></>}

        {fase === "naopago" && <><h1>Ainda não vimos seu pagamento</h1><p>Se você acabou de pagar (principalmente no Pix), pode levar um minutinho para cair.</p>
          <button className="cc-btn" onClick={() => ref && conferir(ref)}>Conferir de novo</button></>}

        {fase === "semcompra" && <><h1>Entre para o Drope One</h1><p>Para criar sua conta, primeiro garanta seu acesso na pré-venda.</p><a className="cc-btn" href="/comprar">Garantir meu acesso</a></>}

        {fase !== "pronto" && <p className="cc-alt">Já tem uma conta? <a href="/">Faça login</a></p>}
      </div>
    </div>
  );
}
