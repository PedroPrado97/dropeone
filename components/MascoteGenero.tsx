"use client";
import { guessGender, type BotGender } from "@/lib/mascote";
import { t } from "@/lib/i18n";

/** "É menino / É menina": já vem marcado pelo nome (Tita = menina, Guga = menino), e a pessoa pode trocar. */
export default function MascoteGenero({ name, value, onChange }: { name: string; value: BotGender | null; onChange: (g: BotGender) => void }) {
  const g = value ?? guessGender(name);
  return (
    <div className="cad-gen" role="radiogroup" aria-label={t("Seu mascote é menino ou menina?")}>
      <small>{t("Menino ou menina?")}</small>
      {(["m", "f"] as const).map((k) => (
        <button type="button" key={k} role="radio" aria-checked={g === k} className={`chip ${g === k ? "on" : ""}`} onClick={() => onChange(k)}>
          {k === "m" ? t("É menino") : t("É menina")}
        </button>
      ))}
    </div>
  );
}
