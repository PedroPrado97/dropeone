"use client";
import { LANGS, setLang, t, type Lang } from "@/lib/i18n";
import { useLang } from "@/lib/useLang";
import { supabase } from "@/lib/supabase";

/** Botõezinhos de idioma (🇧🇷 🇺🇸 🇪🇸). Com save=true também guarda na conta (vale em qualquer aparelho). */
export default function LangPicker({ save, say, compact }: { save?: boolean; say?: (m: string) => void; compact?: boolean }) {
  const cur = useLang();
  async function pick(l: Lang) {
    if (l === cur) return;
    setLang(l);
    if (save) {
      const { error } = await supabase.auth.updateUser({ data: { lang: l } });
      say?.(error ? t("Não consegui salvar. Tente de novo.") : t("Idioma salvo"));
    }
  }
  return (
    <div className={`pal langs ${compact ? "compact" : ""}`} role="radiogroup" aria-label={t("Idioma")}>
      {LANGS.map((l) => (
        <button type="button" key={l.id} role="radio" aria-checked={cur === l.id} className={`sw ${cur === l.id ? "on" : ""}`} onClick={() => pick(l.id)} lang={l.locale}>
          <span aria-hidden="true">{l.flag}</span>{compact ? l.id.toUpperCase() : l.label}
        </button>
      ))}
    </div>
  );
}
