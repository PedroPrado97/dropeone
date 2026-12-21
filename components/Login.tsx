"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { toLoginEmail } from "@/lib/login";
import { SUPORTE_URL } from "@/lib/suporte";
import { t, lang } from "@/lib/i18n";
import { companyLine } from "@/lib/owner";
import { landingUrl } from "@/lib/landing";
import LangPicker from "./LangPicker";
import EsqueciSenha from "./EsqueciSenha";

export default function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg("");
    const res = mode === "in"
      ? await supabase.auth.signInWithPassword({ email: toLoginEmail(email), password: pass })
      : await supabase.auth.signUp({ email, password: pass, options: { emailRedirectTo: window.location.origin } });
    setBusy(false);
    if (res.error) { setMsg(traduz(res.error.message)); return; }
    if (mode === "up" && !res.data.session) setMsg(t("Conta criada. Confirme pelo link que chegou no seu e-mail e depois entre aqui."));
  }

  if (forgot) return <EsqueciSenha login={email} onBack={(m) => { setForgot(false); setPass(""); setMsg(m ?? ""); }} />;
  return (
    <div className="auth">
      <form onSubmit={submit}>
        <LangPicker compact />
        <img src="/droppex-icon.png" alt="" width={56} height={56} style={{ display: "block", objectFit: "contain" }} />
        <h1>Drope One</h1>
        <p>{mode === "in" ? t("Entre no seu Drope One.") : t("Crie seu acesso. Só você vê seus dados.")}</p>
        <input type={mode === "in" ? "text" : "email"} required autoComplete={mode === "in" ? "username" : "email"} autoCapitalize="none" autoCorrect="off" placeholder={mode === "in" ? t("E-mail ou usuário") : t("Seu e-mail")} value={email} onChange={(e) => setEmail(e.target.value)} />
        <input type="password" required minLength={6} autoComplete={mode === "in" ? "current-password" : "new-password"} placeholder={t("Senha")} value={pass} onChange={(e) => setPass(e.target.value)} />
        <button className="btn" disabled={busy}>{busy ? t("Aguarde…") : mode === "in" ? t("Entrar") : t("Criar conta")}</button>
        {mode === "in" && <button type="button" className="auth-lnk" onClick={() => setForgot(true)}>{t("Esqueci minha senha")}</button>}
        {msg && <p className="err" role="alert">{msg}</p>}
        <p className="legal-note">{t("Ao entrar, você concorda com os")} <a href={`/termos${lq()}`} target="_blank">{t("Termos de Uso")}</a> {t("e a")} <a href={`/privacidade${lq()}`} target="_blank">{t("Política de Privacidade")}</a>. <a href={`/perguntas${lq()}`} target="_blank">{t("Perguntas e respostas")}</a></p>
        <p className="legal-note">{t("Ainda não tem conta?")} <a href={landingUrl()}>{t("Garanta seu acesso")}</a></p>
        <p className="legal-note">{t("Precisa de ajuda?")} <a href={SUPORTE_URL} target="_blank" rel="noopener noreferrer">{t("Fale com o suporte no WhatsApp")}</a>.</p>
        <p className="company-line">{companyLine()}</p>
      </form>
    </div>
  );
}

const lq = () => (lang() === "pt" ? "" : `?lang=${lang()}`);

function traduz(m: string) {
  if (/banned/i.test(m)) return t("Seu acesso está pausado. Fale com o Drope.");
  if (/Invalid login/i.test(m)) return t("Usuário, e-mail ou senha incorretos.");
  if (/Email not confirmed/i.test(m)) return t("Confirme seu e-mail pelo link que enviamos antes de entrar.");
  if (/Cadastro fechado|Database error saving new user/i.test(m)) return t("O Drope One é só para convidados.");
  if (/already registered/i.test(m)) return t("Esse e-mail já tem conta. Entre com sua senha.");
  if (/rate limit/i.test(m)) return t("Muitas tentativas. Espere alguns minutos e tente de novo.");
  return m;
}
