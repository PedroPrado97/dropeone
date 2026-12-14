"use client";
import { useEffect, useMemo, useState } from "react";
import { locale, t as tr, tn } from "@/lib/i18n";
import { parseCities, type City } from "@/lib/plano";
import { buscarLugares, type Lugar } from "@/lib/lugares";
import Duo from "./Duo";

let citiesP: Promise<City[]> | null = null;
const loadCities = () => (citiesP ??= fetch("/cidades.txt").then((r) => r.text()).then(parseCities).catch(() => { citiesP = null; return []; }));

/** Campo de lugar (cidade, estado ou país) com sugestões a partir das primeiras letras. Aceita também o que a pessoa digitar. */
export default function LugarPicker({ value, onChange, label, placeholder }: { value: string; onChange: (v: string) => void; label: string; placeholder?: string }) {
  const [cities, setCities] = useState<City[]>([]);
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  useEffect(() => { if (open && !cities.length) loadCities().then(setCities); }, [open, cities.length]);
  const hits = useMemo(() => (open ? buscarLugares(value, cities) : []), [value, cities, open]);
  useEffect(() => setHi(0), [value]);
  const pick = (l: Lugar) => { onChange(l.label); setOpen(false); };

  return (
    <div className="cidp">
      <input className="field" value={value} placeholder={placeholder ?? "Digite as primeiras letras"} aria-label={label} autoComplete="off"
        role="combobox" aria-expanded={open && hits.length > 0} aria-autocomplete="list"
        onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onKeyDown={(e) => {
          if (!hits.length) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setHi((hi + 1) % hits.length); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setHi((hi - 1 + hits.length) % hits.length); }
          else if (e.key === "Enter") { e.preventDefault(); pick(hits[hi]); }
          else if (e.key === "Escape") setOpen(false);
        }} />
      {open && hits.length > 0 && (
        <ul className="cidp-list" role="listbox" aria-label={`Sugestões para ${label}`}>
          {hits.map((l, i) => (
            <li key={l.label} role="option" aria-selected={i === hi}>
              <button type="button" className={i === hi ? "hi" : ""} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(l)}>
                <Duo e={l.kind === "pais" ? "🌎" : l.kind === "estado" ? "🗺️" : "📍"} size={18} /> {l.label} <small>{l.sub}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
