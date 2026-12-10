"use client";
import { useEffect, useState } from "react";
import { useBotName } from "@/lib/mascote";
import { disablePush, enablePush, getMinutes, pushState, setMinutes, testPush, type PushState } from "@/lib/push";

const OPTS: [number, string][] = [[0, "Na hora"], [10, "10 minutos antes"], [30, "30 minutos antes"], [60, "1 hora antes"], [120, "2 horas antes"], [1440, "1 dia antes"]];

/** Cartão "Lembretes no celular": ativa a notificação dos compromissos neste aparelho. */
export default function Lembretes({ say, compact, intro }: { say: (s: string) => void; compact?: boolean; intro?: string }) {
  const bot = useBotName();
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
    <select className="field" value={min} disabled={busy} aria-label="Quando avisar"
      onChange={async (e) => { const m = Number(e.target.value); setMin(m); if (st === "on") { await setMinutes(m); say("Salvo"); } }}>
      {OPTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );

  return (
    <div className={compact ? "box lemb compact" : "box lemb"}>
      <h3>🔔 Lembretes no celular</h3>
      {st === "on" && <>
        <p>Ativado neste aparelho. Aniversários e compromissos de dia inteiro avisam às 8h do dia. Cuidados dos pets avisam na hora marcada.</p>
        <div style={{ display: "grid", gap: 8 }}>
          {pick}
          <div className="pal">
            <button className="btn" disabled={busy} onClick={async () => { setBusy(true); const e = await testPush(); setBusy(false); say(e ?? "Teste enviado! Olhe as notificações."); }}>Mandar um teste</button>
            <button className="ghost" disabled={busy} onClick={async () => { setBusy(true); await disablePush(); await refresh(); setBusy(false); say("Lembretes desativados neste aparelho"); }}>Desativar</button>
          </div>
        </div>
      </>}
      {st === "off" && <>
        <p>{intro ?? `O ${bot} avisa no seu celular antes de cada compromisso, mesmo com o site fechado.`}</p>
        <div style={{ display: "grid", gap: 8 }}>
          {pick}
          <button className="btn" disabled={busy} onClick={async () => { setBusy(true); const e = await enablePush(min); await refresh(); setBusy(false); say(e ?? "Pronto! Lembretes ativados."); }}>{busy ? "Ativando…" : "Ativar lembretes"}</button>
        </div>
      </>}
      {st === "ios-install" && <>
        <p>No iPhone, os avisos só chegam se o Drope One estiver na tela inicial. É rapidinho e só uma vez:</p>
        <ol className="lsteps">
          <li>No Safari, toque em <b>Compartilhar</b> (o quadrado com a setinha para cima).</li>
          <li>Escolha <b>Adicionar à Tela de Início</b> e confirme.</li>
          <li>Abra o Drope One pelo novo ícone, entre em <b>Ajustes</b> e toque em <b>Ativar lembretes</b>.</li>
        </ol>
      </>}
      {st === "denied" && <p>As notificações do Drope One estão bloqueadas neste aparelho. Libere em Ajustes do celular (ou no cadeado ao lado do endereço do site) e volte aqui.</p>}
      {st === "unsupported" && <p>Este navegador não recebe notificações. No Android use o Chrome; no iPhone, o Safari (iOS 16.4 ou mais novo).</p>}
    </div>
  );
}
