"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { locale, t as tr, tn } from "@/lib/i18n";
import type { Store } from "@/lib/useData";
import { supabase } from "@/lib/supabase";
import { brl, norm } from "@/lib/finance";
import { MONTHS, type CalData } from "@/lib/calendar";
import Icon from "./Icon";
import type { ViewKey } from "./App";

type Hit = { id: string; title: string; sub?: string; go: ViewKey; note?: string };
type Group = { key: string; label: string; icon: string; hits: Hit[] };
type P = { store: Store; go: (v: ViewKey) => void; q: string; setQ: (q: string) => void };

const has = (q: string, ...parts: (string | null | undefined)[]) => norm(parts.filter(Boolean).join(" ")).includes(q);
const br = (d: string) => d.split("-").reverse().join("/");

/** Busca em tudo: tarefas, projetos, áreas, notas, caixa, agenda, calendário e finanças, numa tela só. */
export default function Busca({ store, go, q, setQ }: P) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);
  const nq = norm(q.trim());
  const { data } = store;

  // Finanças e Calendário não ficam carregados o tempo todo: busca no banco, com uma pausinha enquanto digita.
  const [remote, setRemote] = useState<{ q: string; fin: Hit[]; cal: Hit[] }>({ q: "", fin: [], cal: [] });
  useEffect(() => {
    if (nq.length < 2) return;
    const t = setTimeout(async () => {
      const like = `%${q.trim().replace(/[%_,()]/g, " ")}%`;
      const [fin, cal] = await Promise.all([
        supabase.from("fin_transactions").select("id,description,category,amount,kind,date")
          .or(`description.ilike.${like},category.ilike.${like}`).order("date", { ascending: false }).limit(15),
        supabase.from("cal_years").select("year,data"),
      ]);
      const finHits: Hit[] = (fin.data ?? []).map((t) => ({
        id: t.id, title: t.description || t.category,
        sub: `${tr(t.kind === "income" ? "Entrada de {v}" : "Saída de {v}", { v: brl(Number(t.amount)) })} · ${tr(t.category)} · ${br(t.date)}`, go: "financas",
      }));
      const calHits: Hit[] = [];
      for (const row of cal.data ?? []) {
        const d = row.data as CalData | null; if (!d) continue;
        for (const m of d.marks ?? []) if (m.cat !== "feriado" && has(nq, m.label)) calHits.push({ id: m.id, title: m.label, sub: tr("Marcado no calendário em {d}", { d: br(m.date) }), go: "calendario" });
        for (const [day, v] of Object.entries(d.days ?? {})) if (v.note && has(nq, v.note)) calHits.push({ id: `${row.year}-${day}`, title: v.note, sub: tr("Anotação do dia {d}", { d: br(day) }), go: "calendario" });
        (d.months ?? []).forEach((m, i) => { if (has(nq, m.text, m.notes)) calHits.push({ id: `${row.year}-m${i}`, title: `${MONTHS[i]} de ${row.year}`, sub: (m.text || m.notes).slice(0, 90), go: "calendario" }); });
        if (has(nq, d.intention)) calHits.push({ id: `${row.year}-int`, title: d.intention, sub: tr("Palavra do ano {y}", { y: row.year }), go: "calendario" });
      }
      setRemote({ q: nq, fin: finHits, cal: calHits.slice(0, 15) });
    }, 300);
    return () => clearTimeout(t);
  }, [nq, q]);

  const groups = useMemo<Group[]>(() => {
    if (nq.length < 1) return [];
    const proj = (id: string | null) => data.projects.find((p) => p.id === id)?.name;
    const g: Group[] = [
      { key: "tarefas", label: "Tarefas", icon: "check", hits: data.tasks.filter((t) => has(nq, t.title)).map((t) => ({ id: t.id, title: t.title, sub: `${tr(t.done ? "Feita" : "A fazer")}${proj(t.project_id) ? ` · ${proj(t.project_id)}` : ""}`, go: "tarefas" })) },
      { key: "projetos", label: "Projetos", icon: "proj", hits: data.projects.filter((p) => has(nq, p.name)).map((p) => ({ id: p.id, title: p.name, sub: p.status === "archived" ? tr("No Arquivo") : tr("Projeto"), go: "projetos" })) },
      { key: "areas", label: "Áreas e Recursos", icon: "book", hits: data.areas.filter((a) => has(nq, a.name)).map((a) => ({ id: a.id, title: a.name, sub: a.kind === "area" ? tr("Área") : tr("Recurso"), go: "projetos" })) },
      { key: "notas", label: "Notas", icon: "bulb", hits: data.notes.filter((n) => has(nq, n.title, n.body, n.source)).map((n) => ({ id: n.id, title: n.title, sub: snippet(n.body, nq), go: "notas", note: n.id })) },
      { key: "caixa", label: "Caixa de entrada", icon: "inbox", hits: data.inbox.filter((i) => has(nq, i.content)).map((i) => ({ id: i.id, title: i.content, sub: tr("Esperando um lugar"), go: "caixa" })) },
      { key: "agenda", label: "Compromissos", icon: "meet", hits: data.events.filter((e) => has(nq, e.title)).map((e) => ({ id: e.id, title: e.title, sub: new Date(e.starts_at).toLocaleString(locale(), { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }), go: "agenda" })) },
    ];
    if (remote.q === nq) g.push(
      { key: "cal", label: "Calendário", icon: "sun", hits: remote.cal },
      { key: "fin", label: "Finanças", icon: "wallet", hits: remote.fin },
    );
    return g.filter((x) => x.hits.length);
  }, [nq, data, remote]);

  function open(h: Hit) {
    if (h.note) try { sessionStorage.setItem("droppex-open-note", h.note); } catch {}
    go(h.go);
  }
  const total = groups.reduce((s, g) => s + g.hits.length, 0);
  const waiting = nq.length >= 2 && remote.q !== nq;

  return (
    <section>
      <div className="top"><div><h2>{tr("Buscar em tudo")}</h2><p>{tr("Tarefas, projetos, notas, caixa, compromissos, calendário e finanças.")}</p></div></div>
      <label className="busca-in">
        <input ref={input} className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Digite uma palavra…")} aria-label={tr("Buscar em tudo")} />
        {q && <button className="ghost" onClick={() => { setQ(""); input.current?.focus(); }} aria-label={tr("Limpar busca")}><Icon n="x" /></button>}
      </label>
      {!nq && <p className="empty">{tr("Digite qualquer coisa: um nome, um valor, um lugar.")}</p>}
      {nq && !total && !waiting && <p className="empty">{tr("Nada encontrado para “{q}”.", { q: q.trim() })}</p>}
      <div className="hits">
        {groups.map((g) => (
          <div key={g.key}>
            <h3><Icon n={g.icon} /> {tr(g.label)} <span className="tag">{g.hits.length}</span></h3>
            {g.hits.slice(0, 20).map((h) => (
              <button key={h.id} className="hit" onClick={() => open(h)}>
                <span style={{ flex: 1, minWidth: 0 }}>{h.title}{h.sub && <small>{h.sub}</small>}</span>
                <Icon n="right" />
              </button>
            ))}
          </div>
        ))}
        {waiting && <p className="empty">{tr("Procurando no calendário e nas finanças…")}</p>}
      </div>
    </section>
  );
}

/** Pedacinho do texto em volta da palavra encontrada. */
function snippet(body: string, nq: string) {
  if (!body) return "";
  const i = norm(body).indexOf(nq);
  if (i < 0) return body.slice(0, 90);
  const a = Math.max(0, i - 40);
  return (a ? "…" : "") + body.slice(a, i + nq.length + 50).replace(/\s+/g, " ") + "…";
}
