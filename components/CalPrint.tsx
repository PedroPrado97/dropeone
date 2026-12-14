"use client";
import { useEffect, useState } from "react";
import { locale, t as tr, tn } from "@/lib/i18n";
import { createPortal } from "react-dom";
import { AREAS, MON, MONTHS, WEEK, inkFor, marksOn, monthAvg, monthGrid, quarterOf, type CalData } from "@/lib/calendar";
import Icon from "./Icon";

export type PrintWhat = { kind: "month"; m: number } | { kind: "year" };

/**
 * Versão para imprimir (ou salvar em PDF) do calendário: folhas A4 deitadas, fundo branco.
 * Abre como prévia por cima do site; o botão chama a janela de impressão do navegador,
 * onde dá para escolher "Salvar como PDF". Na impressão só as folhas aparecem (ver .cal-print no CSS).
 */
export default function CalPrint({ data, year, what, done }: { data: CalData; year: number; what: PrintWhat; done: () => void }) {
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const fit = () => setZoom(Math.min(1, (window.innerWidth - 24) / 1123));
    fit(); window.addEventListener("resize", fit);
    document.documentElement.classList.add("printing");
    const k = (e: KeyboardEvent) => e.key === "Escape" && done();
    window.addEventListener("keydown", k);
    return () => { window.removeEventListener("resize", fit); window.removeEventListener("keydown", k); document.documentElement.classList.remove("printing"); };
  }, [done]);

  const months = what.kind === "month" ? [what.m] : MONTHS.map((_, i) => i);
  return createPortal(
    <div className="cal-print" role="dialog" aria-modal="true" aria-label={tr("Prévia para imprimir")}>
      <div className="pp-bar">
        <span><b>{tr("Prévia da impressão")}</b> · {what.kind === "month" ? tr("{m} de {y}", { m: MONTHS[what.m], y: year }) : tr("Ano de {y}, {n} folhas", { y: year, n: months.length + 1 })}</span>
        <span className="pp-tip">{tr("Na janela que abrir, escolha")} <b>{tr("Salvar como PDF")}</b> {tr("para baixar, ou a sua impressora.")}</span>
        <button className="btn" onClick={() => window.print()}><Icon n="print" /> {tr("Imprimir ou salvar PDF")}</button>
        <button className="ghost" onClick={done}>{tr("Fechar")}</button>
      </div>
      <div className="pp-pages" style={{ zoom } as React.CSSProperties}>
        {what.kind === "year" && <Capa data={data} year={year} />}
        {months.map((m) => <Folha key={m} data={data} year={year} m={m} />)}
      </div>
    </div>,
    document.body,
  );
}

/** Cor do trimestre escurecida o bastante para ler no papel branco. */
const inkOn = (c: string) => (inkFor(c) === "#ffffff" ? c : `color-mix(in srgb, ${c} 55%, #000)`);

function Capa({ data, year }: { data: CalData; year: number }) {
  const cats = Object.fromEntries(data.cats.map((c) => [c.id, c]));
  return (
    <section className="pp-page pp-capa">
      <div className="pp-cap-h">
        <div className="pp-year">{year}</div>
        <div>
          <small>{tr("PALAVRA DO ANO")}</small>
          <b>{data.intention.trim() || <span className="pp-line" />}</b>
        </div>
      </div>
      <div className="pp-qs">
        {data.quarters.map((q, i) => (
          <div key={i} className="pp-q" style={{ "--q": q.color, "--qt": inkOn(q.color) } as React.CSSProperties}>
            <small>{i + 1}º TRIMESTRE · {MON[i * 3]}–{MON[i * 3 + 2]}</small>
            <b>{q.name.trim() || <span className="pp-line" />}</b>
            <div className="pp-words">{q.words.map((w, j) => <span key={j}>{w.trim() ? `· ${w.toUpperCase()}` : "· ______"}</span>)}</div>
            <ul>{q.habits.map((h, j) => <li key={j}><i />{h.trim() || <span className="pp-line" />}</li>)}</ul>
          </div>
        ))}
      </div>
      <div className="pp-minis">
        {MONTHS.map((name, m) => {
          const q = data.quarters[quarterOf(m)];
          return (
            <div key={m} className="pp-mini" style={{ "--q": q.color, "--qt": inkOn(q.color) } as React.CSSProperties}>
              <b>{name}</b>
              <div className="pp-mgrid">
                {WEEK.map((w) => <span key={w} className="wd">{w[0]}</span>)}
                {monthGrid(year, m).flat().map((c) => {
                  if (c.out) return <span key={c.date} />;
                  const k = marksOn(data.marks, c.date).find((x) => x.cat !== "trimestre");
                  const ct = k && (cats[k.cat] ?? data.cats[0]);
                  return <span key={c.date} title={k?.label} style={ct ? { background: ct.color, color: ct.ink } : undefined}>{c.d}</span>;
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="pp-legend">
        {data.cats.filter((c) => c.id !== "trimestre").map((c) => <span key={c.id}><i style={{ background: c.color }} />{c.name}</span>)}
      </div>
    </section>
  );
}

function Folha({ data, year, m }: { data: CalData; year: number; m: number }) {
  const q = data.quarters[quarterOf(m)], md = data.months[m];
  const cats = Object.fromEntries(data.cats.map((c) => [c.id, c]));
  const words = q.words.filter((w) => w.trim());
  const weeks = monthGrid(year, m);
  const notes = md.notes.trim();
  return (
    <section className="pp-page pp-mes" style={{ "--q": q.color, "--qt": inkOn(q.color), "--weeks": weeks.length } as React.CSSProperties}>
      <aside className="pp-side">
        <div className="pp-mname">{MONTHS[m]}<small>{year}</small></div>
        <div className="pp-theme">{q.name.trim() || "TEMA ________"}</div>
        <small className="pp-lbl">{tr("HÁBITOS DO TRIMESTRE")}</small>
        <ul className="pp-habits">{q.habits.map((h, j) => <li key={j}><i />{h.trim() || <span className="pp-line" />}</li>)}</ul>
        <small className="pp-lbl">{tr("FRASE DO MÊS")}</small>
        {md.text.trim() ? <p className="pp-text">{md.text.trim()}</p> : <div className="pp-lines" style={{ height: "16mm" }} />}
        <small className="pp-lbl">{tr("MEU MÊS")} <span className="pp-scale">(0–5)</span></small>
        {AREAS.map((a, j) => {
          const v = md.rate[j];
          return <div key={a.key} className="pp-ck"><span>{tr(a.name)}</span>{[1, 2, 3, 4, 5].map((n) => <i key={n} className={v != null && v >= n ? "on" : ""} />)}<b>{v == null ? "__" : v}/5</b></div>;
        })}
        <div className="pp-ck pp-avg"><span>{tr("Média")}</span><b>{monthAvg(md) == null ? "____" : monthAvg(md)!.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })} / 5</b></div>
        <small className="pp-lbl">{tr("ANOTAÇÕES")}</small>
        <div className="pp-notes">{notes ? <p>{notes}</p> : null}<div className="pp-lines" /></div>
      </aside>
      <div className="pp-main">
        <div className="pp-wtop">{(words.length ? words : ["", "", "", ""]).map((w, i) => <span key={i}>· {w ? w.toUpperCase() : "________"}</span>)}</div>
        <div className="pp-wk">{WEEK.map((w) => <span key={w}>{w}</span>)}</div>
        <div className="pp-days">
          {weeks.flat().map((c) => {
            if (c.out) return <div key={c.date} className="pp-day out"><span className="dn">{c.d}</span></div>;
            const ms = marksOn(data.marks, c.date).filter((k) => k.cat !== "trimestre");
            const dd = data.days[c.date], hs = dd?.habits ?? [];
            const nH = q.habits.filter((h) => h.trim()).length;
            const hol = ms.some((k) => k.cat === "feriado");
            return (
              <div key={c.date} className={`pp-day${hol ? " hol" : ""}${new Date(year, m, c.d).getDay() === 0 ? " sun" : ""}`}>
                <div className="pp-dh">
                  <span className="dn">{c.d}</span>
                  {nH > 0 && <span className="pp-hd">{q.habits.map((h, j) => h.trim() && <i key={j} className={hs.includes(j) ? "on" : ""} />)}</span>}
                </div>
                <div className="pp-tags">
                  {ms.map((k) => { const ct = cats[k.cat] ?? data.cats[0]; return <span key={k.id + c.date} style={{ background: ct?.color, color: ct?.ink }}>{k.label}</span>; })}
                </div>
                {dd?.note?.trim() && <p className="pp-note">{dd.note.trim()}</p>}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

