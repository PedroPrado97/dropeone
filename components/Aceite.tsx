"use client";
import { useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { TERMS_VERSION } from "@/lib/owner";
import { t, lang } from "@/lib/i18n";

/** A pessoa já aceitou a versão atual dos termos? (fica guardado na própria conta) */
export const acceptedTerms = (s: Session) => s.user.user_metadata?.terms_version === TERMS_VERSION;

/** Tela de aceite: aparece no primeiro acesso e sempre que os termos mudarem. */
export default function Aceite({ again, onDone }: { again: boolean; onDone: () => void }) {
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function accept() {
    setBusy(true); setErr("");
    const { error } = await supabase.auth.updateUser({ data: { terms_version: TERMS_VERSION, terms_accepted_at: new Date().toISOString() } });
    if (error) { setBusy(false); setErr(t("Não consegui salvar. Tente de novo.")); return; }
    // Prova do consentimento (LGPD/GDPR): uma linha por aceite, com versão, data e navegador. A pessoa não consegue editar nem apagar.
    await supabase.from("consents").insert({ kind: "terms", version: TERMS_VERSION, lang: lang(), user_agent: navigator.userAgent.slice(0, 300) }).then(() => null, () => null);
    setBusy(false);
    onDone();
  }
  return (
    <div className="auth">
      <form onSubmit={(e) => { e.preventDefault(); if (ok) accept(); }}>
        <img src="/droppex-icon.png" alt="" width={56} height={56} style={{ display: "block", objectFit: "contain" }} />
        <h1 style={{ fontSize: 28 }}>{again ? t("Atualizamos os termos") : t("Antes de começar")}</h1>
        <p>{again
          ? t("Mudamos algumas regras de uso e de privacidade. Dê uma olhada e confirme para continuar.")
          : t("Seus dados são só seus. Leia como cuidamos deles e confirme para entrar.")}</p>
        <p style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
          <a href={`/termos${lang() === "pt" ? "" : `?lang=${lang()}`}`} target="_blank">{t("Ler os Termos de Uso")}</a>
          <a href={`/privacidade${lang() === "pt" ? "" : `?lang=${lang()}`}`} target="_blank">{t("Ler a Política de Privacidade")}</a>
        </p>
        <label className="check">
          <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />
          <span>{t("Li e concordo com os Termos de Uso e a Política de Privacidade.")}</span>
        </label>
        <button className="btn" disabled={!ok || busy}>{busy ? t("Aguarde…") : t("Concordo e quero entrar")}</button>
        <button type="button" className="link" onClick={() => supabase.auth.signOut()}>{t("Agora não, sair")}</button>
        {err && <p className="err" role="alert">{err}</p>}
      </form>
    </div>
  );
}
