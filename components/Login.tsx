"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";

export default function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg("");
    const res = mode === "in"
      ? await supabase.auth.signInWithPassword({ email, password: pass })
      : await supabase.auth.signUp({ email, password: pass, options: { emailRedirectTo: window.location.origin } });
    setBusy(false);
    if (res.error) { setMsg(traduz(res.error.message)); return; }
    if (mode === "up" && !res.data.session) setMsg("Conta criada. Confirme pelo link que chegou no seu e-mail e depois entre aqui.");
  }

  return (
    <div className="auth">
      <form onSubmit={submit}>
        <span className="logo" style={{ width: 44, height: 44, borderRadius: 12, display: "grid", placeItems: "center" }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2"><circle cx="12" cy="12" r="3" /><circle cx="12" cy="12" r="8" strokeDasharray="3 3" /></svg>
        </span>
        <h1>Sinapse</h1>
        <p>{mode === "in" ? "Entre no seu segundo cérebro." : "Crie seu acesso. Só você vê seus dados."}</p>
        <input type="email" required autoComplete="email" placeholder="Seu e-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input type="password" required minLength={6} autoComplete={mode === "in" ? "current-password" : "new-password"} placeholder="Senha" value={pass} onChange={(e) => setPass(e.target.value)} />
        <button className="btn" disabled={busy}>{busy ? "Aguarde…" : mode === "in" ? "Entrar" : "Criar conta"}</button>
        {msg && <p className="err" role="alert">{msg}</p>}
        <button type="button" className="link" onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(""); }}>
          {mode === "in" ? "Primeira vez? Criar conta" : "Já tenho conta"}
        </button>
      </form>
    </div>
  );
}

function traduz(m: string) {
  if (/Invalid login/i.test(m)) return "E-mail ou senha incorretos.";
  if (/Email not confirmed/i.test(m)) return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  if (/already registered/i.test(m)) return "Esse e-mail já tem conta. Entre com sua senha.";
  if (/rate limit/i.test(m)) return "Muitas tentativas. Espere alguns minutos e tente de novo.";
  return m;
}
