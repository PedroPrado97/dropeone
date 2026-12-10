"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { locale, t as tr } from "@/lib/i18n";

/** Escolher data, mês ou hora girando "rodinhas" (dia, mês, ano / hora, minuto), sem digitar.
 *  Os valores continuam no formato de sempre: data "AAAA-MM-DD", mês "AAAA-MM", hora "HH:MM" ("" = vazio). */

const ROW = 40; // altura de cada linha da rodinha
/** Nomes dos meses no idioma escolhido (janeiro, January, enero...). */
const meses = () => Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleDateString(locale(), { month: "long" }));
const pad = (n: number) => String(n).padStart(2, "0");
const daysIn = (y: number, m: number) => new Date(y, m, 0).getDate(); // m de 1 a 12
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

/** Uma coluna que gira. Rolar, clicar num número ou usar ↑ ↓ escolhe. */
function Wheel({ items, index, onIndex, label }: { items: string[]; index: number; onIndex: (i: number) => void; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settling = useRef(false);

  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    if (Math.round(el.scrollTop / ROW) !== index) { settling.current = true; el.scrollTop = index * ROW; setTimeout(() => (settling.current = false), 60); }
  }, [index, items.length]);

  const onScroll = () => {
    if (settling.current) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const el = ref.current; if (!el) return;
      const i = Math.max(0, Math.min(items.length - 1, Math.round(el.scrollTop / ROW)));
      if (i !== index) onIndex(i);
    }, 90);
  };
  const go = (i: number) => { i = Math.max(0, Math.min(items.length - 1, i)); ref.current?.scrollTo({ top: i * ROW, behavior: "smooth" }); onIndex(i); };

  return (
    <div className="rd-col">
      <div ref={ref} className="rd-wheel" role="listbox" aria-label={label} tabIndex={0} aria-activedescendant={`rd-${label}-${index}`} onScroll={onScroll}
        onKeyDown={(e) => {
          const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : e.key === "PageDown" ? 5 : e.key === "PageUp" ? -5 : 0;
          if (step) { e.preventDefault(); go(index + step); }
        }}>
        <div style={{ height: ROW * 2 }} aria-hidden />
        {items.map((t, i) => (
          <div key={i} id={`rd-${label}-${i}`} role="option" aria-selected={i === index} className={`rd-item ${i === index ? "on" : ""}`} onClick={() => go(i)}>{t}</div>
        ))}
        <div style={{ height: ROW * 2 }} aria-hidden />
      </div>
    </div>
  );
}

/** Janelinha com as rodinhas. No celular sobe de baixo; no computador fica no meio. */
function Sheet({ title, children, onClose, onDone, onClear, onToday, todayLabel }: {
  title: string; children: React.ReactNode; onClose: () => void; onDone: () => void; onClear?: () => void; onToday?: () => void; todayLabel?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const cb = useRef({ onClose, onDone }); cb.current = { onClose, onDone };
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>(".rd-wheel")?.focus({ preventScroll: true });
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); cb.current.onClose(); }
      if (e.key === "Enter" && (e.target as HTMLElement).classList?.contains("rd-wheel")) { e.preventDefault(); cb.current.onDone(); }
    };
    document.addEventListener("keydown", k);
    return () => { document.removeEventListener("keydown", k); prev?.focus?.({ preventScroll: true }); };
  }, []);
  return createPortal(
    <div className="rd-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="rd-sheet" role="dialog" aria-modal="true" aria-label={title} ref={box}>
        <div className="rd-head">
          <b>{title}</b>
          {onToday && <button type="button" className="chip" onClick={onToday}>{todayLabel ?? tr("Hoje")}</button>}
        </div>
        <div className="rd-wheels">{children}<div className="rd-band" aria-hidden /></div>
        <div className="rd-foot">
          {onClear ? <button type="button" className="ghost" onClick={onClear}>{tr("Deixar vazio")}</button> : <button type="button" className="ghost" onClick={onClose}>{tr("Cancelar")}</button>}
          <button type="button" className="btn" onClick={onDone}>{tr("Pronto")}</button>
        </div>
      </div>
    </div>, document.body);
}

type Common = { value: string; onChange: (v: string) => void; label: string; placeholder?: string; required?: boolean; optional?: boolean; className?: string; title?: string };

/** O "campo" fechado: um botão que mostra o valor bonito. Se for obrigatório, o navegador avisa como antes. */
function Trigger({ text, empty, onOpen, label, required, value, className, title }: { text: string; empty: boolean; onOpen: () => void; label: string; required?: boolean; value: string; className?: string; title?: string }) {
  return (
    <span className={`rd-wrap ${className ?? ""}`}>
      <button type="button" className={`rd-btn ${empty ? "empty" : ""}`} onClick={onOpen} aria-label={`${label}: ${empty ? tr("escolher") : text}`} title={title}>
        <span>{text}</span><svg viewBox="0 0 24 24" aria-hidden><path d="M7 10l5 5 5-5" /></svg>
      </button>
      {required && <input className="rd-req" tabIndex={-1} aria-hidden required value={value} onChange={() => {}} onFocus={onOpen} />}
    </span>
  );
}

/* ---------- Data ---------- */

export function prettyDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return "";
  return new Date(y, m - 1, d).toLocaleDateString(locale(), { weekday: "short", day: "numeric", month: "short", year: "numeric" }).replace(/\./g, "");
}

export function DateWheel({ value, onChange, label, placeholder, required, optional, className, title, min, max, fromYear, toYear, startAt }: Common & { min?: string; max?: string; fromYear?: number; toYear?: number; startAt?: string }) {
  const [open, setOpen] = useState(false);
  const now = new Date().getFullYear();
  const y0 = fromYear ?? now - 5, y1 = toYear ?? now + 10;
  const start = value || startAt || (min && min > todayIso() ? min : todayIso());
  const [d, setD] = useState({ y: 0, m: 1, day: 1 });
  const openIt = () => { const [y, m, dd] = start.split("-").map(Number); setD({ y, m, day: dd }); setOpen(true); };
  const years = Array.from({ length: y1 - y0 + 1 }, (_, i) => y0 + i);
  const nDays = daysIn(d.y || now, d.m);
  const day = Math.min(d.day, nDays);
  const done = () => {
    let iso = `${d.y}-${pad(d.m)}-${pad(day)}`;
    if (min && iso < min) iso = min;
    if (max && iso > max) iso = max;
    onChange(iso); setOpen(false);
  };
  const close = () => setOpen(false);
  return (
    <>
      <Trigger text={value ? prettyDate(value) : placeholder ?? tr("Escolher data")} empty={!value} onOpen={openIt} label={label} required={required} value={value} className={className} title={title} />
      {open && (
        <Sheet title={label} onClose={close} onDone={done} onClear={optional ? () => { onChange(""); setOpen(false); } : undefined}
          onToday={() => { const [y, m, dd] = todayIso().split("-").map(Number); setD({ y, m, day: dd }); }}>
          <Wheel label={tr("Dia")} items={Array.from({ length: nDays }, (_, i) => pad(i + 1))} index={day - 1} onIndex={(i) => setD((p) => ({ ...p, day: i + 1 }))} />
          <Wheel label={tr("Mês")} items={meses()} index={d.m - 1} onIndex={(i) => setD((p) => ({ ...p, m: i + 1 }))} />
          <Wheel label={tr("Ano")} items={years.map(String)} index={Math.max(0, years.indexOf(d.y))} onIndex={(i) => setD((p) => ({ ...p, y: years[i] }))} />
        </Sheet>
      )}
    </>
  );
}

/* ---------- Mês ---------- */

export function MonthWheel({ value, onChange, label, placeholder, required, optional, className, title }: Common) {
  const [open, setOpen] = useState(false);
  const now = new Date();
  const years = Array.from({ length: 31 }, (_, i) => now.getFullYear() - 1 + i);
  const [d, setD] = useState({ y: now.getFullYear(), m: now.getMonth() + 1 });
  const openIt = () => { const [y, m] = (value || `${now.getFullYear()}-${pad(now.getMonth() + 1)}`).split("-").map(Number); setD({ y, m }); setOpen(true); };
  const text = value ? (() => { const [y, m] = value.split("-").map(Number); return tr("{m} de {y}", { m: meses()[m - 1], y }); })() : placeholder ?? tr("Escolher mês");
  return (
    <>
      <Trigger text={text} empty={!value} onOpen={openIt} label={label} required={required} value={value} className={className} title={title} />
      {open && (
        <Sheet title={label} onClose={() => setOpen(false)} onDone={() => { onChange(`${d.y}-${pad(d.m)}`); setOpen(false); }}
          onClear={optional ? () => { onChange(""); setOpen(false); } : undefined}
          onToday={() => setD({ y: now.getFullYear(), m: now.getMonth() + 1 })} todayLabel={tr("Este mês")}>
          <Wheel label={tr("Mês")} items={meses()} index={d.m - 1} onIndex={(i) => setD((p) => ({ ...p, m: i + 1 }))} />
          <Wheel label={tr("Ano")} items={years.map(String)} index={Math.max(0, years.indexOf(d.y))} onIndex={(i) => setD((p) => ({ ...p, y: years[i] }))} />
        </Sheet>
      )}
    </>
  );
}

/* ---------- Hora ---------- */

export function TimeWheel({ value, onChange, label, placeholder, required, optional, className, title, step = 5 }: Common & { step?: number }) {
  const [open, setOpen] = useState(false);
  const mins = Array.from({ length: Math.ceil(60 / step) }, (_, i) => i * step);
  const [t, setT] = useState({ h: 8, mi: 0 });
  const openIt = () => {
    const [h, mi] = (value || "").split(":").map(Number);
    const n = new Date();
    setT(Number.isFinite(h) && value ? { h, mi: Math.round((mi || 0) / step) * step % 60 } : { h: n.getHours() + 1 > 23 ? 23 : n.getHours() + 1, mi: 0 });
    setOpen(true);
  };
  return (
    <>
      <Trigger text={value ? value.slice(0, 5).replace(":", "h") : placeholder ?? tr("Escolher hora")} empty={!value} onOpen={openIt} label={label} required={required} value={value} className={className} title={title} />
      {open && (
        <Sheet title={label} onClose={() => setOpen(false)} onDone={() => { onChange(`${pad(t.h)}:${pad(t.mi)}`); setOpen(false); }}
          onClear={optional ? () => { onChange(""); setOpen(false); } : undefined}>
          <Wheel label={tr("Hora")} items={Array.from({ length: 24 }, (_, i) => pad(i))} index={t.h} onIndex={(i) => setT((p) => ({ ...p, h: i }))} />
          <div className="rd-sep" aria-hidden>:</div>
          <Wheel label={tr("Minuto")} items={mins.map(pad)} index={Math.max(0, mins.indexOf(t.mi))} onIndex={(i) => setT((p) => ({ ...p, mi: mins[i] }))} />
        </Sheet>
      )}
    </>
  );
}
