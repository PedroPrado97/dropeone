"use client";
import { useEffect, useSyncExternalStore } from "react";
import { initLang, lang, subscribeLang, type Lang } from "./i18n";

/** Idioma atual dentro de um componente (a tela se refaz quando a pessoa troca). */
export function useLang() {
  useEffect(() => { initLang(); }, []);
  return useSyncExternalStore(subscribeLang, lang, () => "pt" as Lang);
}
