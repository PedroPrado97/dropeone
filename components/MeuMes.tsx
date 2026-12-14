"use client";
import { forwardRef } from "react";
import { locale, t as tr } from "@/lib/i18n";
import { AREAS, MON, MONTHS, delta, monthAvg, type CalData } from "@/lib/calendar";

type Up = (fn: (d: CalData) => CalData) => void;
const fmt = (n: number) => n.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Setinha de comparação com o mês anterior: ↑ subiu, ↓ caiu, = igual. */
export function Seta({ d, vs }: { d: number | null; vs?: string }) {
  if (d == null) return null;
  const cls = d > 0 ? "up" : d < 0 ? "down" : "eq";
  const txt = d > 0 ? `↑ ${fmt(d)}` : d < 0 ? `↓ ${fmt(-d)}` : "=";
  const label = d > 0 ? tr("subiu {n} desde {m}", { n: fmt(d), m: vs ?? "" }) : d < 0 ? tr("caiu {n} desde {m}", { n: fmt(-d), m: vs ?? "" }) : tr("igual a {m}", { m: vs ?? "" });
  return <span className={`mm-seta ${cls}`} title={label} aria-label={label}>{txt}</span>;
}

/** Mini gráfico do ano: 12 barrinhas, uma por mês (vazia = sem nota). */
function Linha({ vals, m, onPick, big }: { vals: (number | null)[]; m: number; onPick?: (i: number) => void; big?: boolean }) {
  return (
    <div className={`mm-spark${big ? " big" : ""}`} role={onPick ? "group" : "img"}
      aria-label={tr("Notas do ano: {x}", { x: vals.map((v, i) => `${MON[i]} ${v == null ? "–" : fmt(v)}`).join(", ") })}>
      {vals.map((v, i) => {
        const bar = <i style={{ height: v == null ? undefined : `${Math.max(8, (v / 5) * 100)}%` }} className={v == null ? "nil" : ""} />;
        return onPick
          ? <button key={i} className={i === m ? "on" : ""} onClick={() => onPick(i)} title={`${MONTHS[i]}: ${v == null ? tr("sem nota") : fmt(v)}`}>{bar}<small>{MON[i].slice(0, 1)}</small></button>
          : <span key={i} className={i === m ? "on" : ""}>{bar}</span>;
      })}
    </div>
  );
}

/** "Meu mês": nota de 0 a 5 em 5 áreas da vida, média do mês e comparação com os meses anteriores. */
const MeuMes = forwardRef<HTMLDivElement, { data: CalData; up: Up; year: number; m: number; setMonth: (m: number) => void; prevDec: (number | null)[] | null }>(
  function MeuMes({ data, up, year, m, setMonth, prevDec }, ref) {
    const md = data.months[m];
    const prevRate = m > 0 ? data.months[m - 1].rate : prevDec;
    const prevName = m > 0 ? MONTHS[m - 1].toLowerCase() : tr("dezembro de {y}", { y: year - 1 });
    const avg = monthAvg(md), prevAvg = prevRate ? monthAvg({ rate: prevRate }) : null;
    const nRated = md.rate.filter((x) => x != null).length;
    const avgs = data.months.map((x) => monthAvg(x));
    const old = (md.energy || md.focus) ? data.checkin.map((c, i) => `${tr(c)} ${[md.energy, md.focus][i] || "–"}/5`).join(" · ") : "";
    const set = (j: number, n: number) => up((d) => { const r = d.months[m].rate; r[j] = r[j] === n ? null : n; return d; });

    return (
      <div className="meumes box" ref={ref} style={{ scrollMarginTop: 90 }}>
        <div className="mm-head">
          <div>
            <h3>{tr("Meu mês")} · {MONTHS[m]} {year}</h3>
            <p>{tr("Dê uma nota de 0 a 5 para cada área. Mês a mês você enxerga onde está evoluindo e onde o ritmo caiu.")}</p>
          </div>
        </div>

        <div className="mm-rows">
          {AREAS.map((a, j) => {
            const v = md.rate[j], pv = prevRate?.[j] ?? null;
            return (
              <div className="mm-row" key={a.key}>
                <div className="mm-name">
                  <b>{tr(a.name)}</b>
                  <small>{tr(a.desc)}</small>
                </div>
                <div className="mm-pick" role="radiogroup" aria-label={tr(a.name)}>
                  {[0, 1, 2, 3, 4, 5].map((n) => (
                    <button key={n} role="radio" aria-checked={v === n} className={v === n ? "on" : v != null && n < v ? "fill" : ""}
                      aria-label={tr("{n} de 5", { n })} onClick={() => set(j, n)}>{n}</button>
                  ))}
                </div>
                <div className="mm-score">
                  <strong>{v == null ? "–" : v}<span>/5</span></strong>
                  <Seta d={delta(v, pv)} vs={prevName} />
                </div>
                <Linha vals={data.months.map((x) => x.rate[j])} m={m} />
              </div>
            );
          })}
        </div>

        <div className="mm-foot">
          <div className="mm-avg">
            <small>{tr("Média do mês")}</small>
            <div className="mm-big">
              <strong>{avg == null ? "–" : fmt(avg)}<span> / 5</span></strong>
              <Seta d={delta(avg == null ? null : Math.round(avg * 10) / 10, prevAvg == null ? null : Math.round(prevAvg * 10) / 10)} vs={prevName} />
            </div>
            <p>
              {avg == null ? tr("Toque nos números acima para dar suas notas.")
                : nRated < AREAS.length ? tr("{n} de 5 áreas com nota.", { n: nRated })
                : prevAvg == null ? tr("No próximo mês aparece a comparação.")
                : tr("Comparado com {m}.", { m: prevName })}
            </p>
          </div>
          <div className="mm-year">
            <small>{tr("Seu ano")}</small>
            <Linha vals={avgs} m={m} onPick={setMonth} big />
          </div>
        </div>
        <p className="mm-note">{tr("Uma referência para reflexão, não uma nota sobre seu valor pessoal.")}</p>
        {old && <p className="mm-old">{tr("Check-in antigo deste mês")}: {old}</p>}
      </div>
    );
  },
);
export default MeuMes;
