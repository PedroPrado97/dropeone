"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { t } from "@/lib/i18n";
import { exportAll } from "@/lib/backup";

/** Ajustes > Conta: o próprio cliente apaga a conta e tudo que guardou. Pede para digitar APAGAR. */
export default function ApagarConta() {
  const [open, setOpen] = useState(false);
  const [txt, setTxt] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const ok = txt.trim().toUpperCase() === "APAGAR";

  async function apagar() {
    setBusy(true); setErr("");
    const { data, error } = await supabase.functions.invoke("admin-testers", { body: { action: "delete_me", confirm: "APAGAR" } });
    if (error || !data?.ok) {
      let m = data?.error as string | undefined;
      try { m = m ?? (await (error as { context?: Response })?.context?.json())?.error; } catch {}
      setErr(m ?? t("Não consegui apagar agora. Tente de novo."));
      setBusy(false); return;
    }
    try { localStorage.clear(); } catch {}
    await supabase.auth.signOut().catch(() => {});
    window.location.href = "/?conta=apagada";
  }

  if (!open) return (
    <button className="ghost" style={{ marginTop: 12, color: "#c0392b" }} onClick={() => setOpen(true)}>{t("Apagar minha conta")}</button>
  );
  return (
    <div className="apagar-conta" style={{ marginTop: 12, padding: 14, border: "1px solid #e6b0aa", borderRadius: 12, background: "#fdf2f1" }}>
      <p style={{ fontSize: 14, margin: "0 0 8px" }}><b>{t("Isto apaga tudo, para sempre.")}</b> {t("Sua conta, tarefas, notas, projetos, agenda, calendário, finanças, pets, imagens e conversas são apagados na hora e não dá para desfazer.")}</p>
      <p style={{ fontSize: 13, margin: "0 0 8px" }}>{t("Só guardamos o registro do pagamento, que a lei obriga (sem os seus dados da plataforma). Apagar a conta não cancela sozinho uma assinatura no cartão: para isso, fale com a gente no WhatsApp.")}</p>
      <button className="ghost" style={{ marginBottom: 10 }} onClick={() => exportAll()}>{t("Baixar uma cópia antes")}</button>
      <label style={{ display: "block", fontSize: 14 }}>{t("Para confirmar, digite APAGAR:")}
        <input value={txt} onChange={(e) => setTxt(e.target.value)} autoComplete="off" style={{ display: "block", width: "100%", marginTop: 6 }} />
      </label>
      {err && <p style={{ color: "#c0392b", fontSize: 14 }}>{err}</p>}
      <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
        <button className="ghost" onClick={() => { setOpen(false); setTxt(""); setErr(""); }} disabled={busy}>{t("Cancelar")}</button>
        <button onClick={apagar} disabled={!ok || busy} style={{ background: ok ? "#c0392b" : undefined, color: ok ? "#fff" : undefined }}>{busy ? t("Apagando…") : t("Apagar tudo para sempre")}</button>
      </div>
    </div>
  );
}
