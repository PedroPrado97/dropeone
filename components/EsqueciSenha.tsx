"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { toLoginEmail } from "@/lib/login";
import { pedeSenha } from "@/lib/senha";
import { SUPORTE_URL } from "@/lib/suporte";
import { t } from "@/lib/i18n";
import LangPicker from "./LangPicker";

/** Tela de entrar > Esqueci minha senha: código no e-mail + senha nova. Só serve para conta que já existe. */
export default function EsqueciSenha({ login: inicial, onBack }: { login: string; onBack: (msg?: string) => void }) {
  const [login, setLogin] = useState(inicial);
  const [enviado, setEnviado] = useState(false);
  const [code, setCode] = useState("");
  const [pass, setPass] = useState("");
  const [pass2, setPass2] = useState("");
  const [ver, setVer] = useState(false);
  const [msg, setMsg] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [falta, setFalta] = useState(0);

  useEffect(() => {
    if (!falta) return;
    const id = setTimeout(() => setFalta(falta - 1), 1000);
    return () => clearTimeout(id);
  }, [falta]);

  async function pedir(e?: React.FormEvent) {
    e?.preventDefault(); setBusy(true); setMsg(""); setInfo("");
    const d = await pedeSenha({ action: "forgot", login: toLoginEmail(login) });
    setBusy(false);
    if (!d.ok) return setMsg(d.error!);
    setCode(""); setFalta(60);
    if (enviado) setInfo(t("Se a conta existir, mandamos um código novo. O anterior não vale mais."));
    setEnviado(true);
  }
  async function salvar(e: React.FormEvent) {
    e.preventDefault(); setMsg(""); setInfo("");
    if (pass !== pass2) return setMsg(t("As duas senhas não estão iguais."));
    setBusy(true);
    const d = await pedeSenha({ action: "reset", login: toLoginEmail(login), code, password: pass });
    if (!d.ok) { setBusy(false); return setMsg(d.error!); }
    const { error } = await supabase.auth.signInWithPassword({ email: d.email!, password: pass });
    if (error) onBack(t("Senha trocada! Entre com a senha nova.")); // deu certo: a tela muda sozinha com o login
  }

  return (
    <div className="auth">
      <form onSubmit={enviado ? salvar : pedir} key={enviado ? "nova" : "pedir"}>
        <LangPicker compact />
        <img src="/droppex-icon.png" alt="" width={56} height={56} style={{ display: "block", objectFit: "contain" }} />
        <h1 style={{ fontSize: 28 }}>{enviado ? t("Criar senha nova") : t("Esqueci minha senha")}</h1>
        {!enviado && <>
          <p>{t("Escreva o e-mail ou usuário que você usa para entrar. Mandamos um código para o seu e-mail.")}</p>
          <input required autoFocus autoComplete="username" autoCapitalize="none" autoCorrect="off" placeholder={t("E-mail ou usuário")} aria-label={t("E-mail ou usuário")} value={login} onChange={(e) => setLogin(e.target.value)} />
          <button className="btn" disabled={busy}>{busy ? t("Enviando…") : t("Receber código")}</button>
        </>}
        {enviado && <>
          <p>{t("Se essa conta existir, o código de 6 números chega no e-mail dela em instantes. Ele vale por 15 minutos.")}</p>
          <input required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" placeholder={t("Código de 6 números")} aria-label={t("Código de 6 números")}
            value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} />
          <input type={ver ? "text" : "password"} required minLength={8} autoComplete="new-password" placeholder={t("Senha nova (8 caracteres ou mais)")} aria-label={t("Senha nova (8 caracteres ou mais)")} value={pass} onChange={(e) => setPass(e.target.value)} />
          <input type={ver ? "text" : "password"} required minLength={8} autoComplete="new-password" placeholder={t("Repita a senha nova")} aria-label={t("Repita a senha nova")} value={pass2} onChange={(e) => setPass2(e.target.value)} />
          <label className="ts-ver"><input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} /> {t("Mostrar senha")}</label>
          <button className="btn" disabled={busy}>{busy ? t("Aguarde…") : t("Salvar senha nova")}</button>
        </>}
        {msg && <p className="err" role="alert">{msg}</p>}
        {info && <p role="status">{info}</p>}
        {enviado && <>
          <p className="legal-note">{t("Não chegou? Olhe no spam ou")} <button type="button" className="auth-lnk" style={{ padding: 0, minHeight: 0, fontSize: "inherit" }} disabled={busy || falta > 0} onClick={() => pedir()}>{falta > 0 ? t("mande de novo em {n}s", { n: falta }) : t("mande de novo")}</button>.</p>
          <p className="legal-note">{t("Entra só com nome de usuário e nunca cadastrou um e-mail? Aí o código não tem para onde ir:")} <a href={SUPORTE_URL} target="_blank" rel="noopener noreferrer">{t("Fale com o suporte no WhatsApp")}</a>.</p>
        </>}
        <button type="button" className="auth-lnk" onClick={() => onBack()}>{t("Voltar para entrar")}</button>
      </form>
    </div>
  );
}
