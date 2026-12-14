"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { locale, t as tr, tn } from "@/lib/i18n";
import {
  MON, MONTHS, PALETTE, WEEK, blankYear, calLines, AREAS, delta, habitRate, holidays, inkFor, iso, marksOn, monthAvg, monthGrid, normalize, quarterOf, uid,
  type CalData, type Mark,
} from "@/lib/calendar";
import { useCalendar } from "@/lib/useCalendar";
import { cityLabel, loadMunicipal, localHolidays, parseCity, type LocalMark } from "@/lib/feriadosLocais";
import { supabase } from "@/lib/supabase";
import CidadePicker from "./CidadePicker";
import MeuMes, { Seta } from "./MeuMes";
import CalPrint, { type PrintWhat } from "./CalPrint";
import Icon from "./Icon";
import Dropinho, { type Mood } from "./Dropinho";
import { Bubble } from "./Views";

type Up = (fn: (d: CalData) => CalData) => void;
const firstYear = () => { const n = new Date(); return n.getMonth() >= 9 ? n.getFullYear() + 1 : n.getFullYear(); };

export default function Calendario({ say, city, setCity }: { say: (m: string) => void; city: string | null; setCity: (c: string | null) => void }) {
  const [year, setYear] = useState(firstYear);
  const cal = useCalendar(year, say);
  const now = new Date();
  const [month, setMonth] = useState(() => (now.getFullYear() === year ? now.getMonth() : 0));
  const [day, setDay] = useState<string | null>(null);
  const [custom, setCustom] = useState(false);
  const [printAsk, setPrintAsk] = useState(false);
  const [printing, setPrinting] = useState<PrintWhat | null>(null);
  const [mun, setMun] = useState<Awaited<ReturnType<typeof loadMunicipal>> | null>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const meu = useRef<HTMLDivElement>(null);
  // Notas de dezembro do ano anterior: para janeiro também ter com quem comparar.
  const [prevDec, setPrevDec] = useState<(number | null)[] | null>(null);
  useEffect(() => {
    let live = true; setPrevDec(null);
    supabase.from("cal_years").select("data").eq("year", year - 1).maybeSingle().then(({ data: row }) => {
      if (live && row?.data) setPrevDec(normalize(row.data as CalData, year - 1).months[11].rate);
    });
    return () => { live = false; };
  }, [year]);
  useEffect(() => { setMonth(new Date().getFullYear() === year ? new Date().getMonth() : 0); }, [year]);
  useEffect(() => { if (city && !mun) loadMunicipal().then(setMun); }, [city, mun]);
  // Feriados do estado e da cidade: calculados na hora (mudou a cidade, muda o calendário), nunca salvos.
  const local = useMemo<LocalMark[]>(() => {
    if (!cal.data || cal.data.local === false) return [];
    const nat = new Set(cal.data.marks.filter((k) => k.cat === "feriado").map((k) => k.date));
    return localHolidays(year, city, mun, nat);
  }, [cal.data, year, city, mun]);
  const view = useMemo(() => cal.data && { ...cal.data, marks: [...cal.data.marks, ...local] }, [cal.data, local]);

  if (!cal.data || !view) return <div className="loading">{tr("Abrindo seu calendário…")}</div>;
  const data = view, up = cal.update;
  const goMonth = (m: number) => { setMonth(m); sheet.current?.scrollIntoView({ behavior: "smooth", block: "start" }); };

  return (
    <section className="cal">
      <div className="top">
        <div><h2>{tr("Calendário")} {year}</h2><p>{tr("Seu ano em trimestres: um tema, quatro palavras e hábitos novos para cada fase. Clique em qualquer texto para escrever.")}</p></div>
        <div className="cal-tools">
          <span className={`savest ${cal.state}`}>{cal.state === "saving" ? tr("Salvando…") : cal.state === "saved" ? tr("Salvo") : cal.state === "error" ? tr("Não salvou") : ""}</span>
          <div className="month" role="group" aria-label={tr("Ano")}>
            <button className="ghost ico" onClick={() => setYear(year - 1)} aria-label={tr("Ano anterior")}><Icon n="left" /></button>
            <strong>{year}</strong>
            <button className="ghost ico" onClick={() => setYear(year + 1)} aria-label={tr("Próximo ano")}><Icon n="right" /></button>
          </div>
          <button className="chip" onClick={() => setPrintAsk(true)}><Icon n="print" /> {tr("Imprimir ou PDF")}</button>
          <button className="chip" onClick={() => setCustom(true)}><Icon n="edit" /> {tr("Personalizar")}</button>
        </div>
      </div>

      <Ano data={data} up={up} year={year} goMonth={goMonth} city={city} />

      <div className="mtabs" role="tablist" aria-label={tr("Meses")}>
        {MON.map((m, i) => {
          const c = data.quarters[quarterOf(i)].color;
          return <button key={m} role="tab" aria-selected={i === month} className={i === month ? "on" : ""} style={{ "--q": c, "--qi": inkFor(c) } as React.CSSProperties} onClick={() => setMonth(i)}>{m}</button>;
        })}
      </div>

      <div ref={sheet} style={{ scrollMarginTop: 90 }}>
        <Mes data={data} up={up} year={year} m={month} openDay={setDay} setMonth={setMonth} prevDec={prevDec}
          goMeu={() => meu.current?.scrollIntoView({ behavior: "smooth", block: "start" })} />
      </div>

      <MeuMes ref={meu} data={data} up={up} year={year} m={month} setMonth={setMonth} prevDec={prevDec} />

      {day && <Dia data={data} up={up} date={day} close={() => setDay(null)} />}
      {custom && <Personalizar data={cal.data} up={up} year={year} close={() => setCustom(false)} city={city} setCity={setCity} nLocal={local.length} />}
      {printAsk && <PrintAsk year={year} month={month} close={() => setPrintAsk(false)} go={(w) => { setPrintAsk(false); setPrinting(w); }} />}
      {printing && <CalPrint data={data} year={year} what={printing} done={() => setPrinting(null)} />}
    </section>
  );
}

/* ---------- Visão do ano: Dropinho, palavra do ano e trimestres ---------- */
function Ano({ data, up, year, goMonth, city }: { data: CalData; up: Up; year: number; goMonth: (m: number) => void; city: string | null }) {
  const lines = useMemo(() => {
    const l = calLines(data, year);
    if (!city) l.splice(1, 0, tr("Me conta sua cidade em Personalizar que eu coloco os feriados de lá."));
    return l;
  }, [data, year, city]);
  const [line, setLine] = useState("");
  const linesRef = useRef(lines); linesRef.current = lines;
  const next = () => setLine((l) => { const p = linesRef.current; let s = l; for (let i = 0; i < 6 && s === l; i++) s = p[Math.floor(Math.random() * p.length)]; return s; });
  useEffect(() => { const t0 = setTimeout(() => setLine(linesRef.current[0]), 500); const t = setInterval(next, 20000); return () => { clearTimeout(t0); clearInterval(t); }; }, [year]); // eslint-disable-line react-hooks/exhaustive-deps

  const now = new Date(), h = now.getHours();
  const today = iso(now.getFullYear(), now.getMonth(), now.getDate());
  const qNow = data.quarters[quarterOf(now.getMonth())];
  const nH = qNow.habits.filter((x) => x.trim()).length, doneToday = (data.days[today]?.habits ?? []).length;
  const mood: Mood = h >= 23 || h < 6 ? "sleepy" : now.getFullYear() === year && nH && doneToday >= nH ? "happy" : "ok";

  return (
    <div className="ano">
      <div className="ano-bot">
        <div className="robot-slot">
          <Bubble text={line} />
          <Dropinho mood={mood} lookAt={null} onPoke={next} />
        </div>
      </div>
      <div className="ano-main">
        <label className="intent">
          <small>{tr("Palavra do ano")}</small>
          <input className="ed big" value={data.intention} placeholder={tr("Uma palavra para {y}", { y: year })} maxLength={40}
            onChange={(e) => up((d) => ({ ...d, intention: e.target.value }))} />
        </label>
        <div className="qs">
          {data.quarters.map((q, i) => {
            const r = habitRate(data, year, i);
            return (
              <div className="qcard" key={i} style={{ "--q": q.color } as React.CSSProperties}>
                <div className="qh">
                  <button className="qlink" onClick={() => goMonth(i * 3)} title={tr("Abrir os meses deste trimestre")}>{tr("{n}º tri", { n: i + 1 })} · {MON[i * 3]}–{MON[i * 3 + 2]} <Icon n="right" /></button>
                  {r != null && <span className="qpct">{Math.round(r * 100)}%</span>}
                </div>
                <input className="ed h" value={q.name} placeholder={tr("Tema")} maxLength={30}
                  onChange={(e) => up((d) => { d.quarters[i].name = e.target.value; return d; })} />
                <div className="words">
                  {q.words.map((w, j) => (
                    <input key={j} className="ed w" value={w} placeholder={tr("palavra {n}", { n: j + 1 })} maxLength={24}
                      onChange={(e) => up((d) => { d.quarters[i].words[j] = e.target.value; return d; })} />
                  ))}
                </div>
                <small className="lbl">{tr("Hábitos novos")}</small>
                {q.habits.map((hb, j) => (
                  <input key={j} className="ed hb" value={hb} placeholder={tr("Hábito {n}", { n: j + 1 })} maxLength={40}
                    onChange={(e) => up((d) => { d.quarters[i].habits[j] = e.target.value; return d; })} />
                ))}
                {r != null && <div className="bar"><i style={{ width: `${Math.round(r * 100)}%`, background: q.color }} /></div>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------- Folha do mês (igual ao calendário de papel) ---------- */
function Mes({ data, up, year, m, openDay, setMonth, prevDec, goMeu }: { data: CalData; up: Up; year: number; m: number; openDay: (d: string) => void; setMonth: (m: number) => void; prevDec: (number | null)[] | null; goMeu: () => void }) {
  const qi = quarterOf(m), q = data.quarters[qi], md = data.months[m];
  const now = new Date(), today = iso(now.getFullYear(), now.getMonth(), now.getDate());
  const cats = Object.fromEntries(data.cats.map((c) => [c.id, c]));
  const nH = q.habits.length;
  const words = q.words.filter((w) => w.trim());

  return (
    <div className="sheet" style={{ "--q": q.color, "--qi": inkFor(q.color) } as React.CSSProperties}>
      <div className="sheet-in">
        <aside className="mside">
          <div className="mnav">
            <button className="x" onClick={() => setMonth(Math.max(0, m - 1))} disabled={m === 0} aria-label={tr("Mês anterior")}><Icon n="left" /></button>
            <b className="mname">{MON[m]}</b>
            <button className="x" onClick={() => setMonth(Math.min(11, m + 1))} disabled={m === 11} aria-label={tr("Próximo mês")}><Icon n="right" /></button>
          </div>
          <input className="ed theme" value={q.name} placeholder={tr("TEMA")} maxLength={30} aria-label={tr("Tema do trimestre")}
            onChange={(e) => up((d) => { d.quarters[qi].name = e.target.value; return d; })} />
          <small className="lbl">{tr("Hábitos do trimestre")}</small>
          <ul className="hlist">
            {q.habits.map((hb, j) => (
              <li key={j}><input className="ed" value={hb} placeholder={tr("Hábito {n}", { n: j + 1 })} maxLength={40}
                onChange={(e) => up((d) => { d.quarters[qi].habits[j] = e.target.value; return d; })} /></li>
            ))}
          </ul>
          <textarea className="ed mtext" rows={4} value={md.text} placeholder={tr("Uma frase para {m}. O que você quer lembrar o mês inteiro?", { m: MONTHS[m].toLowerCase() })}
            onChange={(e) => up((d) => { d.months[m].text = e.target.value; return d; })} />
          {(() => {
            const avg = monthAvg(md), prev = m > 0 ? monthAvg(data.months[m - 1]) : prevDec ? monthAvg({ rate: prevDec }) : null;
            const r1 = (x: number | null) => (x == null ? null : Math.round(x * 10) / 10);
            return (
              <div className="checkin">
                <b>{tr("MEU MÊS")}</b>
                {AREAS.map((a, j) => {
                  const v = md.rate[j];
                  return (
                    <div key={a.key} className="ck" title={tr(a.desc)}>
                      <span>{tr(a.name)}</span>
                      <div role="radiogroup" aria-label={tr(a.name)}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button key={n} role="radio" aria-checked={v === n} aria-label={tr("{n} de 5", { n })} className={v != null && v >= n ? "on" : ""}
                            onClick={() => up((d) => { const r = d.months[m].rate; r[j] = r[j] === n ? 0 : n; return d; })} />
                        ))}
                      </div>
                    </div>
                  );
                })}
                <span className="ck-avg">
                  <small>{tr("Média")}</small>
                  <strong>{avg == null ? "–" : avg.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</strong><small>/5</small>
                  <Seta d={delta(r1(avg), r1(prev))} vs={m > 0 ? MONTHS[m - 1].toLowerCase() : ""} />
                </span>
                <button className="ck-go" onClick={goMeu}>{tr("Ver evolução")} →</button>
              </div>
            );
          })()}
        </aside>

        <div className="gridwrap">
          <div className="words-top">
            {(words.length ? words : [tr("Defina 4 palavras para o trimestre")]).map((w, i) => <span key={i} className={words.length ? "" : "ph"}>· {w.toUpperCase()}</span>)}
          </div>
          <div className="wk">{WEEK.map((w) => <span key={w}>{w}</span>)}</div>
          <div className="days" style={{ "--weeks": monthGrid(year, m).length } as React.CSSProperties}>
            {monthGrid(year, m).flat().map((c) => {
              const ms = c.out ? [] : marksOn(data.marks, c.date);
              const hs = data.days[c.date]?.habits ?? [];
              const note = data.days[c.date]?.note;
              return (
                <button key={c.date} className={`day${c.out ? " out" : ""}${c.date === today ? " today" : ""}`} disabled={c.out}
                  onClick={() => openDay(c.date)} aria-label={`${tr("{d} de {m}", { d: c.d, m: MONTHS[m] })}${ms.length ? ": " + ms.map((k) => k.label).join(", ") : ""}`}>
                  <span className="dn">{c.d}</span>
                  {!c.out && note && <i className="has-note" title={tr("Tem anotação")} />}
                  {!c.out && nH > 0 && (
                    <span className="hdots" aria-hidden="true">{q.habits.map((_, j) => <i key={j} className={hs.includes(j) ? "on" : ""} />)}</span>
                  )}
                  {ms.length > 0 && (
                    <span className="tags">
                      {ms.slice(0, 2).map((k) => { const ct = cats[k.cat] ?? data.cats[0]; return <span key={k.id + c.date} style={{ background: ct?.color, color: ct?.ink }}>{k.label}</span>; })}
                      {ms.length > 2 && <span className="more">+{ms.length - 2}</span>}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <label className="notes">
        <span className="sr">{tr("Anotações de {m}", { m: MONTHS[m] })}</span>
        <textarea value={md.notes} placeholder={tr("Anotações de {m}", { m: MONTHS[m].toLowerCase() }) + "…"} rows={4}
          onChange={(e) => up((d) => { d.months[m].notes = e.target.value; return d; })} />
      </label>
    </div>
  );
}

/* ---------- Um dia: hábitos, datas e anotação ---------- */
function Dia({ data, up, date, close }: { data: CalData; up: Up; date: string; close: () => void }) {
  const [y, mo, d] = date.split("-").map(Number);
  const q = data.quarters[quarterOf(mo - 1)];
  const dd = data.days[date] ?? {};
  const ms = marksOn(data.marks, date);
  const [label, setLabel] = useState("");
  const [cat, setCat] = useState(data.cats.find((c) => c.id === "aniversario")?.id ?? data.cats[0]?.id ?? "");
  const [repeat, setRepeat] = useState<"" | "month" | "year">("");
  const wd = new Date(y, mo - 1, d).toLocaleDateString(locale(), { weekday: "long" });
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && close(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [close]);

  const setDay = (fn: (x: { note?: string; habits?: number[] }) => void) => up((D) => { const x = D.days[date] ?? {}; fn(x); D.days[date] = x; return D; });
  const add = (e: React.FormEvent) => {
    e.preventDefault(); const t = label.trim(); if (!t) return;
    up((D) => ({ ...D, marks: [...D.marks, { id: uid(), date, label: t, cat, ...(repeat ? { repeat } : {}) } as Mark] }));
    setLabel(""); setRepeat("");
  };

  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="daym" role="dialog" aria-modal="true" aria-label={tr("{d} de {m}", { d, m: MONTHS[mo - 1] })} style={{ "--q": q.color, "--qi": inkFor(q.color) } as React.CSSProperties}>
        <div className="bh"><h3>{tr("{d} de {m}", { d, m: MONTHS[mo - 1] })} <small>{wd}</small></h3><button className="x" onClick={close} aria-label={tr("Fechar")}><Icon n="x" /></button></div>

        <div>
          <small className="lbl">{tr("Hábitos do trimestre")}{q.name ? ` · ${q.name}` : ""}</small>
          {q.habits.some((h) => h.trim()) ? (
            <div className="hchk">
              {q.habits.map((h, j) => h.trim() && (
                <button key={j} className={`hrow${dd.habits?.includes(j) ? " on" : ""}`}
                  onClick={() => setDay((x) => { const s = new Set(x.habits ?? []); if (s.has(j)) s.delete(j); else s.add(j); x.habits = [...s].sort(); })}>
                  <span className="chk">{dd.habits?.includes(j) && <Icon n="check" />}</span>{h}
                </button>
              ))}
            </div>
          ) : <p className="empty" style={{ padding: "6px 0" }}>{tr("Escreva os hábitos do trimestre lá em cima, que eles aparecem aqui pra marcar.")}</p>}
        </div>

        <div>
          <small className="lbl">{tr("Datas e eventos")}</small>
          {ms.map((k) => {
            const ct = data.cats.find((c) => c.id === k.cat);
            return (
              <div key={k.id} className="mk">
                <span className="tagc" style={{ background: ct?.color, color: ct?.ink }}>{ct?.name ?? "Etiqueta"}</span>
                <span className="grow">{k.label}{k.repeat && <small> · repete todo {k.repeat === "month" ? "mês" : "ano"}</small>}{"local" in k && <small> · {k.local === "cidade" ? "da sua cidade" : "do seu estado"}</small>}</span>
                {!("local" in k) && <button className="x" aria-label={`Apagar ${k.label}`} onClick={() => up((D) => ({ ...D, marks: D.marks.filter((z) => z.id !== k.id) }))}><Icon n="x" /></button>}
              </div>
            );
          })}
          <form className="add mini-f wrap" onSubmit={add}>
            <input name="t" value={label} onChange={(e) => setLabel(e.target.value)} placeholder={tr("Ex.: Aniversário da Ana")} maxLength={40} />
            <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label={tr("Etiqueta")}>{data.cats.map((c) => <option key={c.id} value={c.id}>{tr(c.name)}</option>)}</select>
            <select value={repeat} onChange={(e) => setRepeat(e.target.value as typeof repeat)} aria-label={tr("Repetir")}>
              <option value="">{tr("Só esse dia")}</option><option value="month">{tr("Todo mês")}</option><option value="year">{tr("Todo ano")}</option>
            </select>
            <button className="btn" aria-label={tr("Adicionar")}><Icon n="plus" /></button>
          </form>
        </div>

        <label style={{ display: "grid", gap: 6 }}>
          <small className="lbl">{tr("Anotação do dia")}</small>
          <textarea className="field" style={{ height: 110, paddingBlock: 10 }} value={dd.note ?? ""} placeholder={tr("Como foi o dia? O que você aprendeu?")}
            onChange={(e) => setDay((x) => { x.note = e.target.value; })} />
        </label>
      </div>
    </div>
  );
}

/* ---------- Personalizar: etiquetas, cores, check-in, hábitos, recomeçar ---------- */
function Personalizar({ data, up, year, close, city, setCity, nLocal }: { data: CalData; up: Up; year: number; close: () => void; city: string | null; setCity: (c: string | null) => void; nLocal: number }) {
  const [reset, setReset] = useState(false);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && close(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [close]);
  const used = (id: string) => data.marks.filter((k) => k.cat === id).length;
  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="custom" role="dialog" aria-modal="true" aria-label={tr("Personalizar calendário")}>
        <div className="bh"><h3>Personalizar {year}</h3><button className="x" onClick={close} aria-label={tr("Fechar")}><Icon n="x" /></button></div>

        <section>
          <h4>{tr("Cores dos trimestres")}</h4>
          {data.quarters.map((q, i) => (
            <div className="prow" key={i}>
              <span className="pl">{tr("{n}º trimestre", { n: i + 1 })}{q.name ? ` · ${q.name}` : ""}</span>
              <Swatches value={q.color} onPick={(c) => up((d) => { d.quarters[i].color = c; return d; })} />
            </div>
          ))}
        </section>

        <section>
          <h4>{tr("Quantos hábitos por trimestre")}</h4>
          {data.quarters.map((q, i) => (
            <div className="prow" key={i}>
              <span className="pl">{tr("{n}º trimestre", { n: i + 1 })}</span>
              <div className="steps">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} className={`chip${q.habits.length === n ? " on" : ""}`}
                    onClick={() => up((d) => { const h = d.quarters[i].habits; d.quarters[i].habits = n > h.length ? [...h, ...Array(n - h.length).fill("")] : h.slice(0, n); return d; })}>{n}</button>
                ))}
              </div>
            </div>
          ))}
        </section>

        <section>
          <h4>{tr("Etiquetas dos dias")}</h4>
          <p className="foot" style={{ marginTop: 0 }}>{tr("São as faixas coloridas que aparecem embaixo de cada dia.")}</p>
          {data.cats.map((c, i) => (
            <div className="prow" key={c.id}>
              <input className="field" style={{ height: 40, flex: "1 1 140px" }} value={c.name} maxLength={24} aria-label={tr("Nome da etiqueta")}
                onChange={(e) => up((d) => { d.cats[i].name = e.target.value; return d; })} />
              <Swatches value={c.color} onPick={(col) => up((d) => { d.cats[i] = { ...d.cats[i], color: col, ink: inkFor(col) }; return d; })} />
              <button className="x" disabled={data.cats.length <= 1} title={used(c.id) ? tr("Apaga também {n} datas com essa etiqueta", { n: used(c.id) }) : tr("Apagar")} aria-label={tr("Apagar etiqueta {x}", { x: c.name })}
                onClick={() => up((d) => ({ ...d, cats: d.cats.filter((z) => z.id !== c.id), marks: d.marks.filter((k) => k.cat !== c.id) }))}><Icon n="x" /></button>
            </div>
          ))}
          <button className="ghost" onClick={() => up((d) => ({ ...d, cats: [...d.cats, { id: uid(), name: "Nova etiqueta", color: "#3ecfa0", ink: inkFor("#3ecfa0") }] }))}><Icon n="plus" /> {tr("Nova etiqueta")}</button>
        </section>


        <section>
          <h4>{tr("Feriados")}</h4>
          <p className="foot" style={{ marginTop: 0 }}>
            {city ? <>{tr("Os nacionais já vêm marcados.")} {data.local === false ? tr("Os de {c} estão escondidos.", { c: cityLabel(city) }) : nLocal ? tn(nLocal, "Também aparece {n} feriado do seu estado e de {c} (a lista das cidades é pública e pode ter falhas; confira com a prefeitura).", "Também aparecem {n} feriados do seu estado e de {c} (a lista das cidades é pública e pode ter falhas; confira com a prefeitura).", { c: parseCity(city)?.name ?? "" }) : tr("Não achei feriados de {c} na minha lista. Você pode marcar os da sua cidade clicando no dia.", { c: parseCity(city)?.name ?? "" })}</>
              : tr("Os nacionais já vêm marcados. Escolha sua cidade para ver também os feriados do seu estado e da sua cidade.")}
          </p>
          <CidadePicker value={city} onPick={setCity} />
          {city && (
            <label className="prow" style={{ gap: 8, cursor: "pointer" }}>
              <input type="checkbox" checked={data.local !== false} onChange={(e) => up((d) => ({ ...d, local: e.target.checked }))} />
              Mostrar feriados do estado e da cidade
            </label>
          )}
          <div className="prow">
            <button className="ghost" onClick={() => up((d) => {
              const have = new Set(d.marks.map((k) => k.date + k.label));
              return { ...d, marks: [...d.marks, ...holidays(year).filter((h) => !have.has(h.date + h.label)).map((h) => ({ ...h, id: uid() }))], local: true };
            })}>{tr("Recolocar feriados")}</button>
            <button className="ghost" onClick={() => up((d) => ({ ...d, local: false, marks: d.marks.filter((k) => k.cat !== "feriado" && k.cat !== "trimestre") }))}>{tr("Tirar todos os feriados")}</button>
          </div>
        </section>

        <section>
          <h4>{tr("Recomeçar {y}", { y: year })}</h4>
          {!reset ? <button className="ghost" onClick={() => setReset(true)}>{tr("Zerar o calendário de {y}", { y: year })}</button> : (
            <div className="prow">
              <span className="warn" style={{ margin: 0 }}>{tr("Isso apaga tudo que você escreveu em {y}. Tem certeza?", { y: year })}</span>
              <button className="btn" style={{ background: "#d64545", borderColor: "#d64545" }} onClick={() => { up(() => blankYear(year)); setReset(false); close(); }}>{tr("Sim, zerar")}</button>
              <button className="ghost" onClick={() => setReset(false)}>{tr("Cancelar")}</button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/* ---------- Escolher o que imprimir ---------- */
function PrintAsk({ year, month, close, go }: { year: number; month: number; close: () => void; go: (w: PrintWhat) => void }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && close(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [close]);
  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="custom" role="dialog" aria-modal="true" aria-label={tr("Imprimir calendário")}>
        <div className="bh"><h3>{tr("Imprimir ou salvar em PDF")}</h3><button className="x" onClick={close} aria-label={tr("Fechar")}><Icon n="x" /></button></div>
        <p className="foot" style={{ margin: 0 }}>{tr("Sai em folha A4 deitada, com fundo branco pra economizar tinta. Tudo que você escreveu vai junto, e o que está vazio vira linha pra preencher à mão.")}</p>
        <div className="pchoice">
          <button className="ghost" onClick={() => go({ kind: "month", m: month })}><b>{tr("Só {m}", { m: MONTHS[month].toLowerCase() })}</b><small>{tr("1 folha")}</small></button>
          <button className="ghost" onClick={() => go({ kind: "year" })}><b>O ano de {year} inteiro</b><small>{tr("13 folhas: a visão do ano e os 12 meses")}</small></button>
        </div>
      </div>
    </div>
  );
}

function Swatches({ value, onPick }: { value: string; onPick: (c: string) => void }) {
  return (
    <div className="sws" role="radiogroup">
      {PALETTE.map((c) => <button key={c} role="radio" aria-checked={value === c} aria-label={c} className={value === c ? "on" : ""} style={{ background: c }} onClick={() => onPick(c)} />)}
    </div>
  );
}
