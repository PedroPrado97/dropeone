"use client";
// Vencimento do plano. Contas de compra têm app_metadata.paid_until (só o servidor muda) (AAAA-MM-DD). Testadores/admin não têm: nunca vencem.
import { useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { PRICES } from "@/lib/owner";

const hoje = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
/** Venceu? (o último dia pago ainda vale inteiro) */
export const vencido = (s: Session) => {
  const d = s.user.app_metadata?.paid_until as string | undefined;
  return !!d && s.user.app_metadata?.role !== "admin" && d < hoje();
};
/** Pediu pra renovar pelo link do e-mail (?renovar=1)? */
export const querRenovar = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("renovar") === "1";
const br = (d: string) => d.split("-").reverse().join("/");

export default function Renovar({ session, onClose }: { session: Session; onClose?: () => void }) {
  const md = session.user.app_metadata ?? {};
  const venceu = vencido(session);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  async function ir(plano: "anual" | "mensal") {
    setBusy(plano); setMsg("");
    const { data } = await supabase.functions.invoke("compra", { body: { action: "renew_link", plano } });
    if (data?.url) { window.location.href = data.url; return; }
    setBusy(""); setMsg(data?.error ?? "Não consegui abrir o pagamento agora. Tente de novo.");
  }
  return (
    <div className="auth cc">
      <div className="cc-box">
        <img src="/droppex-icon.png" alt="" width={64} height={64} className="cc-logo" />
        <h1>{venceu ? "Seu acesso está pausado" : "Renovar meu plano"}</h1>
        <p>{venceu
          ? <>Seu plano venceu em <b>{br(md.paid_until)}</b>. Fica tranquilo: <b>nada foi apagado</b>. Renove e tudo volta na hora.</>
          : md.paid_until ? <>Seu plano vai até <b>{br(md.paid_until)}</b>. Renovando agora, o tempo novo é somado a partir dessa data.</> : <>Escolha um plano.</>}</p>
        <div className="cc-form" style={{ gap: 12 }}>
          <button className="cc-btn" disabled={!!busy} onClick={() => ir("anual")}>{busy === "anual" ? "Abrindo…" : `Anual · R$ ${hoje() < "2026-12-31" ? "119,90" : "179,90"} por ano`}</button>
          <button className="cc-btn cc-btn2" disabled={!!busy} onClick={() => ir("mensal")}>{busy === "mensal" ? "Abrindo…" : `Mensal · a partir de ${PRICES.monthly} no cartão`}</button>
          {msg && <p className="err" role="alert">{msg}</p>}
        </div>
        <p className="cc-alt" style={{ fontSize: 13, lineHeight: 1.5 }}>Pagamento único, <b>sem renovação automática</b>: o plano vence sozinho no fim do período e avisamos por e-mail uns 5 dias antes. Desistiu? Você tem <a href="/reembolso">7 dias para pedir o dinheiro de volta</a>.</p>
        {!venceu && onClose && <p className="cc-alt"><button className="cc-lnk" onClick={onClose}>Agora não</button></p>}
        <p className="cc-alt"><button className="cc-lnk" onClick={() => supabase.auth.signOut()}>Sair da conta</button></p>
      </div>
    </div>
  );
}
