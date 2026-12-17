"use client";
import { useEffect, useState } from "react";
import { useBot } from "@/lib/mascote";
import { t } from "@/lib/i18n";
import { disablePush, enablePush, getMinutes, pushState, setMinutes, testPush, type PushState } from "@/lib/push";
import Duo from "./Duo";

const OPTS: [number, string][] = [[0, "Na hora"], [10, "10 minutos antes"], [30, "30 minutos antes"], [60, "1 hora antes"], [120, "2 horas antes"], [1440, "1 dia antes"]];

/** Cartão "Lembretes no celular": ativa a notificação dos compromissos neste aparelho. */
export default function Lembretes({ say, compact, intro }: { say: (s: string) => void; compact?: boolean; intro?: string }) {
  const { name: bot, fx } = useBot();
  const [st, setSt] = useState<PushState | null>(null);
  const [min, setMin] = useState(30);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const s = await pushState(); setSt(s);
    if (s === "on") { const m = await getMinutes(); if (m != null) setMin(m); }
  }
  useEffect(() => { refresh(); }, []);

  if (!st) return null;
  if (compact && st === "on") return null; // já ativado: não precisa lembrar em Compromissos

  const pick = (
    <select className="field" value={min} disabled={busy} aria-label={t("Quando avisar")}
      onChange={async (e) => { const m = Number(e.target.value); setMin(m); if (st === "on") { await setMinutes(m); say(t("Salvo")); } }}>
      {OPTS.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
    </select>
  );

  return (
    <div className={compact ? "box lemb compact" : "box lemb"}>
      <h3 className="duo-h"><Duo e="🔔" /> {t("Lembretes no celular")}</h3>
      {st === "on" && <>
        <p>{t("Ativado neste aparelho. Aniversários e compromissos de dia inteiro avisam às 8h do dia. Cuidados dos pets avisam na hora marcada.")}</p>
        <div style={{ display: "grid", gap: 8 }}>
          {pick}
          <div className="pal">
            <button className="btn" disabled={busy} onClick={async () => { setBusy(true); const e = await testPush(); setBusy(false); say(e ?? t("Teste enviado! Olhe as notificações.")); }}>{t("Mandar um teste")}</button>
            <button className="ghost" disabled={busy} onClick={async () => { setBusy(true); await disablePush(); await refresh(); setBusy(false); say(t("Lembretes desativados neste aparelho")); }}>{t("Desativar")}</button>
          </div>
        </div>
      </>}
      {st === "off" && <>
        <p>{intro ?? fx(t("O {b} avisa no seu celular antes de cada compromisso, mesmo com o site fechado.", { b: bot }))}</p>
        <div style={{ display: "grid", gap: 8 }}>
          {pick}
          <button className="btn" disabled={busy} onClick={async () => { setBusy(true); const e = await enablePush(min); await refresh(); setBusy(false); say(e ?? t("Pronto! Lembretes ativados.")); }}>{busy ? t("Ativando…") : t("Ativar lembretes")}</button>
        </div>
      </>}
      {st === "ios-install" && <>
        <p>{t("No iPhone, os avisos só chegam se o Drope One estiver na tela inicial. É rapidinho e só uma vez:")}</p>
        <ol className="lsteps">
          <li>{t("No Safari, toque em")} <b>{t("Compartilhar")}</b> {t("(o quadrado com a setinha para cima).")}</li>
          <li>{t("Escolha")} <b>{t("Adicionar à Tela de Início")}</b> {t("e confirme.")}</li>
          <li>{t("Abra o Drope One pelo novo ícone, entre em")} <b>{t("Ajustes")}</b> {t("e toque em")} <b>{t("Ativar lembretes")}</b>.</li>
        </ol>
      </>}
      {st === "denied" && <p>{t("As notificações do Drope One estão bloqueadas neste aparelho. Libere em Ajustes do celular (ou no cadeado ao lado do endereço do site) e volte aqui.")}</p>}
      {st === "unsupported" && <p>{t("Este navegador não recebe notificações. No Android use o Chrome; no iPhone, o Safari (iOS 16.4 ou mais novo).")}</p>}
    </div>
  );
}
