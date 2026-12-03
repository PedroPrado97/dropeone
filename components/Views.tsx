"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import type { Store } from "@/lib/useData";
import type { CalEvent, EventKind, Note, ProjectStatus } from "@/lib/types";
import { addDays, dayLabel, daysSince, nextOccurrence, timeLabel, ymd } from "@/lib/dates";
import { supabase } from "@/lib/supabase";
import Icon from "./Icon";
import type { ViewKey } from "./App";

type Notion = (kind: "task" | "note" | "inbox" | "event", title: string, extra?: Record<string, unknown>) => Promise<boolean>;
type P = { store: Store; say: (m: string) => void; go: (v: ViewKey) => void; q: string; sendToNotion: Notion; session: Session };

const STALE = 14;
const STATUS: Record<ProjectStatus, string> = { idea: "Ideia", active: "Em andamento", paused: "Pausado", done: "Concluído", archived: "Arquivado" };
const KIND: Record<EventKind, string> = { meeting: "Reunião", reminder: "Lembrete", birthday: "Aniversário" };
const KIND_IC: Record<EventKind, string> = { meeting: "meet", reminder: "sun", birthday: "cake" };
const LEVELS = ["", "Capturada", "Negrito", "Destaque", "Resumo"];
const REVIEW = [
  "Esvaziar a Caixa de entrada",
  "Olhar a agenda da semana passada e da próxima",
  `Decidir o que fazer com projetos parados há mais de ${STALE} dias`,
  "Mover projetos concluídos para o Arquivo",
  "Destilar ao menos 3 notas",
  "Marcar as tarefas de segunda como Hoje",
  "Escolher as 3 prioridades da semana",
];
const match = (q: string, s: string) => !q || s.toLowerCase().includes(q.toLowerCase());
const activeProjects = (s: Store) => s.data.projects.filter((p) => p.status !== "archived" && p.status !== "done");
const staleProjects = (s: Store) => activeProjects(s).filter((p) => p.status !== "idea" && daysSince(p.updated_at) >= STALE);
const upcoming = (events: CalEvent[], days: number) => {
  const now = new Date(); const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()); const end = addDays(start, days);
  return events.map((e) => ({ e, at: nextOccurrence(e.starts_at, e.yearly, now) }))
    .filter(({ at }) => at >= start && at < end).sort((a, b) => +a.at - +b.at);
};

/* ---------------- Hoje ---------------- */
export function Hoje({ store, go, say }: P) {
  const { data } = store;
  const now = new Date();
  const h = now.getHours();
  const name = data.profile?.display_name || "você";
  const today = data.tasks.filter((t) => t.today && !t.done);
  const meetsToday = upcoming(data.events, 1).filter((x) => x.e.kind === "meeting");
  const stale = staleProjects(store);
  const oldest = stale.reduce((m, p) => Math.max(m, daysSince(p.updated_at)), 0);
  const cards: [string, string, string, string | number, ViewKey, boolean?][] = [
    ["sun", "Hoje", today.length === 1 ? "1 tarefa" : `${today.length} tarefas`, today.length, "tarefas"],
    ["inbox", "Caixa de entrada", "sem classificar", data.inbox.length, "caixa"],
    ["proj", "Projetos", "ativos", activeProjects(store).length, "projetos"],
    ["pause", "Parados", `há mais de ${STALE} dias`, stale.length, "projetos", stale.length > 0],
    ["meet", "Reuniões", "próximos 7 dias", upcoming(data.events, 7).filter((x) => x.e.kind === "meeting").length, "agenda"],
    ["bulb", "Ideias", "para destilar", data.notes.filter((n) => n.level < 2).length, "notas"],
    ["cake", "Aniversários", "próximos 30 dias", upcoming(data.events, 30).filter((x) => x.e.kind === "birthday").length, "agenda"],
    ["focus", "Foco", "esta semana", `${data.profile?.focus_hours ?? 0} h`, "ajustes"],
  ];
  return (
    <section className="hoje">
      <div>
        <p className="date">{cap(now.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }))}</p>
        <h1>{h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"}, {name}<i>.</i></h1>
        <p className="lede">
          Você tem {today.length} {today.length === 1 ? "tarefa" : "tarefas"} hoje
          {meetsToday.length > 0 && (meetsToday.length === 1 ? ` e uma reunião às ${timeLabel(meetsToday[0].at)}` : ` e ${meetsToday.length} reuniões`)}.{" "}
          <span>{stale.length ? `${stale.length === 1 ? "Um projeto está parado" : `${stale.length} projetos estão parados`} há mais de ${STALE} dias.` : "Nenhum projeto parado."}</span>
        </p>
        <Capture store={store} say={say} />
        <button className="alert" onClick={() => go(stale.length ? "projetos" : "revisao")}>
          {stale.length
            ? <><strong>Parados</strong><span>{stale.length} {stale.length === 1 ? "projeto" : "projetos"}. O mais antigo está há {oldest} dias sem movimento.</span></>
            : <><strong>Tudo andando</strong><span>Nenhum projeto parado. Que tal a revisão semanal?</span></>}
        </button>
      </div>
      <div className="fig"><Synapse store={store} /></div>
      <div>
        <div className="cards">
          {cards.map(([ic, t, s, n, v, hot]) => (
            <button key={t} className={`card ${hot ? "hot" : ""}`} onClick={() => go(v)}>
              <span className="ic"><Icon n={ic} /></span>
              <span className="tx">{t}<small>{s}</small></span>
              <span className="n">{n}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

type SpeechRec = { lang: string; interimResults: boolean; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onend: () => void; onerror: () => void; start: () => void; stop: () => void };
function Capture({ store, say }: { store: Store; say: (m: string) => void }) {
  const [v, setV] = useState("");
  const [listening, setListening] = useState(false);
  const rec = useRef<SpeechRec | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); const t = v.trim(); if (!t) return;
    setV(""); if (await store.create("inbox", { content: t })) say("Guardado na Caixa de entrada");
  }
  function voice() {
    const W = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const C = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!C) { say("Seu navegador não tem ditado por voz. Use o Chrome ou o Safari."); return; }
    if (listening) { rec.current?.stop(); return; }
    const r = new C(); r.lang = "pt-BR"; r.interimResults = false;
    r.onresult = (e) => setV((p) => (p ? p + " " : "") + e.results[0][0].transcript);
    r.onend = () => setListening(false); r.onerror = () => { setListening(false); say("Não consegui ouvir. Tente de novo."); };
    rec.current = r; r.start(); setListening(true);
  }
  return (
    <>
      <form className="cap" onSubmit={submit}>
        <input value={v} onChange={(e) => setV(e.target.value)} placeholder={listening ? "Ouvindo…" : "O que está na sua cabeça agora?"} aria-label="Captura rápida" />
        <button type="button" className="mic" onClick={voice} aria-label="Capturar por voz" aria-pressed={listening} style={listening ? { background: "var(--warn)" } : undefined}>
          <Icon n="mic" color="var(--onDark)" />
        </button>
      </form>
      <p className="hint">Enter guarda na Caixa de entrada. Você classifica depois, na revisão.</p>
    </>
  );
}

function Synapse({ store }: { store: Store }) {
  const d = store.data;
  const rings: [number, string, number, number][] = [
    [70, "Projetos", activeProjects(store).length, -60],
    [110, "Áreas", d.areas.filter((a) => a.kind === "area" && !a.archived).length, 200],
    [150, "Recursos", d.areas.filter((a) => a.kind === "resource" && !a.archived).length, 25],
    [188, "Arquivo", d.projects.filter((p) => p.status === "archived").length + d.areas.filter((a) => a.archived).length, 135],
  ];
  const n = Math.min(d.inbox.length, 8);
  return (
    <svg viewBox="0 0 400 400" role="img" aria-label="Caixa de entrada alimentando Projetos, Áreas, Recursos e Arquivo">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#12312c" /><stop offset=".45" stopColor="#215733" /><stop offset=".75" stopColor="#3b903e" /><stop offset="1" stopColor="#6dc249" /></linearGradient>
        <radialGradient id="glow"><stop offset="0" stopColor="#6dc249" stopOpacity=".35" /><stop offset="1" stopColor="#6dc249" stopOpacity="0" /></radialGradient>
      </defs>
      <circle cx="200" cy="200" r="120" fill="url(#glow)" />
      {rings.map(([r], i) => (
        <g key={r}>
          <circle className="orb" cx="200" cy="200" r={r} />
          <circle className="orb flow" cx="200" cy="200" r={r} style={{ animationDuration: `${8 + i * 4}s` }} />
        </g>
      ))}
      {Array.from({ length: n }, (_, k) => {
        const a = k * 0.8 + 0.3;
        return <circle key={k} className="pt" cx="200" cy="200" r="3"
          style={{ ["--x" as string]: `${(Math.cos(a) * 190).toFixed(0)}px`, ["--y" as string]: `${(Math.sin(a) * 190).toFixed(0)}px`, animationDelay: `${k * 0.5}s` }} />;
      })}
      <circle cx="200" cy="200" r="44" fill="url(#g)" />
      <circle cx="200" cy="200" r="44" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="2" strokeDasharray="40 240" transform="rotate(-140 200 200)" />
      <text x="200" y="208" textAnchor="middle" fill="#fff" fontWeight="600" fontSize="30">{d.inbox.length}</text>
      <text x="200" y="226" textAnchor="middle" fill="#fff" opacity=".8" fontSize="10">na caixa</text>
      {rings.map(([r, name, c, deg]) => {
        const a = (deg * Math.PI) / 180, x = 200 + Math.cos(a) * r, y = 200 + Math.sin(a) * r, w = name.length * 7 + 36;
        return (
          <g key={name}>
            <circle cx={x} cy={y} r="6" fill="var(--sf)" stroke="#6dc249" strokeWidth="2" />
            <rect x={x + 10} y={y - 12} width={w} height="24" rx="12" fill="var(--sf)" stroke="var(--line)" />
            <text x={x + 22} y={y + 4.5} fontSize="12" fill="var(--ink)">{name} <tspan fill="var(--acc)" fontWeight="600">{c}</tspan></text>
          </g>
        );
      })}
    </svg>
  );
}

/* ---------------- Tarefas ---------------- */
export function Tarefas({ store, q, sendToNotion }: P) {
  const { data } = store;
  const [t, setT] = useState(""); const [p, setP] = useState("");
  const [filter, setFilter] = useState<"hoje" | "todas" | "feitas">("todas");
  const pname = (id: string | null) => data.projects.find((x) => x.id === id)?.name || "Avulsa";
  const list = data.tasks
    .filter((x) => match(q, x.title))
    .filter((x) => (filter === "hoje" ? x.today && !x.done : filter === "feitas" ? x.done : !x.done))
    .sort((a, b) => Number(b.today) - Number(a.today));
  return (
    <section>
      <Top title="Tarefas" sub="Próximas ações, ligadas aos seus projetos." />
      <form className="add" onSubmit={async (e) => { e.preventDefault(); if (!t.trim()) return; await store.create("tasks", { title: t.trim(), project_id: p || null, today: true }); setT(""); }}>
        <input value={t} onChange={(e) => setT(e.target.value)} placeholder="Nova tarefa para hoje" aria-label="Nova tarefa" name="t" />
        <select value={p} onChange={(e) => setP(e.target.value)} aria-label="Projeto">
          <option value="">Sem projeto</option>
          {activeProjects(store).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
        <button className="btn">Adicionar</button>
      </form>
      <div className="pal" style={{ marginBottom: 12 }}>
        {(["todas", "hoje", "feitas"] as const).map((f) => <button key={f} className={`chip ${filter === f ? "on" : ""}`} onClick={() => setFilter(f)}>{cap(f === "todas" ? "a fazer" : f)}</button>)}
      </div>
      <div className="list">
        {list.length === 0 && <p className="empty">Nada por aqui.</p>}
        {list.map((x) => (
          <div key={x.id} className={`row ${x.done ? "done" : ""}`}>
            <button className={`chk ${x.done ? "on" : ""}`} onClick={() => store.update("tasks", x.id, { done: !x.done })} aria-label={x.done ? "Desmarcar" : "Concluir"}>{x.done && <Icon n="check" />}</button>
            <div className="grow">{x.title}<small>{pname(x.project_id)}</small></div>
            <button className={`chip ${x.today ? "on" : ""}`} onClick={() => store.update("tasks", x.id, { today: !x.today })}>{x.today ? "Hoje" : "Mover para hoje"}</button>
            <button className="chip" onClick={() => sendToNotion("task", x.title, { done: x.done, today: x.today })}><Icon n="notion" /> Notion</button>
            <button className="x" onClick={() => store.remove("tasks", x.id)} aria-label="Apagar"><Icon n="x" /></button>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------------- Caixa de entrada ---------------- */
export function Caixa({ store, say, q, sendToNotion }: P) {
  const { data } = store;
  async function classify(id: string, content: string, to: string) {
    let ok: unknown = true;
    if (to === "Tarefa") ok = await store.create("tasks", { title: content });
    if (to === "Projeto") ok = await store.create("projects", { name: content, status: "active" });
    if (to === "Área") ok = await store.create("areas", { name: content, kind: "area" });
    if (to === "Recurso") ok = await store.create("areas", { name: content, kind: "resource" });
    if (to === "Nota") ok = await store.create("notes", { title: content, source: "Ideia" });
    if (to === "Notion") ok = await sendToNotion("inbox", content);
    if (!ok) return;
    await store.remove("inbox", id);
    say(to === "Lixo" ? "Descartado" : to === "Notion" ? "Enviado para o Notion" : `Movido para ${to}`);
  }
  const items = data.inbox.filter((i) => match(q, i.content));
  return (
    <section>
      <Top title="Caixa de entrada" sub="Tudo o que você capturou e ainda não tem lugar. Decida o destino de cada item." />
      <div className="list">
        {items.length === 0 && <div className="box"><h3>Caixa vazia.</h3><p>Tudo classificado. Capture algo novo na aba Hoje.</p></div>}
        {items.map((i) => (
          <div key={i.id} className="row">
            <div className="grow">{i.content}<small>{new Date(i.created_at).toLocaleString("pt-BR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</small></div>
            {["Tarefa", "Projeto", "Área", "Recurso", "Nota"].map((k) => <button key={k} className="chip" onClick={() => classify(i.id, i.content, k)}>{k}</button>)}
            <button className="chip solid" onClick={() => classify(i.id, i.content, "Notion")}><Icon n="notion" /> Notion</button>
            <button className="x" onClick={() => classify(i.id, i.content, "Lixo")} aria-label="Descartar"><Icon n="x" /></button>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------------- PARA ---------------- */
export function Para({ store }: P) {
  const { data } = store;
  const [np, setNp] = useState(""); const [na, setNa] = useState(""); const [nr, setNr] = useState("");
  const areaName = (id: string | null) => data.areas.find((a) => a.id === id)?.name;
  const areas = data.areas.filter((a) => a.kind === "area" && !a.archived);
  const res = data.areas.filter((a) => a.kind === "resource" && !a.archived);
  const archived = [...data.projects.filter((p) => p.status === "archived"), ...data.areas.filter((a) => a.archived)];
  return (
    <section>
      <Top title="PARA" sub="Projetos têm fim. Áreas são responsabilidades contínuas. Recursos são interesses. Arquivo guarda o que saiu de cena." />
      <div className="cols">
        <div>
          <h3>Projetos<span className="tag">{activeProjects(store).length}</span></h3>
          <Adder value={np} set={setNp} ph="Novo projeto" onAdd={() => store.create("projects", { name: np, status: "active" })} />
          {data.projects.filter((p) => p.status !== "archived").map((p) => {
            const idle = daysSince(p.updated_at);
            return (
              <div key={p.id} className="mini">
                <span>{p.name}</span>
                <div className="bar"><i style={{ width: `${p.progress}%` }} /></div>
                <small>{idle >= STALE && p.status === "active" ? <span className="stale">Parado há {idle} dias</span> : `Mexido ${idle === 0 ? "hoje" : `há ${idle} ${idle === 1 ? "dia" : "dias"}`}`} · {p.progress}%{areaName(p.area_id) ? ` · ${areaName(p.area_id)}` : ""}</small>
                <div className="acts">
                  <select value={p.status} onChange={(e) => store.update("projects", p.id, { status: e.target.value as ProjectStatus })} aria-label="Status">
                    {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                  <select value={p.area_id ?? ""} onChange={(e) => store.update("projects", p.id, { area_id: e.target.value || null })} aria-label="Área">
                    <option value="">Sem área</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                  <select value={p.progress} onChange={(e) => store.update("projects", p.id, { progress: Number(e.target.value) })} aria-label="Progresso">
                    {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((n) => <option key={n} value={n}>{n}%</option>)}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
        <div>
          <h3>Áreas<span className="tag">{areas.length}</span></h3>
          <Adder value={na} set={setNa} ph="Nova área" onAdd={() => store.create("areas", { name: na, kind: "area" })} />
          {areas.map((a) => <AreaItem key={a.id} store={store} id={a.id} name={a.name} />)}
        </div>
        <div>
          <h3>Recursos<span className="tag">{res.length}</span></h3>
          <Adder value={nr} set={setNr} ph="Novo recurso" onAdd={() => store.create("areas", { name: nr, kind: "resource" })} />
          {res.map((a) => <AreaItem key={a.id} store={store} id={a.id} name={a.name} />)}
        </div>
        <div>
          <h3>Arquivo<span className="tag">{archived.length}</span></h3>
          {archived.length === 0 && <p className="empty">Nada arquivado ainda.</p>}
          {archived.map((x) => (
            <div key={x.id} className="mini"><small>{x.name}</small>
              <div className="acts"><button className="link" onClick={() => ("status" in x ? store.update("projects", x.id, { status: "active" }) : store.update("areas", x.id, { archived: false }))}>Restaurar</button></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
function AreaItem({ store, id, name }: { store: Store; id: string; name: string }) {
  const notes = store.data.notes.filter((n) => n.area_id === id).length;
  return (
    <div className="mini"><span>{name}</span>
      <small>{notes} {notes === 1 ? "nota" : "notas"}</small>
      <div className="acts"><button className="link" onClick={() => store.update("areas", id, { archived: true })}>Arquivar</button></div>
    </div>
  );
}
function Adder({ value, set, ph, onAdd }: { value: string; set: (v: string) => void; ph: string; onAdd: () => unknown }) {
  return (
    <form className="add" style={{ margin: "0 0 8px" }} onSubmit={(e) => { e.preventDefault(); if (!value.trim()) return; onAdd(); set(""); }}>
      <input className="field" style={{ flex: 1 }} value={value} onChange={(e) => set(e.target.value)} placeholder={ph} aria-label={ph} />
    </form>
  );
}

/* ---------------- Notas ---------------- */
export function Notas({ store, q, sendToNotion }: P) {
  const { data } = store;
  const [open, setOpen] = useState<Note | null>(null);
  const [lvl, setLvl] = useState(0);
  const list = data.notes.filter((n) => match(q, n.title + " " + n.body)).filter((n) => !lvl || n.level === lvl);
  async function novo() { const n = await store.create("notes", { title: "Nova nota", source: "Ideia" }); if (n) setOpen(n as Note); }
  return (
    <section>
      <Top title="Notas" sub="Resumo progressivo: cada vez que volta a uma nota, destile mais uma camada." action={<button className="btn" onClick={novo}>Nova nota</button>} />
      <div className="pal" style={{ marginBottom: 14 }}>
        {[0, 1, 2, 3, 4].map((l) => <button key={l} className={`chip ${lvl === l ? "on" : ""}`} onClick={() => setLvl(l)}>{l ? `${l} · ${LEVELS[l]}` : "Todas"}</button>)}
      </div>
      <div className="grid">
        {list.length === 0 && <p className="empty">Nenhuma nota{lvl ? " nesta camada" : ""}.</p>}
        {list.map((n) => (
          <div key={n.id} className="box">
            {n.source && <span className="tag">{n.source}</span>}
            <h3 style={{ marginTop: 8 }}>{n.title}</h3>
            <div className="lv">{[1, 2, 3, 4].map((k) => <i key={k} className={n.level >= k ? "on" : ""} />)}</div>
            <p>Camada {n.level}: {LEVELS[n.level]}</p>
            <div className="pal">
              <button className="chip" onClick={() => setOpen(n)}>Abrir</button>
              {n.level < 4 && <button className="chip" onClick={() => store.update("notes", n.id, { level: n.level + 1 })}>Destilar +1</button>}
              <button className="chip" onClick={() => sendToNotion("note", n.title, { body: n.body, level: n.level, source: n.source })}><Icon n="notion" /> Notion</button>
            </div>
          </div>
        ))}
      </div>
      {open && <NoteEditor key={open.id} note={data.notes.find((x) => x.id === open.id) ?? open} store={store} close={() => setOpen(null)} />}
    </section>
  );
}
function NoteEditor({ note, store, close }: { note: Note; store: Store; close: () => void }) {
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  const [source, setSource] = useState(note.source ?? "");
  const { data } = store;
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && save(); document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); });
  function save() { store.update("notes", note.id, { title: title.trim() || "Sem título", body, source: source || null }); close(); }
  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && save()}>
      <div role="dialog" aria-label="Editar nota">
        <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Título" style={{ fontSize: 20, fontWeight: 600 }} />
        <div className="pal">
          <select className="field" style={{ width: "auto" }} value={source} onChange={(e) => setSource(e.target.value)} aria-label="Fonte">
            <option value="">Fonte</option>{["Livro", "Artigo", "Reunião", "Curso", "Podcast", "Ideia"].map((s) => <option key={s}>{s}</option>)}
          </select>
          <select className="field" style={{ width: "auto" }} value={note.project_id ?? ""} onChange={(e) => store.update("notes", note.id, { project_id: e.target.value || null })} aria-label="Projeto">
            <option value="">Sem projeto</option>{activeProjects(store).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select className="field" style={{ width: "auto" }} value={note.area_id ?? ""} onChange={(e) => store.update("notes", note.id, { area_id: e.target.value || null })} aria-label="Área ou recurso">
            <option value="">Sem área</option>{data.areas.filter((a) => !a.archived).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Cole trechos, escreva, destaque o que importa…" aria-label="Conteúdo" />
        <div className="pal" style={{ justifyContent: "space-between" }}>
          <button className="ghost" onClick={() => { if (confirmDelete()) { store.remove("notes", note.id); close(); } }}>Apagar</button>
          <button className="btn" onClick={save}>Salvar</button>
        </div>
      </div>
    </div>
  );
}
const confirmDelete = () => window.confirm("Apagar esta nota?");

/* ---------------- Agenda ---------------- */
export function Agenda({ store, sendToNotion }: P) {
  const { data } = store;
  const [f, setF] = useState({ t: "", d: ymd(new Date()), h: "09:00", k: "meeting" as EventKind });
  const list = useMemo(() => upcoming(data.events, 400), [data.events]);
  async function add(e: React.FormEvent) {
    e.preventDefault(); if (!f.t.trim()) return;
    const [y, m, d] = f.d.split("-").map(Number); const [hh, mm] = f.h.split(":").map(Number);
    await store.create("events", { title: f.t.trim(), starts_at: new Date(y, m - 1, d, hh, mm).toISOString(), kind: f.k, yearly: f.k === "birthday" });
    setF({ ...f, t: "" });
  }
  return (
    <section>
      <Top title="Agenda" sub="Reuniões, lembretes e aniversários. Aniversários se repetem todo ano sozinhos." />
      <form className="add" onSubmit={add}>
        <input name="t" value={f.t} onChange={(e) => setF({ ...f, t: e.target.value })} placeholder="Ex.: Aniversário da Ana" aria-label="Título" />
        <input type="date" value={f.d} onChange={(e) => setF({ ...f, d: e.target.value })} aria-label="Data" required />
        <input type="time" value={f.h} onChange={(e) => setF({ ...f, h: e.target.value })} aria-label="Hora" />
        <select value={f.k} onChange={(e) => setF({ ...f, k: e.target.value as EventKind })} aria-label="Tipo">
          {Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn">Agendar</button>
      </form>
      {list.length === 0 && <p className="empty">Nada agendado.</p>}
      {list.map(({ e, at }) => (
        <div key={e.id} className="ev">
          <div className="h">{timeLabel(at)}<small>{dayLabel(at)}</small></div>
          <div>
            <strong>{e.title}</strong> <span className="tag"><Icon n={KIND_IC[e.kind]} /> {KIND[e.kind]}</span>
            <div className="chips">
              <button className="chip" onClick={() => sendToNotion("event", e.title, { starts_at: at.toISOString(), kindLabel: KIND[e.kind], yearly: e.yearly })}><Icon n="notion" /> Notion</button>
              <button className="chip" onClick={() => store.remove("events", e.id)}>Apagar</button>
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}

/* ---------------- Revisão semanal ---------------- */
export function Revisao({ store, go }: P) {
  const done = store.data.review?.done ?? [];
  const stale = staleProjects(store);
  return (
    <section>
      <Top title="Revisão semanal" sub="Uns 30 minutos, toda sexta. A lista zera sozinha na segunda." action={<strong>{done.length} de {REVIEW.length}</strong>} />
      <div className="bar"><i style={{ width: `${(done.length / REVIEW.length) * 100}%` }} /></div>
      <div className="list" style={{ marginTop: 16 }}>
        {REVIEW.map((t, i) => (
          <div key={i} className={`row ${done.includes(i) ? "done" : ""}`}>
            <button className={`chk ${done.includes(i) ? "on" : ""}`} onClick={() => store.toggleReview(i)} aria-label="Marcar">{done.includes(i) && <Icon n="check" />}</button>
            <div className="grow">{t}
              {i === 0 && <small>{store.data.inbox.length} {store.data.inbox.length === 1 ? "item" : "itens"} na caixa</small>}
              {i === 2 && <small>{stale.length ? stale.map((p) => p.name).join(", ") : "Nenhum parado"}</small>}
            </div>
            {i === 0 && <button className="chip" onClick={() => go("caixa")}>Abrir caixa</button>}
            {(i === 2 || i === 3) && <button className="chip" onClick={() => go("projetos")}>Ver projetos</button>}
            {i === 4 && <button className="chip" onClick={() => go("notas")}>Ver notas</button>}
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------------- Ajustes ---------------- */
export function Ajustes({ store, session, say }: P) {
  const p = store.data.profile;
  const [brand, setBrand] = useState(p?.brand ?? "Sinapse");
  const [name, setName] = useState(p?.display_name ?? "");
  const [focus, setFocus] = useState(p?.focus_hours ?? 0);
  const [notion, setNotion] = useState<"?" | "ok" | "off">("?");
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) =>
      fetch("/api/notion", { headers: { authorization: `Bearer ${data.session?.access_token}` } })
        .then((r) => r.json()).then((j) => setNotion(j.configured ? "ok" : "off")).catch(() => setNotion("off")));
  }, []);
  return (
    <section>
      <Top title="Ajustes" sub="Seu nome, o nome do sistema, tema e conexões." />
      <div className="grid">
        <form className="box" onSubmit={(e) => { e.preventDefault(); store.saveProfile({ brand: brand.trim() || "Sinapse", display_name: name.trim() || null, focus_hours: focus }); say("Salvo"); }}>
          <h3>Identidade</h3><p>Como o sistema chama você e a si mesmo.</p>
          <div style={{ display: "grid", gap: 8 }}>
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Seu nome" aria-label="Seu nome" />
            <input className="field" value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Nome do sistema" aria-label="Nome do sistema" />
            <label style={{ fontSize: 14, color: "var(--mute)" }}>Horas de foco nesta semana
              <input className="field" type="number" min={0} max={168} value={focus} onChange={(e) => setFocus(Number(e.target.value))} />
            </label>
            <button className="btn">Salvar</button>
          </div>
        </form>
        <div className="box">
          <h3>Tema</h3><p>Escuro segue a identidade Drope Studio. Claro é para o dia.</p>
          <div className="pal">
            {[["dark", "Escuro"], ["light", "Claro"]].map(([k, v]) => (
              <button key={k} className={`sw ${(p?.palette === "light" ? "light" : "dark") === k ? "on" : ""}`} onClick={() => store.saveProfile({ palette: k })}>
                <i style={{ background: k === "dark" ? "#12312c" : "#f4f6f3", border: "1px solid var(--line)" }} />{v}
              </button>
            ))}
          </div>
        </div>
        <div className="box">
          <h3 style={{ display: "flex", gap: 8, alignItems: "center" }}><Icon n="notion" /> Notion</h3>
          <span className={`tag ${notion === "ok" ? "ok" : ""}`}>{notion === "?" ? "Verificando…" : notion === "ok" ? "Conectado" : "Falta a chave da integração"}</span>
          <p style={{ marginTop: 10 }}>Os botões “Notion” mandam tarefas, notas, capturas e eventos para as bases do seu espaço “Sinapse · Segundo cérebro”.</p>
        </div>
        <div className="box">
          <h3>Conta</h3><p>{session.user.email}</p>
          <button className="ghost" onClick={() => supabase.auth.signOut()}><span className="user"><Icon n="out" /> Sair</span></button>
        </div>
      </div>
    </section>
  );
}

function Top({ title, sub, action }: { title: string; sub: string; action?: React.ReactNode }) {
  return <div className="top"><div><h2>{title}</h2><p>{sub}</p></div>{action}</div>;
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
