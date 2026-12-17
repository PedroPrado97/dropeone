"use client";
// Tela de cadastro de quem acabou de pagar a pré-venda. A InfinitePay devolve a pessoa pra cá com os dados do pagamento
// no endereço; o servidor confere com a InfinitePay antes de liberar a conta.
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { t } from "@/lib/i18n";
import { landingUrl } from "@/lib/landing";
import { useLang } from "@/lib/useLang";
import LangPicker from "./LangPicker";
import Duo from "./Duo";

type Ref = { order_nsu: string; transaction_nsu: string; slug: string };
type Fase = "conferindo" | "email" | "codigo" | "senha" | "usado" | "naopago" | "semcompra" | "pronto" | "renovado";

async function chama(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("compra", { body });
  if (data) return data;
  try { return (await (error as { context?: Response })?.context?.json()) ?? {}; } catch { return { error: t("Não deu certo agora. Tente de novo.") }; }
}

/** teste = teste grátis de 7 dias: começa direto no e-mail, sem pagamento. */
export default function CriarConta({ teste = false }: { teste?: boolean }) {
  useLang();
  const [ref, setRef] = useState<Ref | null>(null);
  const [fase, setFase] = useState<Fase>(teste ? "email" : "conferindo");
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
    if (teste) return;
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
    if (!d?.ok) { setMsg(String(d?.error ?? t("Não deu certo agora. Tente de novo."))); return; }
    next(d);
  }

  // Teste grátis: o próprio pedido do código cria o "pedido de teste" (1 por e-mail) e devolve o número dele.
  async function pedirTeste(e: React.FormEvent | null) {
    e?.preventDefault();
    setBusy(true); setMsg(""); setInfo("");
    const d = await chama({ action: "trial", email });
    setBusy(false);
    if (!d?.ok) { setMsg(String(d?.error ?? t("Não deu certo agora. Tente de novo."))); return; }
    setRef({ order_nsu: String(d.order_nsu), transaction_nsu: "", slug: "" });
    setCode(""); setFase("codigo"); if (!e) setInfo(t("Mandamos um código novo."));
  }
  const pedirCodigo = (e: React.FormEvent | null) => teste ? pedirTeste(e) : passo(e, { action: "code", email }, () => { setCode(""); setFase("codigo"); if (!e) setInfo(t("Mandamos um código novo.")); });
  const conferirCodigo = (e: React.FormEvent) => passo(e, { action: "verify", code }, () => setFase("senha"));
  const criar = (e: React.FormEvent) => passo(e, { action: "signup", password: pass }, async (d) => {
    setFase("pronto");
    await supabase.auth.signInWithPassword({ email: String(d.email), password: pass });
    setTimeout(() => { window.location.href = "/"; }, 1800);
  });

  return (
    <div className="auth cc">
      <div className="cc-box">
        <LangPicker compact />
        <img src="/droppex-icon.png" alt="" width={64} height={64} className="cc-logo" />
        {fase === "conferindo" && <><h1>{t("Conferindo seu pagamento…")}</h1><p>{t("Só um instante.")}</p></>}

        {fase === "email" && <>
          <h1>{teste ? t("Teste grátis por 7 dias") : t("Entre para o Drope One")}</h1>
          <p>{teste ? t("Use tudo do Drope One de graça por 7 dias. Sem cartão e sem compromisso. Qual e-mail você quer usar?") : t("Pagamento confirmado! Qual e-mail você quer usar na sua conta?")}</p>
          <form onSubmit={pedirCodigo} className="cc-form">
            <label className="cc-f"><span>{t("Seu e-mail")}</span><input type="email" required autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <button className="cc-btn" disabled={busy}>{busy ? t("Enviando…") : t("Receber código")}</button>
            {msg && <p className="err" role="alert">{msg}</p>}
          </form>
        </>}

        {fase === "codigo" && <>
          <h1>{t("Confira seu e-mail")}</h1>
          <p>{t("Mandamos um código de 6 números para")} <b>{email}</b>. {t("Cole aqui embaixo.")}</p>
          <form onSubmit={conferirCodigo} className="cc-form">
            <label className="cc-f"><span>{t("Código")}</span><input className="cc-code" required inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}"
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} /></label>
            <button className="cc-btn" disabled={busy || code.length < 6}>{busy ? t("Conferindo…") : t("Confirmar")}</button>
            {msg && <p className="err" role="alert">{msg}</p>}
            {info && <p className="cc-legal">{info}</p>}
            <p className="cc-legal">{t("Não chegou? Olhe no spam ou")} <button type="button" className="cc-lnk" disabled={busy} onClick={() => pedirCodigo(null)}>{t("mande de novo")}</button> · <button type="button" className="cc-lnk" onClick={() => { setFase("email"); setMsg(""); }}>{t("trocar e-mail")}</button></p>
          </form>
        </>}

        {fase === "senha" && <>
          <h1 className="duo-h">{t("E-mail confirmado")} <Duo e="✅" size="0.9em" /></h1>
          <p>{t("Agora crie uma senha para entrar no Drope One.")}</p>
          <form onSubmit={criar} className="cc-form">
            <label className="cc-f"><span>{t("Crie uma senha")}</span>
              <input type={ver ? "text" : "password"} required minLength={8} autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} />
              <button type="button" className="cc-ver" onClick={() => setVer(!ver)}>{ver ? t("Esconder") : t("Mostrar")}</button>
            </label>
            <small className="cc-dica">{t("Pelo menos 8 caracteres.")}</small>
            <button className="cc-btn" disabled={busy}>{busy ? t("Criando…") : t("Criar conta")}</button>
            {msg && <p className="err" role="alert">{msg}</p>}
            <p className="cc-legal">{t("Ao criar a conta, você concorda com os")} <a href="/termos" target="_blank">{t("Termos de Uso")}</a> {t("e a")} <a href="/privacidade" target="_blank">{t("Política de Privacidade")}</a>.</p>
          </form>
        </>}

        {fase === "pronto" && <><h1 className="duo-h">{teste ? t("Seu teste grátis começou!") : t("Conta criada!")} <Duo e="🎉" size="0.9em" /></h1><p>{t("Mandamos um e-mail de boas-vindas pra você. Agora vamos nos conhecer…")}</p></>}

        {fase === "renovado" && <><h1 className="duo-h">{t("Plano renovado!")} <Duo e="🎉" size="0.9em" /></h1><p>{t("Obrigado por continuar com a gente. Voltando pro seu Drope One…")}</p></>}

        {fase === "usado" && <><h1>{t("Sua conta já existe")}</h1><p>{t("Esse pagamento já virou uma conta. É só entrar com seu e-mail e senha.")}</p><a className="cc-btn" href="/">{t("Fazer login")}</a></>}

        {fase === "naopago" && <><h1>{t("Ainda não vimos seu pagamento")}</h1><p>{t("Se você acabou de pagar (principalmente no Pix), pode levar um minutinho para cair.")}</p>
          <button className="cc-btn" onClick={() => ref && conferir(ref)}>{t("Conferir de novo")}</button></>}

        {fase === "semcompra" && <><h1>{t("Entre para o Drope One")}</h1><p>{t("Para criar sua conta, primeiro garanta seu acesso na pré-venda.")}</p><a className="cc-btn" href={landingUrl()}>{t("Garantir meu acesso")}</a><a className="cc-btn cc-btn2" href="/teste">{t("Testar grátis por 7 dias")}</a></>}

        {teste && fase === "email" && <p className="cc-legal">{t("Depois dos 7 dias, o acesso fica pausado até você escolher um plano. Nada é cobrado sozinho e nada é apagado.")}</p>}
        {fase !== "pronto" && fase !== "renovado" && <p className="cc-alt">{t("Já tem uma conta?")} <a href="/">{t("Faça login")}</a></p>}
      </div>
    </div>
  );
}
