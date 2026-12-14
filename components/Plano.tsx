"use client";
import { useEffect, useMemo, useState } from "react";
import { locale, t as tr, tn } from "@/lib/i18n";
import type { Store } from "@/lib/useData";
import type { InboxItem } from "@/lib/types";
import { daysBetween, whenLabel } from "@/lib/inbox";
import { addMarks, removeMarks } from "@/lib/calMarks";
import { ROAD_FACTOR, fuelCost, straightKm, parseCities, plan, type City, type PlanEvent } from "@/lib/plano";
import { brl } from "@/lib/finance";
import { ymd } from "@/lib/dates";
import { supabase } from "@/lib/supabase";
import Icon from "./Icon";
import Dinheiro from "./Dinheiro";
import Duo from "./Duo";

/* Lista de cidades do IBGE (com latitude/longitude), baixada só quando precisa. */
let citiesP: Promise<City[]> | null = null;
const loadCities = () => (citiesP ??= fetch("/cidades.txt").then((r) => r.text()).then(parseCities).catch(() => { citiesP = null; return []; }));

const LS_PRICE = "droppex-preco-gasolina", LS_HOME = "droppex-minha-cidade";
const DEFAULT_PRICE = 6.39;
const num = (s: string) => { const n = Number(s.replace(/\s|r\$/gi, "").replace(/\.(?=\d{3}\b)/g, "").replace(",", ".")); return Number.isFinite(n) ? n : 0; };
const fmt = (n: number, d = 1) => n.toLocaleString("pt-BR", { maximumFractionDigits: d });

/** Distância de carro pela estrada (OpenStreetMap, serviço gratuito e sem chave). null se não der. */
async function roadKm(a: City, b: City): Promise<number | null> {
  const key = `droppex-rota-${a.name}-${a.uf}-${b.name}-${b.uf}`;
  try { const c = localStorage.getItem(key); if (c) return +c; } catch {}
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=false`, { signal: ctl.signal });
    clearTimeout(t);
    const j = await r.json();
    const m = j?.routes?.[0]?.distance;
    if (!m) return null;
    const km = Math.round(m / 1000);
    try { localStorage.setItem(key, String(km)); } catch {}
    return km;
  } catch { return null; }
}

type Status = { s: "pending" | "done" | "skipped"; undo?: () => Promise<void> };

/** Cartão da "mensagem completa": mostra as partes (Agenda, Tarefas, Finanças) para confirmar tudo de uma vez ou uma por uma. */
export default function PlanoCard({ item, store, say, finish, single }: {
  item: InboxItem; store: Store; say: (m: string) => void;
  /** Tudo resolvido: tira o item da caixa e oferece Desfazer geral. */
  finish: (text: string, undoAll: () => Promise<void>) => void;
  /** "Tratar como um item só": volta ao cartão normal. */
  single: () => void;
}) {
  const [cities, setCities] = useState<City[]>([]);
  useEffect(() => { loadCities().then(setCities); }, []);
  const p = useMemo(() => plan(item.content, new Date(), cities), [item.content, cities]);

  // Gasolina: km da ida, km/l e preço do litro (tudo editável).
  const [km, setKm] = useState(""); const [kmSrc, setKmSrc] = useState<"estrada" | "aprox" | "">("");
  const [kml, setKml] = useState(""); const [price, setPrice] = useState("");
  const [round, setRound] = useState(true);
  const [from, setFrom] = useState<City | null>(null);
  useEffect(() => {
    const f = p.fuel; if (!f) return;
    setKml(fmt(f.kmL));
    try { setPrice(fmt(+(localStorage.getItem(LS_PRICE) ?? DEFAULT_PRICE), 2)); } catch { setPrice(fmt(DEFAULT_PRICE, 2)); }
    let origin = f.from;
    try {
      if (origin) localStorage.setItem(LS_HOME, `${origin.name};${origin.uf}`);
      else { const h = localStorage.getItem(LS_HOME)?.split(";"); origin = h ? cities.find((c) => c.name === h[0] && c.uf === h[1]) ?? null : null; }
    } catch {}
    setFrom(origin);
    if (!origin || !f.to) return;
    const o = origin, d = f.to;
    setKm(String(Math.round(straightKm(o, d) * ROAD_FACTOR))); setKmSrc("aprox");
    roadKm(o, d).then((r) => { if (r) { setKm(String(r)); setKmSrc("estrada"); } });
  }, [p.fuel, cities]); // eslint-disable-line react-hooks/exhaustive-deps

  const fc = p.fuel ? fuelCost(num(km), num(kml), num(price), round) : null;
  const [off, setOff] = useState<Record<string, boolean>>({});
  const lines = [...p.costs.map((c) => ({ id: c.id, label: c.label, amount: c.amount })), ...(p.fuel && fc && fc.cost > 0 ? [{ id: "fuel", label: p.fuel.etanol ? "Etanol" : "Gasolina", amount: fc.cost }] : [])];
  const total = lines.reduce((s, l) => s + (off[l.id] ? 0 : l.amount), 0);
  const goalName = `${p.title}${lines.length ? ` (${lines.filter((l) => !off[l.id]).map((l) => l.label.replace(/\s*\(.*\)/, "").toLowerCase()).join(", ")})` : ""}`;

  const rowIds = [...p.events.map((e) => e.id), ...p.tasks.map((t) => t.id), ...(lines.length ? ["goal"] : [])];
  const [st, setSt] = useState<Record<string, Status>>({});
  const [busy, setBusy] = useState(false);
  const status = (id: string) => st[id]?.s ?? "pending";
  const pending = rowIds.filter((id) => status(id) === "pending");

  async function doEvent(e: PlanEvent): Promise<Status["undo"] | null> {
    if (!e.start) return null;
    const ev = await store.create("events", { title: e.title, starts_at: e.start.toISOString(), kind: e.kind ?? "reminder", yearly: false });
    if (!ev) return null;
    const items = daysBetween(e.start, e.end).map((date) => ({ date, label: e.title, cat: e.cat ?? "viagem" }));
    const marks = await addMarks(items);
    if (marks.error) say(tr("Foi para a Agenda, mas não consegui marcar no Calendário: ") + marks.error);
    return async () => { await store.remove("events", ev.id); if (marks.ids.length) await removeMarks(items.map((m) => m.date), marks.ids); };
  }
  async function run(id: string): Promise<Status["undo"] | null> {
    const e = p.events.find((x) => x.id === id);
    if (e) return doEvent(e);
    const t = p.tasks.find((x) => x.id === id);
    if (t) {
      const made = await store.create("tasks", { title: t.title, due: t.due ? ymd(t.due) : null });
      return made ? async () => { await store.remove("tasks", made.id); } : null;
    }
    if (id === "goal") {
      if (p.fuel) try { localStorage.setItem(LS_PRICE, String(num(price))); } catch {}
      const { data, error } = await supabase.from("fin_goals").insert({ name: goalName, target: Math.round(total * 100) / 100, due: p.firstDay ? ymd(p.firstDay) : null } as never).select("id").single();
      if (error || !data) { say(tr("Não consegui guardar em Finanças: ") + (error?.message ?? "erro")); return null; }
      const gid = (data as { id: string }).id;
      return async () => { await supabase.from("fin_goals").delete().eq("id", gid); };
    }
    return null;
  }

  async function settle(next: Record<string, Status>) {
    setSt(next);
    if (rowIds.some((id) => (next[id]?.s ?? "pending") === "pending")) return;
    const done = rowIds.filter((id) => next[id]?.s === "done");
    const undos = done.map((id) => next[id].undo!).filter(Boolean);
    finish(done.length ? tn(done.length, "“{x}” separado: {n} item criado.", "“{x}” separado: {n} itens criados.", { x: p.title }) : tr("Mensagem tirada da caixa."), async () => { for (const u of undos) await u(); });
  }
  async function confirm(ids: string[]) {
    if (busy) return; setBusy(true);
    const next = { ...st };
    try {
      for (const id of ids) { const u = await run(id); if (u) next[id] = { s: "done", undo: u }; }
    } finally { setBusy(false); }
    await settle(next);
  }
  async function undoOne(id: string) {
    const u = st[id]?.undo; if (u) await u();
    setSt((s) => ({ ...s, [id]: { s: "pending" } }));
  }

  const Row = ({ id, icon, title, sub }: { id: string; icon: string; title: string; sub: string }) => {
    const s = status(id);
    return (
      <li className={`pl-row ${s}`}>
        <Icon n={icon} />
        <div className="grow"><b>{title}</b><small>{sub}</small></div>
        {s === "pending" ? (
          <span className="pl-act">
            <button className="chip solid" disabled={busy} onClick={() => confirm([id])}>{tr("Confirmar")}</button>
            <button className="chip" disabled={busy} onClick={() => settle({ ...st, [id]: { s: "skipped" } })}>{tr("Pular")}</button>
          </span>
        ) : (
          <span className="pl-act"><small>{s === "done" ? tr("✓ Feito") : tr("Pulado")}</small><button className="lnk" onClick={() => undoOne(id)}>{tr("desfazer")}</button></span>
        )}
      </li>
    );
  };

  const f = p.fuel;
  return (
    <div className="plano">
      <div className="pl-top">
        <div className="grow"><b className="duo-in"><Duo e="✨" size={18} /> {tr("Mensagem completa. Separei em partes:")}</b><small>{tr("Confira e confirme tudo de uma vez ou um por um.")}</small></div>
      </div>
      <details className="pl-orig"><summary>{tr("ver mensagem original")}</summary><p>{item.content}</p></details>

      {p.events.length > 0 && <>
        <h4><Icon n="sun" /> {tr("Agenda e Calendário")}</h4>
        <ul>{p.events.map((e) => <Row key={e.id} id={e.id} icon={e.icon} title={e.title} sub={`${tr(e.label)} · ${whenLabel(e)}`} />)}</ul>
      </>}
      {p.tasks.length > 0 && <>
        <h4><Icon n="check" /> {tr("Tarefas")}</h4>
        <ul>{p.tasks.map((t) => <Row key={t.id} id={t.id} icon="check" title={t.title} sub={t.due ? tr("Prazo: {d} (véspera)", { d: t.due.toLocaleDateString(locale(), { day: "numeric", month: "short" }).replace(".", "") }) : tr("Sem prazo")} />)}</ul>
      </>}

      {(lines.length > 0 || f) && <>
        <h4><Icon n="wallet" /> {tr("Finanças: quanto vai gastar")}</h4>
        <ul className="pl-costs">
          {p.costs.map((c) => (
            <li key={c.id}><label><input type="checkbox" checked={!off[c.id]} onChange={() => setOff({ ...off, [c.id]: !off[c.id] })} /> {c.label}</label><b>{brl(c.amount)}</b></li>
          ))}
          {f && (
            <li className="pl-fuel">
              <label><input type="checkbox" checked={!off.fuel} onChange={() => setOff({ ...off, fuel: !off.fuel })} /> {f.etanol ? tr("Etanol") : tr("Gasolina")}{from && f.to ? ` (${from.name} → ${f.to.name})` : ""}</label>
              <b>{fc && fc.cost > 0 ? brl(fc.cost) : "—"}</b>
              <div className="pl-calc">
                <label>{tr("km da ida")}<input inputMode="decimal" value={km} onChange={(e) => { setKm(e.target.value); setKmSrc(""); }} placeholder={tr("ex.: 260")} /></label>
                <label>{tr("km por litro")}<input inputMode="decimal" value={kml} onChange={(e) => setKml(e.target.value)} /></label>
                <label>preço do litro (R$)<Dinheiro value={price} onChange={(e) => setPrice(e.target.value)} /></label>
                <label className="pl-round"><input type="checkbox" checked={round} onChange={() => setRound(!round)} /> {tr("ida e volta")}</label>
              </div>
              {fc && fc.cost > 0 ? (
                <small className="pl-conta">
                  {tr("Conta:")} {fmt(num(km), 0)} km{round ? tr(" × 2 (ida e volta)") : ""} = {fmt(fc.km, 0)} km ÷ {fmt(num(kml))} km/l = {fmt(fc.liters)} {tr("litros")} × R$ {fmt(num(price), 2)} = <b>{brl(fc.cost)}</b>
                </small>
              ) : <small className="pl-conta">{tr("Coloque os km da ida para eu calcular.")}</small>}
              <small className="pl-note">
                {kmSrc === "estrada" ? tr("Distância pela estrada (OpenStreetMap). ") : kmSrc === "aprox" ? tr("Distância aproximada (não consegui a rota exata): confira. ") : !from && f.to ? tr("Não sei de onde você sai: digite os km da ida. ") : ""}
                {f.car ? tr(f.etanol ? "Consumo médio de um {c} na estrada com etanol." : "Consumo médio de um {c} na estrada.", { c: f.car }) : tr("Carro não informado: usei 12 km/l, um consumo médio.")} {tr("O preço do litro fica guardado para a próxima vez.")}
              </small>
            </li>
          )}
          <li className="pl-total"><span>{tr("Total previsto")}</span><b>{brl(total)}</b></li>
        </ul>
        {lines.length > 0 && <ul><Row id="goal" icon="target" title={tr("Guardar como meta: {v}", { v: brl(total) })} sub={tr("Em Finanças > Planejamento > Metas, “{x}”", { x: goalName }) + (p.firstDay ? tr(" até {d}", { d: p.firstDay.toLocaleDateString(locale(), { day: "numeric", month: "short" }).replace(".", "") }) : "") + "."} /></ul>}
      </>}

      <div className="pal pl-foot">
        {pending.length > 0 && <button className="btn" disabled={busy} onClick={() => confirm(pending)}>{busy ? tr("Salvando…") : pending.length === rowIds.length ? tr("Confirmar tudo") : tr("Confirmar o resto ({n})", { n: pending.length })}</button>}
        {Object.keys(st).length === 0 && <button className="ghost" onClick={single}>{tr("Tratar como um item só")}</button>}
      </div>
    </div>
  );
}
