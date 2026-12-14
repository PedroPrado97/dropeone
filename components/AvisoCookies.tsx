"use client";
import { useEffect, useState } from "react";

const KEY = "drope-cookies-ok";
const TXT = {
  pt: { msg: "Usamos só cookies necessários para o site funcionar (login e idioma). Nada de propaganda ou rastreamento.", more: "Saiba mais", ok: "Entendi" },
  en: { msg: "We only use cookies needed for the site to work (sign-in and language). No ads or tracking.", more: "Learn more", ok: "Got it" },
  es: { msg: "Solo usamos cookies necesarias para que el sitio funcione (sesión e idioma). Nada de publicidad ni rastreo.", more: "Más información", ok: "Entendido" },
} as const;

/** Aviso de cookies (LGPD/GDPR): só cookies essenciais, então é um aviso informativo com "Entendi", lembrado no navegador. */
export default function AvisoCookies() {
  const [lang, setLang] = useState<keyof typeof TXT | null>(null);
  useEffect(() => {
    try {
      if (localStorage.getItem(KEY)) return;
      const q = new URLSearchParams(location.search).get("lang");
      const s = q || localStorage.getItem("drope-lang");
      setLang(s === "en" || s === "es" ? s : "pt");
    } catch { setLang("pt"); }
  }, []);
  if (!lang) return null;
  const t = TXT[lang];
  return (
    <div className="cookie-bar" role="region" aria-label="Cookies">
      <p>{t.msg} <a href={`/privacidade${lang === "pt" ? "" : `?lang=${lang}`}`}>{t.more}</a></p>
      <button onClick={() => { try { localStorage.setItem(KEY, "1"); } catch {} setLang(null); }}>{t.ok}</button>
    </div>
  );
}
