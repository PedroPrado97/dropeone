"use client";
import { useEffect, useMemo, useState } from "react";
import { parseCities, type City } from "@/lib/plano";
import { cityLabel, fold } from "@/lib/feriadosLocais";
import { t } from "@/lib/i18n";

let citiesP: Promise<City[]> | null = null;
const loadCities = () => (citiesP ??= fetch("/cidades.txt").then((r) => r.text()).then(parseCities).catch(() => { citiesP = null; return []; }));

/** Campo t("Sua cidade") com sugestões enquanto digita. value/onPick usam o formato "Nome;UF" (ou null para tirar). */
export default function CidadePicker({ value, onPick }: { value: string | null | undefined; onPick: (c: string | null) => void }) {
  const [cities, setCities] = useState<City[]>([]);
  const [q, setQ] = useState(cityLabel(value));
  const [open, setOpen] = useState(false);
  useEffect(() => { setQ(cityLabel(value)); }, [value]);
  useEffect(() => { if (open && !cities.length) loadCities().then(setCities); }, [open, cities.length]);

  const hits = useMemo(() => {
    const t = fold(q.replace(/\s*\(([a-z]{2})\)\s*$/i, " $1"));
    if (t.length < 2) return [];
    const [name, uf] = (() => { const m = t.match(/^(.*?)[\s,/-]+([a-z]{2})$/); return m ? [m[1], m[2].toUpperCase()] : [t, ""]; })();
    const starts: City[] = [], has: City[] = [];
    for (const c of cities) {
      if (uf && c.uf !== uf && !fold(c.name).startsWith(t)) continue;
      const f = fold(c.name);
      if (f.startsWith(uf ? name : t) || f.startsWith(t)) starts.push(c);
      else if (f.includes(t)) has.push(c);
    }
    const big = (a: City, b: City) => Number(b.cap) - Number(a.cap) || a.name.length - b.name.length;
    return [...starts.sort(big), ...has.sort(big)].slice(0, 8);
  }, [q, cities]);

  const pick = (c: City) => { onPick(`${c.name};${c.uf}`); setQ(`${c.name} (${c.uf})`); setOpen(false); };

  return (
    <div className="cidp">
      <input className="field" value={q} placeholder={t("Digite sua cidade")} aria-label={t("Sua cidade")} autoComplete="off"
        onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onKeyDown={(e) => { if (e.key === "Enter" && hits[0]) { e.preventDefault(); pick(hits[0]); } }} />
      {open && hits.length > 0 && (
        <ul className="cidp-list" role="listbox">
          {hits.map((c) => (
            <li key={c.name + c.uf}><button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(c)}>{c.name} <small>{c.uf}</small></button></li>
          ))}
        </ul>
      )}
      {value && <button type="button" className="linkb" onClick={() => { onPick(null); setQ(""); }}>{t("Tirar cidade")}</button>}
    </div>
  );
}
