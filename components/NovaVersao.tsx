"use client";
import { useEffect, useState } from "react";
import { t } from "@/lib/i18n";

/**
 * Aviso t("Nova versão disponível"): de tempos em tempos (e quando a aba volta a ficar
 * visível) pergunta a /api/versao qual versão está no ar. Se for diferente da que está
 * aberta, mostra um cartãozinho com o Dropinho e o botão t("Atualizar") (recarrega a página).
 * t("Agora não") esconde até a próxima versão nova.
 */
const MINE = process.env.NEXT_PUBLIC_BUILD;
const EVERY = 5 * 60 * 1000; // 5 minutos
const FIRST_LOOK = 30 * 1000; // primeira olhada 30 s depois de abrir

export default function NovaVersao() {
  const [nova, setNova] = useState<string | null>(null);
  const [adiada, setAdiada] = useState<string | null>(null);

  useEffect(() => {
    if (!MINE || MINE.startsWith("local-")) return; // no computador de teste, não avisa
    let last = 0;
    const check = async () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 60_000) return;
      last = Date.now();
      try {
        const r = await fetch("/api/versao", { cache: "no-store" });
        if (!r.ok) return;
        const { v } = await r.json();
        if (typeof v === "string" && v && v !== MINE) setNova(v);
      } catch { /* sem internet: tenta de novo depois */ }
    };
    const first = setTimeout(check, FIRST_LOOK);
    const timer = setInterval(check, EVERY);
    const onShow = () => { if (document.visibilityState === "visible") check(); };
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    return () => {
      clearTimeout(first); clearInterval(timer);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("focus", onShow);
    };
  }, []);

  if (!nova || adiada === nova) return null;
  return (
    <div className="nv" role="status" aria-live="polite">
      <img className="nv-bot" src="/droppex-icon.png" alt="" width={44} height={44} />
      <div className="nv-txt">
        <strong>{t("Nova versão disponível")}</strong>
        <span>{t("Tem novidade no Drope One. Atualize para ver.")}</span>
      </div>
      <div className="nv-act">
        <button className="nv-later" onClick={() => setAdiada(nova)}>{t("Agora não")}</button>
        <button className="nv-go" onClick={() => location.reload()}>{t("Atualizar")}</button>
      </div>
    </div>
  );
}
