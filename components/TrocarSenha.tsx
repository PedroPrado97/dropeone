"use client";
import { useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { isUserLogin } from "@/lib/login";
import { pedeSenha } from "@/lib/senha";
import { t } from "@/lib/i18n";

/** Ajustes > Conta: trocar a senha e, para quem entra só com nome de usuário, cadastrar o e-mail de recuperação. */
export default function TrocarSenha({ session, say }: { session: Session; say: (m: string) => void }) {
  const [open, setOpen] = useState<"" | "senha" | "email" | "codigo">("");
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [nova2, setNova2] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [ver, setVer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const recuperacao = session.user.app_metadata?.recovery_email as string | undefined;
  const tipo = ver ? "text" : "password";

  function abre(o: typeof open) { setOpen(o); setAtual(""); setNova(""); setNova2(""); setEmail(""); setCode(""); setErr(""); setVer(false); }

  async function envia(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (open === "senha" && nova !== nova2) return setErr(t("As duas senhas não estão iguais."));
    setBusy(true);
    const d = await pedeSenha(open === "senha" ? { action: "change", current: atual, password: nova }
      : open === "email" ? { action: "recovery", current: atual, email } : { action: "recovery_ok", code });
    if (!d.ok) { setBusy(false); return setErr(d.error!); }
    if (open === "senha") {
      // O servidor desconectou todos os aparelhos; este entra de novo na hora com a senha nova.
      await supabase.auth.signInWithPassword({ email: d.email!, password: nova });
      say(t("Senha trocada. Os outros aparelhos vão precisar entrar de novo.")); abre("");
    } else if (open === "email") { setOpen("codigo"); setAtual(""); }
    else { await supabase.auth.refreshSession(); say(t("E-mail confirmado. Se esquecer a senha, o código vai para ele.")); abre(""); }
    setBusy(false);
  }

  return (
    <>
      {open === "" && <button className="ghost" style={{ marginTop: 12, display: "block" }} onClick={() => abre("senha")}>{t("Trocar senha")}</button>}
      {isUserLogin(session.user.email ?? "") && open !== "senha" && (
        <div style={{ marginTop: 14 }}>
          <b style={{ fontSize: 15 }}>{t("E-mail de recuperação")}</b>
          <p style={{ fontSize: 14, margin: "4px 0 8px" }}>{recuperacao ? t("Se você esquecer a senha, o código vai para {e}.", { e: recuperacao }) : t("Você entra com nome de usuário. Cadastre um e-mail seu para conseguir trocar a senha se um dia esquecer.")}</p>
          {open === "" && <button className="ghost" onClick={() => abre("email")}>{recuperacao ? t("Trocar e-mail") : t("Cadastrar e-mail")}</button>}
        </div>
      )}
      {open !== "" && (
        <form className="ts-form" onSubmit={envia}>
          {open === "email" && <input className="field" type="email" required autoComplete="email" autoCapitalize="none" placeholder={t("Seu e-mail")} aria-label={t("Seu e-mail")} value={email} onChange={(e) => setEmail(e.target.value)} />}
          {open !== "codigo" && <input className="field" type={tipo} required autoComplete="current-password" placeholder={t("Senha atual")} aria-label={t("Senha atual")} value={atual} onChange={(e) => setAtual(e.target.value)} />}
          {open === "senha" && <>
            <input className="field" type={tipo} required minLength={8} autoComplete="new-password" placeholder={t("Senha nova (8 caracteres ou mais)")} aria-label={t("Senha nova (8 caracteres ou mais)")} value={nova} onChange={(e) => setNova(e.target.value)} />
            <input className="field" type={tipo} required minLength={8} autoComplete="new-password" placeholder={t("Repita a senha nova")} aria-label={t("Repita a senha nova")} value={nova2} onChange={(e) => setNova2(e.target.value)} />
          </>}
          {open === "codigo" && <>
            <p style={{ fontSize: 14, margin: 0 }}>{t("Mandamos um código de 6 números para")} <b>{email}</b>.</p>
            <input className="field" required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" placeholder={t("Código de 6 números")} aria-label={t("Código de 6 números")} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} />
          </>}
          {open !== "codigo" && <label className="ts-ver"><input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} /> {t("Mostrar senha")}</label>}
          {err && <p className="ts-err" role="alert">{err}</p>}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="ghost" disabled={busy} onClick={() => abre("")}>{t("Cancelar")}</button>
            <button className="btn" disabled={busy}>{busy ? t("Aguarde…") : open === "senha" ? t("Salvar senha nova") : open === "email" ? t("Receber código") : t("Confirmar")}</button>
          </div>
        </form>
      )}
    </>
  );
}
