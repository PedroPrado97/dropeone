"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import type { Store } from "@/lib/useData";
import type { CalEvent, EventKind, InboxItem, Note, Persona, ProjectStatus, Task } from "@/lib/types";
import { PERSONAS, personaLabel } from "@/lib/persona";
import CidadePicker from "./CidadePicker";
import { PRIORITY, PRIORITY_COLOR, REPEAT_LABEL, REPEAT_SHORT, dueLabel, isLate, isToday, nextDue, sortTasks, type Repeat } from "@/lib/tasks";
import { daysBetween, suggest, whenLabel, type CalCat, type Suggestion } from "@/lib/inbox";
import { addMarks, removeMarks } from "@/lib/calMarks";
import { addDays, dayLabel, daysSince, nextOccurrence, timeLabel, ymd } from "@/lib/dates";
import { supabase } from "@/lib/supabase";
import { loginLabel } from "@/lib/login";
import { exportAll } from "@/lib/backup";
import Icon from "./Icon";
import Lembretes from "./Lembretes";
import { PetsToday } from "./Pets";
import Dropinho, { type Mood } from "./Dropinho";
import { pick } from "@/lib/falas";
import { brl, looksLikeTx, parseTx, type Account } from "@/lib/finance";
import { useVoice } from "@/lib/useVoice";
import { CapText } from "./CapText";
import type { ViewKey } from "./App";
import Anexos, { Clip } from "./Anexos";
import Rich from "./Rich";
import { useAttachmentCounts } from "@/lib/attachments";
import { isRich } from "@/lib/plano";
import PlanoCard from "./Plano";
import { DateWheel, TimeWheel } from "./Roda";
import { DEFAULT_BOT, ageFrom, cleanBotName, guessGender, isGender, setBotName, useBot, type BotGender } from "@/lib/mascote";
import MascoteGenero from "./MascoteGenero";
import { SUPORTE_URL, SUPORTE_TEL } from "@/lib/suporte";
import { locale, t, tn, lang } from "@/lib/i18n";
import ApagarConta from "./ApagarConta";
import TrocarSenha from "./TrocarSenha";
import { companyLine } from "@/lib/owner";
const lq = () => (lang() === "pt" ? "" : `?lang=${lang()}`);
import LangPicker from "./LangPicker";
import Duo from "./Duo";

type P = { store: Store; say: (m: string) => void; go: (v: ViewKey) => void; q: string; setQ: (q: string) => void; session: Session; isAdmin: boolean };

const STALE = 14;
const STATUS: Record<ProjectStatus, string> = { idea: "Ideia", active: "Em andamento", paused: "Pausado", done: "Concluído", archived: "Arquivado" };
const KIND: Record<EventKind, string> = { meeting: "Reunião", reminder: "Lembrete", birthday: "Aniversário" };
const KIND_IC: Record<EventKind, string> = { meeting: "meet", reminder: "sun", birthday: "cake" };
const LEVELS = ["", "Capturada", "Negrito", "Destaque", "Resumo"];
const REVIEW = [
  "Esvaziar a Caixa de entrada",
  "Olhar a agenda da semana passada e da próxima",
  "Decidir o que fazer com projetos parados há mais de {n} dias",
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
  const { name: bot, fx } = useBot();
  const { data } = store;
  const now = new Date();
  const h = now.getHours();
  const name = data.profile?.display_name || "";
  const today = data.tasks.filter((t) => isToday(t));
  const meetsToday = upcoming(data.events, 1).filter((x) => x.e.kind === "meeting");
  const stale = staleProjects(store);
  const reviewDone = data.review?.done.length ?? 0;
  const reviewDue = now.getDay() >= 5 || now.getDay() === 0 ? reviewDone < REVIEW.length : false; // sexta a domingo
  const oldest = stale.reduce((m, p) => Math.max(m, daysSince(p.updated_at)), 0);
  const cards: [string, string, string, string | number, ViewKey, boolean?][] = [
    ["sun", t("Hoje"), tn(today.length, "{n} tarefa", "{n} tarefas"), today.length, "tarefas"],
    ["inbox", t("Caixa de entrada"), t("sem classificar"), data.inbox.length, "caixa"],
    ["proj", t("Projetos"), t("ativos"), activeProjects(store).length, "projetos"],
    ["pause", t("Parados"), t("há mais de {n} dias", { n: STALE }), stale.length, "projetos", stale.length > 0],
    ["meet", t("Reuniões"), t("próximos 7 dias"), upcoming(data.events, 7).filter((x) => x.e.kind === "meeting").length, "agenda"],
    ["bulb", t("Ideias"), t("para destilar"), data.notes.filter((n) => n.level < 2).length, "notas"],
    ["cake", t("Aniversários"), t("próximos 30 dias"), upcoming(data.events, 30).filter((x) => x.e.kind === "birthday").length, "agenda"],
    ["check", t("Revisão"), t("da semana"), `${reviewDone}/${REVIEW.length}`, "revisao", reviewDue],
  ];
  const mood: Mood = h >= 23 || h < 6 ? "sleepy" : stale.length ? "worried" : data.inbox.length === 0 && today.length === 0 ? "happy" : "ok";
  const ctx = [
    ...(stale.length ? [t("Ei, {p} está parado há {n} dias.", { p: stale[0].name, n: daysSince(stale[0].updated_at) })] : []),
    ...(data.inbox.length ? [tn(data.inbox.length, "Tem {n} coisa na caixa esperando um lugar.", "Tem {n} coisas na caixa esperando um lugar.")] : [t("Caixa de entrada zerada. Cabeça leve!")]),
    ...(today.length ? [tn(today.length, "Bora? {n} tarefa pra hoje.", "Bora? {n} tarefas pra hoje.")] : []),
    ...(meetsToday.length ? [t("Não esquece: reunião às {h}.", { h: timeLabel(meetsToday[0].at) })] : []),
  ];
  const first = data.profile?.display_name?.split(" ")[0] || "";
  const [line, setLine] = useState("");
  const say2 = () => setLine((l) => pick(new Date().getHours(), first, ctx, l).replace(/, !/, "!").replace(/,\s*\?/, "?"));
  useEffect(() => { const t0 = setTimeout(say2, 600); const t = setInterval(say2, 22000); return () => { clearTimeout(t0); clearInterval(t); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const poke = say2;
  return (
    <Stage mood={mood} onPoke={poke} line={line}>
    <section className="hoje">
      <div>
        <p className="date">{cap(now.toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" }))}</p>
        <h1>{h < 12 ? t("Bom dia") : h < 18 ? t("Boa tarde") : t("Boa noite")}{name ? `, ${name}` : ""}<i>.</i></h1>
        <p className="lede">
          {tn(today.length, "Você tem {n} tarefa hoje", "Você tem {n} tarefas hoje")}
          {meetsToday.length > 0 && (meetsToday.length === 1 ? t(" e uma reunião às {h}", { h: timeLabel(meetsToday[0].at) }) : t(" e {n} reuniões", { n: meetsToday.length }))}.{" "}
          <span>{stale.length ? tn(stale.length, "Um projeto está parado há mais de {d} dias.", "{n} projetos estão parados há mais de {d} dias.", { d: STALE }) : t("Nenhum projeto parado.")}</span>
        </p>
        <Capture store={store} say={say} />
        <a className="chat-cta" href="#conversar"><Duo e="💬" size={20} /> {fx(t("Conversar com o {b}", { b: bot }))} <small>{t("pergunte qualquer coisa, agora com IA")}</small></a>
        <button className="alert" onClick={() => go(stale.length ? "projetos" : "revisao")}>
          {stale.length
            ? <><strong>{t("Parados")}</strong><span>{tn(stale.length, "{n} projeto. O mais antigo está há {d} dias sem movimento.", "{n} projetos. O mais antigo está há {d} dias sem movimento.", { d: oldest })}</span></>
            : <><strong>{t("Tudo andando")}</strong><span>{t("Nenhum projeto parado. Que tal a revisão semanal?")}</span></>}
        </button>
      </div>
      <div className="fig" data-robot />
      <div>
        <div className="cards">
          {cards.map(([ic, t, s, n, v, hot]) => (
            <button key={t} data-node className={`card ${hot ? "hot" : ""}`} onClick={() => go(v)}>
              <span className="ic"><Icon n={ic} /></span>
              <span className="tx">{t}<small>{s}</small></span>
              <span className="n">{n}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
    </Stage>
  );
}

/** Places Dropinho in the [data-robot] slot and draws a line from him to every [data-node] card. */
function Stage({ mood, onPoke, line, children }: { mood: Mood; onPoke: () => void; line: string; children: React.ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState<{ robot: DOMRect | null; nodes: DOMRect[]; box: DOMRect | null }>({ robot: null, nodes: [], box: null });
  const [hover, setHover] = useState<number | null>(null);
  const [bubH, setBubH] = useState(0);
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const measure = () => {
      const slot = el.querySelector("[data-robot]");
      setGeo({ box: el.getBoundingClientRect(), robot: slot?.getBoundingClientRect() ?? null, nodes: [...el.querySelectorAll("[data-node]")].map((n) => n.getBoundingClientRect()) });
    };
    measure();
    const ro = new ResizeObserver(measure); ro.observe(el);
    window.addEventListener("scroll", measure, { passive: true });
    const over = (e: Event) => { const n = (e.target as HTMLElement).closest("[data-node]"); setHover(n ? [...el.querySelectorAll("[data-node]")].indexOf(n) : null); };
    el.addEventListener("pointerover", over); el.addEventListener("focusin", over);
    return () => { ro.disconnect(); window.removeEventListener("scroll", measure); el.removeEventListener("pointerover", over); el.removeEventListener("focusin", over); };
  }, []);
  const { box, robot, nodes } = geo;
  const target = hover != null && nodes[hover] ? { x: nodes[hover].left + nodes[hover].width / 2, y: nodes[hover].top + nodes[hover].height / 2 } : null;
  const wide = robot && nodes[0] && nodes[0].left > robot.right - 10;
  return (
    <div ref={wrap} style={{ position: "relative", ["--bub" as string]: `${robot ? Math.ceil(bubH + robot.height * 0.04 + 16) : 0}px` }} onPointerLeave={() => setHover(null)}>
      {box && robot && wide && (
        <svg className="wires" width={box.width} height={box.height} aria-hidden="true">
          {nodes.map((n, i) => {
            const x1 = robot.left - box.left + robot.width / 2 + robot.width * 0.36, y1 = robot.top - box.top + robot.height / 2 + (i - (nodes.length - 1) / 2) * (robot.height * 0.07);
            const x2 = n.left - box.left, y2 = n.top - box.top + n.height / 2, mx = (x1 + x2) / 2;
            return <g key={i} className={hover === i ? "on" : ""}><path d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`} /><circle cx={x2} cy={y2} r="3" /></g>;
          })}
        </svg>
      )}
      {children}
      {box && robot && (
        <div className="robot" style={{ left: robot.left - box.left, top: robot.top - box.top, width: robot.width, height: robot.height }}>
          <Bubble text={line} onSize={setBubH} />
          <Dropinho mood={mood} lookAt={target} onPoke={() => { onPoke(); }} />
        </div>
      )}
    </div>
  );
}

/** Speech bubble that types its text out like Dropinho is talking. */
export function Bubble({ text, onSize }: { text: string; onSize?: (h: number) => void }) {
  const [shown, setShown] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = boxRef.current;
    if (!onSize) return;
    if (!el) { onSize(0); return; }
    const ro = new ResizeObserver(() => onSize(el.offsetHeight)); ro.observe(el);
    return () => ro.disconnect();
  }, [text, onSize]);
  useEffect(() => {
    if (!text) return; let i = 0; setShown("");
    const t = setInterval(() => { i++; setShown(text.slice(0, i)); if (i >= text.length) clearInterval(t); }, 32);
    return () => clearInterval(t);
  }, [text]);
  if (!text) return null;
  // The invisible full text keeps the bubble at its final size while the letters appear,
  // so it never grows line by line and the space reserved for it stays right.
  return <div ref={boxRef} className="bubble" role="status" aria-live="polite" key={text}><span className="bub-full" aria-hidden="true">{text}</span><span className="bub-typed" aria-hidden="true">{shown}</span><span className="sr">{text}</span></div>;
}

function Capture({ store, say }: { store: Store; say: (m: string) => void }) {
  const [v, setV] = useState("");
  async function save(text: string) {
    const txt = text.trim(); if (!txt) return;
    setV("");
    // "gastei 8,97 no uber" goes straight to Finanças; everything else to the inbox.
    // Mensagem completa (datas + gastos + viagem...) vai para a Caixa, onde é separada em partes.
    if (isRich(txt)) {
      if (await store.create("inbox", { content: txt })) say(t("Mensagem completa! Separei em partes na Caixa de entrada, é só conferir."));
      return;
    }
    if (looksLikeTx(txt)) {
      const { data: accs } = await supabase.from("fin_accounts").select("id,name,kind,archived").eq("archived", false).order("created_at");
      const p = parseTx(txt, (accs ?? []) as Pick<Account, "id" | "name" | "kind">[]);
      if (p) {
        const acc = p.accountId ?? accs?.find((a) => a.kind === "corrente")?.id ?? accs?.[0]?.id ?? null;
        const { error } = await supabase.from("fin_transactions").insert({ kind: p.kind, amount: p.amount, description: p.description, category: p.category, date: p.date, account_id: acc });
        if (!error) { say(t("Anotado nas Finanças: {v} · {c} ({d})", { v: brl(p.amount), c: t(p.category), d: p.description })); return; }
      }
    }
    if (await store.create("inbox", { content: txt })) say(t("Guardado na Caixa de entrada"));
  }
  const voice = useVoice((heard) => { if (looksLikeTx(heard) && !isRich(heard)) save(heard); else setV((p) => (p ? p + " " : "") + heard); }, say);
  const listening = voice.listening;
  return (
    <>
      <form className="cap" onSubmit={(e) => { e.preventDefault(); save(v); }}>
        <CapText value={listening ? voice.partial : v} onChange={setV} readOnly={listening} placeholder={listening ? t("Ouvindo… pode falar") : t("O que está na sua cabeça agora?")} aria-label={t("Captura rápida")} />
        <button type="button" className="mic" onClick={voice.toggle} aria-label={t("Capturar por voz")} aria-pressed={listening} style={listening ? { background: "var(--warn)" } : undefined}>
          <Icon n="mic" color="var(--onDark)" />
        </button>
      </form>
      <p className="hint">{t("Enter guarda na Caixa de entrada. Gastos como \"gastei 30 no almoço\" vão direto para Finanças.")}</p>
    </>
  );
}

/* ---------------- Tarefas ---------------- */
export function Tarefas({ store, q, say }: P) {
  const { data } = store;
  const [nt, setNt] = useState(""); const [p, setP] = useState("");
  const [when, setWhen] = useState<"hoje" | "amanha" | "data" | "sem">("hoje");
  const [date, setDate] = useState(ymd(addDays(new Date(), 2)));
  const [rep, setRep] = useState<Repeat | "">("");
  const [pri, setPri] = useState(0);
  const [more, setMore] = useState(false);
  const [edit, setEdit] = useState<string | null>(null);
  const [filter, setFilter] = useState<"hoje" | "todas" | "proximas" | "feitas">("todas");
  const pname = (id: string | null) => data.projects.find((x) => x.id === id)?.name || "";
  const list = sortTasks(data.tasks
    .filter((x) => match(q, x.title))
    .filter((x) => (filter === "hoje" ? isToday(x) : filter === "feitas" ? x.done : filter === "proximas" ? !x.done && !!x.due && !isToday(x) : !x.done)));
  async function add(e: React.FormEvent) {
    e.preventDefault(); if (!nt.trim()) return;
    const due = when === "amanha" ? ymd(addDays(new Date(), 1)) : when === "data" ? date : when === "hoje" && rep ? ymd(new Date()) : null;
    await store.create("tasks", { title: nt.trim(), project_id: p || null, today: when === "hoje", due, repeat: rep || null, priority: pri });
    setNt(""); setRep(""); setPri(0);
  }
  async function check(x: Task) {
    if (!x.done && x.repeat) { // repete: em vez de sumir, pula para a próxima data
      const due = nextDue(x.due, x.repeat);
      await store.update("tasks", x.id, { due, today: false });
      say(t("Feito! Próxima vez: {d}.", { d: dueLabel(due).toLowerCase() }));
    } else store.update("tasks", x.id, { done: !x.done });
  }
  const counts = { todas: data.tasks.filter((x) => !x.done).length, hoje: data.tasks.filter((x) => isToday(x)).length };
  return (
    <section>
      <Top title={t("Tarefas")} sub={t("Próximas ações, com prazo, repetição e prioridade.")} />
      <form className="add" onSubmit={add}>
        <input value={nt} onChange={(e) => setNt(e.target.value)} placeholder={t("Nova tarefa (ex.: pagar aluguel)")} aria-label={t("Nova tarefa")} name="t" />
        <select value={when} onChange={(e) => setWhen(e.target.value as typeof when)} aria-label={t("Quando")}>
          <option value="hoje">{t("Hoje")}</option><option value="amanha">{t("Amanhã")}</option><option value="data">{t("Escolher data")}</option><option value="sem">{t("Sem data")}</option>
        </select>
        {when === "data" && <DateWheel value={date} onChange={setDate} label={t("Data")} required />}
        <button type="button" className="ghost" onClick={() => setMore(!more)} aria-expanded={more}>{more ? t("Menos") : t("Mais opções")}</button>
        <button className="btn">{t("Adicionar")}</button>
      </form>
      {more && (
        <div className="add" style={{ marginTop: -6 }}>
          <select value={rep} onChange={(e) => setRep(e.target.value as Repeat | "")} aria-label={t("Repetir")}>
            <option value="">{t("Não repete")}</option>
            {Object.entries(REPEAT_LABEL).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
          </select>
          <select value={pri} onChange={(e) => setPri(Number(e.target.value))} aria-label={t("Prioridade")}>
            {PRIORITY.map(([k, v]) => <option key={k} value={k}>{k ? t("Prioridade " + v.toLowerCase()) : t(v)}</option>)}
          </select>
          <select value={p} onChange={(e) => setP(e.target.value)} aria-label={t("Projeto")}>
            <option value="">{t("Sem projeto")}</option>
            {activeProjects(store).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </div>
      )}
      <div className="pal" style={{ marginBottom: 12 }}>
        {([["todas", `${t("A fazer")} · ${counts.todas}`], ["hoje", `${t("Hoje")} · ${counts.hoje}`], ["proximas", t("Próximas")], ["feitas", t("Feitas")]] as const).map(([f, l]) => <button key={f} className={`chip ${filter === f ? "on" : ""}`} onClick={() => setFilter(f)}>{l}</button>)}
      </div>
      <div className="list">
        {list.length === 0 && <p className="empty">{t("Nada por aqui.")}</p>}
        {list.map((x) => (
          <div key={x.id} className={`row ${x.done ? "done" : ""}`}>
            <button className={`chk ${x.done ? "on" : ""}`} onClick={() => check(x)} aria-label={x.done ? t("Desmarcar") : t("Concluir")} style={x.priority && !x.done ? { borderColor: PRIORITY_COLOR[x.priority] } : undefined}>{x.done && <Icon n="check" />}</button>
            <div className="grow">{x.title}
              <small className="tmeta">
                {x.priority > 0 && <span style={{ color: PRIORITY_COLOR[x.priority] }}>● {t(PRIORITY.find(([k]) => k === x.priority)?.[1] ?? "")}</span>}
                {x.due && <span className={isLate(x) ? "late" : ""}>{dueLabel(x.due)}</span>}
                {x.repeat && <span>↻ {t(REPEAT_SHORT[x.repeat])}</span>}
                {pname(x.project_id) && <span>{pname(x.project_id)}</span>}
                {!x.priority && !x.due && !x.repeat && !pname(x.project_id) && <span>{t("Avulsa")}</span>}
              </small>
            </div>
            {!x.done && !x.due && <button className={`chip ${x.today ? "on" : ""}`} onClick={() => store.update("tasks", x.id, { today: !x.today })}>{x.today ? t("Hoje") : t("Mover para hoje")}</button>}
            <button className="x" onClick={() => setEdit(x.id)} aria-label={t("Editar")}><Icon n="edit" /></button>
            <button className="x" onClick={() => store.remove("tasks", x.id)} aria-label={t("Apagar")}><Icon n="x" /></button>
          </div>
        ))}
      </div>
      {edit && (() => { const x = data.tasks.find((k) => k.id === edit); return x ? <TaskEditor key={x.id} task={x} store={store} close={() => setEdit(null)} /> : null; })()}
    </section>
  );
}

function TaskEditor({ task, store, close }: { task: Task; store: Store; close: () => void }) {
  const [f, setF] = useState({ title: task.title, due: task.due ?? "", repeat: task.repeat ?? "", priority: task.priority ?? 0, project_id: task.project_id ?? "", today: task.today });
  function save(e: React.FormEvent) {
    e.preventDefault();
    const due = f.due || (f.repeat ? ymd(new Date()) : null);
    store.update("tasks", task.id, { title: f.title.trim() || task.title, due, repeat: (f.repeat || null) as Repeat | null, priority: f.priority, project_id: f.project_id || null, today: f.today });
    close();
  }
  return (
    <div className="modal" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <form role="dialog" aria-label={t("Editar tarefa")} onSubmit={save} style={{ display: "grid", gap: 10 }}>
        <h3 style={{ margin: 0 }}>{t("Editar tarefa")}</h3>
        <label>{t("Nome")}<input className="field" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
        <label>{t("Prazo")}<DateWheel value={f.due} onChange={(v) => setF({ ...f, due: v })} label={t("Prazo")} placeholder={t("Sem prazo")} optional /></label>
        <label>{t("Repetir")}<select className="field" value={f.repeat} onChange={(e) => setF({ ...f, repeat: e.target.value })}>
          <option value="">{t("Não repete")}</option>{Object.entries(REPEAT_LABEL).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
        </select></label>
        <label>{t("Prioridade")}<select className="field" value={f.priority} onChange={(e) => setF({ ...f, priority: Number(e.target.value) })}>
          {PRIORITY.map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
        </select></label>
        <label>{t("Projeto")}<select className="field" value={f.project_id} onChange={(e) => setF({ ...f, project_id: e.target.value })}>
          <option value="">{t("Sem projeto")}</option>{activeProjects(store).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select></label>
        <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={f.today} onChange={(e) => setF({ ...f, today: e.target.checked })} /> {t("Fazer hoje")}</label>
        <div className="pal"><button className="btn">{t("Salvar")}</button><button type="button" className="ghost" onClick={close}>{t("Cancelar")}</button></div>
      </form>
    </div>
  );
}

/* ---------------- Caixa de entrada ---------------- */
type Undo = { text: string; run: () => Promise<void> };
const DESTS = [["agenda", "Agenda e Calendário"], ["Tarefa", "Tarefa"], ["Projeto", "Projeto"], ["Área", "Área"], ["Recurso", "Recurso"], ["Nota", "Nota"]] as const;
const KIND_TO_CAT: Record<EventKind, CalCat> = { birthday: "aniversario", meeting: "viagem", reminder: "viagem" };

export function Caixa({ store, say, q }: P) {
  const { data } = store;
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const now = new Date();
  const guesses = useMemo(() => new Map(data.inbox.map((i) => [i.id, suggest(i.content, now)])), [data.inbox]); // eslint-disable-line react-hooks/exhaustive-deps
  const [plain, setPlain] = useState<string[]>([]); // itens "ricos" que a pessoa quis tratar como um item só

  function offerUndo(u: Undo) {
    setUndo(u); clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setUndo(null), 12000);
  }
  // Devolve o item para a caixa (usado no Desfazer).
  const restore = (i: InboxItem) => store.create("inbox", { content: i.content, created_at: i.created_at } as Partial<InboxItem>);

  /** Manda para Agenda + Calendário. */
  async function toAgenda(i: InboxItem, s: Suggestion) {
    if (!s.start) return;
    const ev = await store.create("events", { title: s.title, starts_at: s.start.toISOString(), kind: s.kind ?? "reminder", yearly: !!s.yearly });
    if (!ev) return;
    const days = daysBetween(s.start, s.end);
    const cat = s.cat ?? KIND_TO_CAT[s.kind ?? "reminder"];
    let items = days.map((date) => ({ date, label: s.title, cat, ...(s.yearly ? { repeat: "year" as const } : {}) }));
    // Aniversário: marca também no ano seguinte, para já aparecer no calendário do próximo ano.
    if (s.yearly) items = [...items, ...items.map((m) => ({ ...m, date: String(+m.date.slice(0, 4) + 1) + m.date.slice(4) }))];
    const marks = await addMarks(items);
    if (marks.error) say(t("Foi para a Agenda, mas não consegui marcar no Calendário: ") + marks.error);
    await store.remove("inbox", i.id);
    const where = marks.error ? t("Agenda") : t("Agenda e Calendário");
    offerUndo({ text: t("“{x}” foi para {w} ({d}).", { x: s.title, w: where, d: whenLabel(s) }), run: async () => {
      await store.remove("events", ev.id);
      if (marks.ids.length) await removeMarks(items.map((m) => m.date), marks.ids);
      await restore(i);
    } });
  }

  async function send(i: InboxItem, to: string, title: string, s?: Suggestion) {
    if (busy) return;
    setBusy(i.id);
    try {
      const tt = title.trim() || i.content;
      if (to === "agenda" && s) { await toAgenda(i, { ...s, title: tt }); setOpen(null); return; }
      let table: "tasks" | "projects" | "areas" | "notes" | null = null;
      let made: { id: string } | null = null;
      if (to === "Tarefa") { table = "tasks"; made = await store.create("tasks", { title: tt }); }
      if (to === "Projeto") { table = "projects"; made = await store.create("projects", { name: tt, status: "active" }); }
      if (to === "Área") { table = "areas"; made = await store.create("areas", { name: tt, kind: "area" }); }
      if (to === "Recurso") { table = "areas"; made = await store.create("areas", { name: tt, kind: "resource" }); }
      if (to === "Nota") { table = "notes"; made = await store.create("notes", { title: tt, body: tt === i.content ? "" : i.content, source: "Caixa de entrada" }); }
      if (!made || !table) return;
      await store.remove("inbox", i.id);
      setOpen(null);
      const tb = table, id = made.id;
      offerUndo({ text: t("“{x}” foi para {w}.", { x: tt, w: t(to === "Nota" ? "Notas" : to === "Tarefa" ? "Tarefas" : to === "Projeto" ? "Projetos" : to === "Área" ? "Áreas" : "Recursos") }), run: async () => { await store.remove(tb, id); await restore(i); } });
    } finally { setBusy(null); }
  }

  async function discard(i: InboxItem) {
    await store.remove("inbox", i.id);
    offerUndo({ text: t("Item descartado."), run: async () => { await restore(i); } });
  }

  const items = data.inbox.filter((i) => match(q, i.content));
  return (
    <section>
      <Top title={t("Caixa de entrada")} sub={t("Tudo o que você capturou e ainda não tem lugar. O Drope One lê cada item e sugere o destino: é só confirmar.")} />
      {undo && (
        <div className="undo" role="status">
          <span><Icon n="check" /> {undo.text}</span>
          <button className="chip" onClick={async () => { const u = undo; setUndo(null); await u.run(); say(t("Desfeito. O item voltou para a caixa.")); }}>{t("Desfazer")}</button>
        </div>
      )}
      <div className="list">
        {items.length === 0 && <div className="box"><h3>{t("Caixa vazia.")}</h3><p>{t("Tudo classificado. Capture algo novo na aba Hoje.")}</p></div>}
        {items.map((i) => {
          const s = guesses.get(i.id) ?? null;
          if (!plain.includes(i.id) && isRich(i.content)) return (
            <div key={i.id} className="inb">
              <PlanoCard item={i} store={store} say={say} single={() => setPlain([...plain, i.id])}
                finish={async (text, undoAll) => { await store.remove("inbox", i.id); offerUndo({ text, run: async () => { await undoAll(); await restore(i); } }); }} />
            </div>
          );
          return (
            <div key={i.id} className="inb">
              <div className="row">
                <div className="grow">{i.content}<small>{new Date(i.created_at).toLocaleString(locale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</small></div>
                {s ? (
                  <>
                    <span className="guess" title={t("Sugestão do Drope One")}>
                      <Icon n={s.icon} /> <b>{t(s.label)}</b>{s.dest === "agenda" ? <> · {whenLabel(s)} <button className="lnk" onClick={() => setOpen(i.id)} aria-label={t("Mudar a data")}><Icon n="edit" /> {t("mudar data")}</button></> : null}
                      <small>{s.dest === "agenda" ? t("vai pra Agenda e Calendário") : t("vai pra {w}", { w: t(s.dest === "tarefa" ? "Tarefas" : s.dest === "projeto" ? "Projetos" : "Notas") })}</small>
                    </span>
                    <button className="chip solid" disabled={busy === i.id} onClick={() => send(i, s.dest === "agenda" ? "agenda" : s.dest === "tarefa" ? "Tarefa" : s.dest === "projeto" ? "Projeto" : "Nota", s.title, s)}>{t("Confirmar")}</button>
                    <button className="chip" aria-expanded={open === i.id} onClick={() => setOpen(open === i.id ? null : i.id)}>{t("Outro destino")}</button>
                  </>
                ) : (
                  <button className="chip" aria-expanded={open === i.id} onClick={() => setOpen(open === i.id ? null : i.id)}>{t("Escolher destino")}</button>
                )}
                <button className="x" onClick={() => discard(i)} aria-label={t("Descartar")}><Icon n="x" /></button>
              </div>
              {open === i.id && <Destino item={i} s={s} busy={busy === i.id} send={send} close={() => setOpen(null)} />}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** Painel para escolher (ou corrigir) o destino de um item. */
function Destino({ item, s, busy, send, close }: { item: InboxItem; s: Suggestion | null; busy: boolean; send: (i: InboxItem, to: string, title: string, s?: Suggestion) => void; close: () => void }) {
  const [to, setTo] = useState<string>(s?.dest === "agenda" ? "agenda" : "");
  const [title, setTitle] = useState(s?.title ?? item.content);
  const st = s?.start ?? new Date();
  const [d, setD] = useState(ymd(st));
  const [d2, setD2] = useState(s?.end ? ymd(s.end) : "");
  const [h, setH] = useState(s?.hasTime ? timeLabel(st) : "");
  const [k, setK] = useState<EventKind>(s?.kind ?? "reminder");
  function go(dest: string) {
    if (dest !== "agenda") { send(item, dest, title); return; }
    const [y, m, dd] = d.split("-").map(Number); const [hh, mm] = (h || "09:00").split(":").map(Number);
    const start = new Date(y, m - 1, dd, hh, mm);
    let end: Date | undefined;
    if (d2 && d2 > d) { const [y2, m2, e2] = d2.split("-").map(Number); end = new Date(y2, m2 - 1, e2); }
    const cat: CalCat = k === "birthday" ? "aniversario" : s?.cat && s.cat !== "aniversario" ? s.cat : "viagem";
    send(item, "agenda", title, { dest: "agenda", title, label: KIND[k], icon: KIND_IC[k], start, end, hasTime: !!h, kind: k, yearly: k === "birthday", cat });
  }
  return (
    <div className="dest">
      <label>{t("Nome")}<input className="field" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <p className="lbl">{t("Para onde vai?")}</p>
      <div className="pal">
        {DESTS.map(([k2, n]) => (
          <button key={k2} className={`chip ${to === k2 ? "on" : ""}`} disabled={busy} onClick={() => (k2 === "agenda" ? setTo("agenda") : go(k2))}>{t(n)}</button>
        ))}
      </div>
      {to === "agenda" && (
        <div className="dest-ag">
          <DateWheel value={d} onChange={setD} label={t("Data")} required />
          <DateWheel value={d2} min={d} onChange={setD2} label={t("Até (opcional)")} placeholder={t("Até (opcional)")} title={t("Até (para viagens de vários dias)")} optional />
          <TimeWheel value={h} onChange={setH} label={t("Hora (opcional)")} placeholder={t("Hora (opcional)")} optional />
          <select value={k} onChange={(e) => setK(e.target.value as EventKind)} aria-label={t("Tipo")}>
            {Object.entries(KIND).map(([a, b]) => <option key={a} value={a}>{t(b)}</option>)}
          </select>
          <button className="btn" disabled={busy || !d} onClick={() => go("agenda")}>{t("Salvar na agenda")}</button>
        </div>
      )}
      <button className="ghost" style={{ marginTop: 10 }} onClick={close}>{t("Cancelar")}</button>
    </div>
  );
}

/* ---------------- PARA ---------------- */
export function Para({ store, say }: P) {
  const { data } = store;
  const clips = useAttachmentCounts("projects");
  const [pics, setPics] = useState<{ id: string; name: string } | null>(null);
  const [np, setNp] = useState(""); const [na, setNa] = useState(""); const [nr, setNr] = useState("");
  const areaName = (id: string | null) => data.areas.find((a) => a.id === id)?.name;
  const areas = data.areas.filter((a) => a.kind === "area" && !a.archived);
  const res = data.areas.filter((a) => a.kind === "resource" && !a.archived);
  const archived = [...data.projects.filter((p) => p.status === "archived"), ...data.areas.filter((a) => a.archived)];
  /** Apaga de vez itens do Arquivo (e as imagens dos projetos). Notas e tarefas ligadas ficam, só perdem o vínculo. */
  const purge = async (items: typeof archived) => {
    const ids = new Set(items.map((x) => x.id));
    const linked = data.notes.filter((n) => (n.project_id && ids.has(n.project_id)) || (n.area_id && ids.has(n.area_id))).length
      + data.tasks.filter((t) => t.project_id && ids.has(t.project_id)).length;
    const pics = items.reduce((s, x) => s + ("status" in x ? clips[x.id] ?? 0 : 0), 0);
    const what = items.length === 1 ? `“${items[0].name}”` : t("os {n} itens do Arquivo", { n: items.length });
    const extra = [
      pics ? tn(pics, "{n} imagem anexada também será apagada.", "{n} imagens anexadas também serão apagadas.") : "",
      linked ? tn(linked, "{n} nota ou tarefa ligada continua guardada, só perde o vínculo.", "{n} notas e tarefas ligadas continuam guardadas, só perdem o vínculo.") : "",
    ].filter(Boolean).join(" ");
    if (!window.confirm(t("Excluir {w} para sempre?", { w: what }) + "\n\n" + t("Isso não tem volta.") + (extra ? " " + extra : ""))) return;
    for (const x of items) await store.remove("status" in x ? "projects" : "areas", x.id);
    if (linked) await store.reload();
    say(items.length === 1 ? t("“{x}” foi excluído.", { x: items[0].name }) : t("Arquivo esvaziado."));
  };
  return (
    <section>
      <Top title="P.A.R.A." sub={t("Projetos têm fim. Áreas são responsabilidades contínuas. Recursos são interesses. Arquivo guarda o que saiu de cena.")} />
      <div className="cols">
        <div>
          <h3>{t("Projetos")}<span className="tag">{activeProjects(store).length}</span></h3>
          <Adder value={np} set={setNp} ph={t("Novo projeto")} onAdd={() => store.create("projects", { name: np, status: "active" })} />
          {data.projects.filter((p) => p.status !== "archived").map((p) => {
            const idle = daysSince(p.updated_at);
            return (
              <div key={p.id} className="mini">
                <span>{p.name}</span>
                <div className="bar"><i style={{ width: `${p.progress}%` }} /></div>
                <small>{idle >= STALE && p.status === "active" ? <span className="stale">{t("Parado há {n} dias", { n: idle })}</span> : idle === 0 ? t("Mexido hoje") : tn(idle, "Mexido há {n} dia", "Mexido há {n} dias")} · {p.progress}%{areaName(p.area_id) ? ` · ${areaName(p.area_id)}` : ""}</small>
                <div className="acts">
                  <select value={p.status} onChange={(e) => store.update("projects", p.id, { status: e.target.value as ProjectStatus })} aria-label={t("Status")}>
                    {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
                  </select>
                  <select value={p.area_id ?? ""} onChange={(e) => store.update("projects", p.id, { area_id: e.target.value || null })} aria-label={t("Área")}>
                    <option value="">{t("Sem área")}</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                  <select value={p.progress} onChange={(e) => store.update("projects", p.id, { progress: Number(e.target.value) })} aria-label={t("Progresso")}>
                    {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((n) => <option key={n} value={n}>{n}%</option>)}
                  </select>
                </div>
                <div className="acts"><button className="link" onClick={() => setPics({ id: p.id, name: p.name })}><Icon n="clip" /> {clips[p.id] ? tn(clips[p.id], "{n} imagem", "{n} imagens") : t("Anexar imagens")}</button></div>
              </div>
            );
          })}
        </div>
        <div>
          <h3>{t("Áreas")}<span className="tag">{areas.length}</span></h3>
          <Adder value={na} set={setNa} ph={t("Nova área")} onAdd={() => store.create("areas", { name: na, kind: "area" })} />
          {areas.map((a) => <AreaItem key={a.id} store={store} id={a.id} name={a.name} />)}
        </div>
        <div>
          <h3>{t("Recursos")}<span className="tag">{res.length}</span></h3>
          <Adder value={nr} set={setNr} ph={t("Novo recurso")} onAdd={() => store.create("areas", { name: nr, kind: "resource" })} />
          {res.map((a) => <AreaItem key={a.id} store={store} id={a.id} name={a.name} />)}
        </div>
        <div>
          <h3>{t("Arquivo")}<span className="tag">{archived.length}</span></h3>
          {archived.length === 0 && <p className="empty">{t("Nada arquivado ainda.")}</p>}
          {archived.map((x) => (
            <div key={x.id} className="mini"><small>{x.name}</small>
              <div className="acts arq">
                <button className="link" onClick={() => ("status" in x ? store.update("projects", x.id, { status: "active" }) : store.update("areas", x.id, { archived: false }))}>{t("Restaurar")}</button>
                <button className="link danger" onClick={() => purge([x])}>{t("Excluir para sempre")}</button>
              </div>
            </div>
          ))}
          {archived.length > 1 && <button className="ghost danger" style={{ marginTop: 8 }} onClick={() => purge(archived)}>{t("Esvaziar arquivo")}</button>}
        </div>
      </div>
      {pics && (
        <div className="modal" onClick={(e) => e.target === e.currentTarget && setPics(null)}>
          <div role="dialog" aria-label={t("Imagens de {x}", { x: pics.name })}>
            <h3 style={{ margin: 0 }}>{pics.name}</h3>
            <Anexos table="projects" id={pics.id} say={say} label={t("Imagens do projeto")} hint={t("Referências, moodboard, prints do cliente… Arraste aqui, cole com Ctrl+V ou toque em Anexar imagem.")} />
            <div className="pal" style={{ justifyContent: "flex-end" }}><button className="btn" onClick={() => setPics(null)}>{t("Fechar")}</button></div>
          </div>
        </div>
      )}
    </section>
  );
}
function AreaItem({ store, id, name }: { store: Store; id: string; name: string }) {
  const notes = store.data.notes.filter((n) => n.area_id === id).length;
  return (
    <div className="mini"><span>{name}</span>
      <small>{notes} {notes === 1 ? "nota" : "notas"}</small>
      <div className="acts"><button className="link" onClick={() => store.update("areas", id, { archived: true })}>{t("Arquivar")}</button></div>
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
export function Notas({ store, q, say }: P) {
  const { data } = store;
  const clips = useAttachmentCounts("notes");
  const [open, setOpen] = useState<Note | null>(null);
  const [lvl, setLvl] = useState(0);
  // Veio da busca: abre direto a nota escolhida.
  useEffect(() => {
    let id: string | null = null;
    try { id = sessionStorage.getItem("droppex-open-note"); sessionStorage.removeItem("droppex-open-note"); } catch {}
    const n = id && data.notes.find((x) => x.id === id);
    if (n) setOpen(n);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const list = data.notes.filter((n) => match(q, n.title + " " + n.body)).filter((n) => !lvl || n.level === lvl);
  async function novo() { const n = await store.create("notes", { title: t("Nova nota"), source: "Ideia" }); if (n) setOpen(n as Note); }
  return (
    <section>
      <Top title={t("Notas")} sub={t("Resumo progressivo: cada vez que volta a uma nota, destile mais uma camada.")} action={<button className="btn" onClick={novo}>{t("Nova nota")}</button>} />
      <div className="pal" style={{ marginBottom: 14 }}>
        {[0, 1, 2, 3, 4].map((l) => <button key={l} className={`chip ${lvl === l ? "on" : ""}`} onClick={() => setLvl(l)}>{l ? `${l} · ${t(LEVELS[l])}` : t("Todas")}</button>)}
      </div>
      <div className="grid">
        {list.length === 0 && <p className="empty">{lvl ? t("Nenhuma nota nesta camada.") : t("Nenhuma nota.")}</p>}
        {list.map((n) => (
          <div key={n.id} className="box">
            {n.source && <span className="tag">{n.source}</span>}
            <h3 style={{ marginTop: 8 }}>{n.title}<Clip n={clips[n.id]} /></h3>
            <div className="lv">{[1, 2, 3, 4].map((k) => <i key={k} className={n.level >= k ? "on" : ""} />)}</div>
            <p>{t("Camada {n}: {x}", { n: n.level, x: t(LEVELS[n.level]) })}</p>
            <div className="pal">
              <button className="chip" onClick={() => setOpen(n)}>{t("Abrir")}</button>
              {n.level < 4 && <button className="chip" onClick={() => store.update("notes", n.id, { level: n.level + 1 })}>{t("Destilar +1")}</button>}
            </div>
          </div>
        ))}
      </div>
      {open && <NoteEditor key={open.id} note={data.notes.find((x) => x.id === open.id) ?? open} store={store} say={say} close={() => setOpen(null)} />}
    </section>
  );
}
function NoteEditor({ note, store, say, close }: { note: Note; store: Store; say: (m: string) => void; close: () => void }) {
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  const [source, setSource] = useState(note.source ?? "");
  // Roteiros dos agentes vêm com ##, **negrito** e links: abrem já formatados, e "Editar texto" mostra o texto puro.
  const [read, setRead] = useState(() => looksRich(note.body));
  const { data } = store;
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && save(); document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); });
  function save() { store.update("notes", note.id, { title: title.trim() || t("Sem título"), body, source: source || null }); close(); }
  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && save()}>
      <div role="dialog" aria-label={t("Editar nota")}>
        <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} aria-label={t("Título")} style={{ fontSize: 20, fontWeight: 600 }} />
        <div className="pal">
          <select className="field" style={{ width: "auto" }} value={source} onChange={(e) => setSource(e.target.value)} aria-label={t("Fonte")}>
            <option value="">{t("Fonte")}</option>{["Livro", "Artigo", "Reunião", "Curso", "Podcast", "Ideia"].map((s) => <option key={s} value={s}>{t(s)}</option>)}
          </select>
          <select className="field" style={{ width: "auto" }} value={note.project_id ?? ""} onChange={(e) => store.update("notes", note.id, { project_id: e.target.value || null })} aria-label={t("Projeto")}>
            <option value="">{t("Sem projeto")}</option>{activeProjects(store).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select className="field" style={{ width: "auto" }} value={note.area_id ?? ""} onChange={(e) => store.update("notes", note.id, { area_id: e.target.value || null })} aria-label={t("Área ou recurso")}>
            <option value="">{t("Sem área")}</option>{data.areas.filter((a) => !a.archived).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        {read
          ? <div className="note-read">
            <div className="note-read-h"><button type="button" className="chip" onClick={() => setRead(false)}><Icon n="edit" /> {t("Editar texto")}</button></div>
            <Rich text={body} />
          </div>
          : <>
            <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder={t("Cole trechos, escreva, destaque o que importa…")} aria-label={t("Conteúdo")} />
            {looksRich(body) && <div className="note-read-h"><button type="button" className="chip" onClick={() => setRead(true)}>{t("Ver formatado")}</button></div>}
          </>}
        <Anexos table="notes" id={note.id} say={say} label={t("Anexos")} docs hint={t("Prints, fotos de livro, PDFs… Arraste aqui, cole com Ctrl+V ou toque em Anexar foto ou PDF.")} />
        <div className="pal" style={{ justifyContent: "space-between" }}>
          <button className="ghost" onClick={() => { if (confirmDelete()) { store.remove("notes", note.id); close(); } }}>{t("Apagar")}</button>
          <button className="btn" onClick={save}>{t("Salvar")}</button>
        </div>
      </div>
    </div>
  );
}
const confirmDelete = () => window.confirm(t("Apagar esta nota?"));
/** Texto com cara de roteiro (títulos ##, **negrito** ou links [x](https://…)). */
const looksRich = (s: string) => /^\s*#{1,4}\s|\*\*[^*]+\*\*|\]\(https?:\/\//m.test(s);

/* ---------------- Agenda ---------------- */
export function Agenda({ store, say }: P) {
  const { data } = store;
  const [f, setF] = useState({ t: "", d: ymd(new Date()), h: "09:00", k: "meeting" as EventKind });
  const list = useMemo(() => upcoming(data.events, 400), [data.events]);
  async function add(e: React.FormEvent) {
    e.preventDefault(); if (!f.t.trim()) return;
    const [y, m, d] = f.d.split("-").map(Number); const [hh, mm] = f.h.split(":").map(Number);
    await store.create("events", { title: f.t.trim(), starts_at: new Date(y, m - 1, d, hh, mm).toISOString(), kind: f.k, yearly: f.k === "birthday" });
    setF({ ...f, t: "" });
  }
  const [imp, setImp] = useState<string | null>(null);
  async function importIcs(file: File) {
    setImp(t("Lendo o arquivo…"));
    const { parseIcs, toImport } = await import("@/lib/ics");
    const evs = toImport(parseIcs(await file.text()));
    const seen = new Set(data.events.map((e) => `${e.title}|${new Date(e.starts_at).getTime()}`));
    let n = 0;
    for (const ev of evs.slice(0, 500)) {
      if (seen.has(`${ev.title}|${ev.start.getTime()}`)) continue;
      const kind: EventKind = ev.birthday ? "birthday" : ev.allDay ? "reminder" : "meeting";
      if (await store.create("events", { title: ev.title, starts_at: ev.start.toISOString(), kind, yearly: ev.yearly })) n++;
    }
    setImp(n ? tn(n, "Pronto! {n} compromisso importado.", "Pronto! {n} compromissos importados.") : t("Nenhum compromisso novo encontrado no arquivo."));
  }
  return (
    <section>
      <Top title={t("Compromissos")} sub={t("Reuniões, lembretes e aniversários com dia e hora. Aniversários se repetem todo ano sozinhos.")} />
      <form className="add" onSubmit={add}>
        <input name="t" value={f.t} onChange={(e) => setF({ ...f, t: e.target.value })} placeholder={t("Ex.: Aniversário da Ana")} aria-label={t("Título")} />
        <DateWheel value={f.d} onChange={(v) => setF({ ...f, d: v })} label={t("Data")} required />
        <TimeWheel value={f.h} onChange={(v) => setF({ ...f, h: v })} label={t("Hora")} placeholder={t("Hora (opcional)")} optional />
        <select value={f.k} onChange={(e) => setF({ ...f, k: e.target.value as EventKind })} aria-label={t("Tipo")}>
          {Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
        </select>
        <button className="btn">{t("Agendar")}</button>
      </form>
      <Lembretes say={say} compact />
      <PetsToday say={say} />
      <details className="ics-imp">
        <summary>{t("Trazer da Agenda do Google")}</summary>
        <ol>
          <li>{t("No computador, abra")} <a href="https://calendar.google.com/calendar/r/settings/export" target="_blank" rel="noreferrer">{t("calendar.google.com → Configurações → Importar e exportar")}</a> {t("e clique em")} <b>{t("Exportar")}</b>.</li>
          <li>{t("Abra o arquivo .zip baixado: dentro tem um arquivo .ics para cada agenda.")}</li>
          <li>{t("Escolha o arquivo aqui embaixo. Entram os compromissos de hoje em diante e os aniversários. Repetidos não entram duas vezes.")}</li>
        </ol>
        <label className="btn ghost">{t("Escolher arquivo .ics")}<input type="file" accept=".ics,text/calendar" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importIcs(f); e.target.value = ""; }} /></label>
        {imp && <p className="tag ok">{imp}</p>}
      </details>
      {list.length === 0 && <p className="empty">{t("Nada agendado.")}</p>}
      {list.map(({ e, at }) => (
        <div key={e.id} className="ev">
          <div className="h">{timeLabel(at)}<small>{dayLabel(at)}</small></div>
          <div>
            <strong>{e.title}</strong> <span className="tag"><Icon n={KIND_IC[e.kind]} /> {t(KIND[e.kind])}</span>
            <div className="chips">
              <button className="chip" onClick={() => store.remove("events", e.id)}>{t("Apagar")}</button>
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
      <Top title={t("Revisão semanal")} sub={t("Uns 30 minutos, toda sexta. A lista zera sozinha na segunda.")} action={<strong>{t("{a} de {b}", { a: done.length, b: REVIEW.length })}</strong>} />
      <div className="bar"><i style={{ width: `${(done.length / REVIEW.length) * 100}%` }} /></div>
      <div className="list" style={{ marginTop: 16 }}>
        {REVIEW.map((rv, i) => (
          <div key={i} className={`row ${done.includes(i) ? "done" : ""}`}>
            <button className={`chk ${done.includes(i) ? "on" : ""}`} onClick={() => store.toggleReview(i)} aria-label={t("Marcar")}>{done.includes(i) && <Icon n="check" />}</button>
            <div className="grow">{t(rv, { n: STALE })}
              {i === 0 && <small>{tn(store.data.inbox.length, "{n} item na caixa", "{n} itens na caixa")}</small>}
              {i === 2 && <small>{stale.length ? stale.map((p) => p.name).join(", ") : t("Nenhum parado")}</small>}
            </div>
            {i === 0 && <button className="chip" onClick={() => go("caixa")}>{t("Abrir caixa")}</button>}
            {(i === 2 || i === 3) && <button className="chip" onClick={() => go("projetos")}>{t("Ver projetos")}</button>}
            {i === 4 && <button className="chip" onClick={() => go("notas")}>{t("Ver notas")}</button>}
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------------- Ajustes ---------------- */
export function Ajustes({ store, session, say, isAdmin }: P) {
  const p = store.data.profile;
  const { name: bot, fx } = useBot();
  const md = session.user.user_metadata ?? {};
  const split = (p?.display_name ?? "").trim().split(/\s+/);
  const [first, setFirst] = useState<string>(md.first_name || split[0] || "");
  const [last, setLast] = useState<string>(md.last_name || split.slice(1).join(" ") || "");
  const [birth, setBirth] = useState<string>(md.birth_date || "");
  const [botN, setBotN] = useState<string>(bot);
  const [gSel, setGSel] = useState<BotGender | null>(isGender(md.bot_gender) ? md.bot_gender : null);
  const age = ageFrom(birth);
  const year = new Date().getFullYear();
  async function saveMe(e: React.FormEvent) {
    e.preventDefault();
    const f = first.replace(/\s+/g, " ").trim(), l = last.replace(/\s+/g, " ").trim(), b = cleanBotName(botN) || DEFAULT_BOT, bg = gSel ?? guessGender(b);
    if (!f) return say(t("Escreva seu nome"));
    const full = [f, l].filter(Boolean).join(" ");
    const { error } = await supabase.auth.updateUser({ data: { first_name: f, last_name: l, name: full, birth_date: birth || null, bot_name: b, bot_gender: bg } });
    if (error) return say(t("Não consegui salvar. Tente de novo."));
    store.saveProfile({ display_name: full }); setBotName(b, bg); setBotN(b); say(t("Salvo"));
  }
  return (
    <section>
      <Top title={t("Ajustes")} sub={t("Seu nome, o idioma, o tema e a sua conta.")} />
      <div className="grid">
        <form className="box" onSubmit={saveMe}>
          <h3>{t("Seus dados de cadastro")}</h3><p>{fx(t("Como o {b} chama você.", { b: bot }))}</p>
          <div style={{ display: "grid", gap: 8 }}>
            <input className="field" value={first} onChange={(e) => setFirst(e.target.value)} placeholder={t("Nome")} aria-label={t("Nome")} maxLength={40} />
            <input className="field" value={last} onChange={(e) => setLast(e.target.value)} placeholder={t("Sobrenome")} aria-label={t("Sobrenome")} maxLength={60} />
            <span style={{ fontSize: 14, color: "var(--mute)" }}>{t("Data de nascimento")}{age != null && ` (${t("{n} anos", { n: age })})`}</span>
            <DateWheel value={birth} onChange={setBirth} label={t("Data de nascimento")} placeholder={t("Escolher")} fromYear={year - 100} toYear={year}
              startAt={`${year - 25}-01-01`} max={new Date().toISOString().slice(0, 10)} />
            <span style={{ fontSize: 14, color: "var(--mute)", marginTop: 6 }}>{t("Nome do seu mascote")}</span>
            <input className="field" value={botN} onChange={(e) => { setBotN(e.target.value); setGSel(null); }} placeholder={t("Ex.: Dropinho")} aria-label={t("Nome do mascote")} maxLength={20} />
            <MascoteGenero name={cleanBotName(botN) || DEFAULT_BOT} value={gSel} onChange={setGSel} />
            <button className="btn">{t("Salvar")}</button>
          </div>
        </form>
        <div className="box">
          <h3>{t("Idioma")}</h3><p>{fx(t("Em que idioma o Drope One aparece pra você. O {b} e os agentes também respondem nele.", { b: bot }))}</p>
          <LangPicker save say={say} />
        </div>
        <div className="box">
          <h3>{t("Tema")}</h3><p>{t("Claro para o dia. Escuro para a noite.")}</p>
          <div className="pal">
            {[["light", t("Claro")], ["dark", t("Escuro")]].map(([k, v]) => (
              <button key={k} className={`sw ${(p?.palette === "dark" ? "dark" : "light") === k ? "on" : ""}`} onClick={() => store.saveProfile({ palette: k })}>
                <i style={{ background: k === "dark" ? "#030705" : "#ffffff", border: "1px solid var(--line)" }} />{v}
              </button>
            ))}
          </div>
        </div>
        <div className="box">
          <h3>{t("Seu perfil")}</h3><p>{p?.persona ? personaLabel(p.persona) : t("Ainda não escolhido.")} {t("Muda as dicas e o que aparece em Finanças.")}</p>
          <select className="field" value={p?.persona ?? ""} onChange={(e) => { store.saveProfile({ persona: (e.target.value || null) as Persona | null }); say(t("Perfil salvo")); }} aria-label={t("Seu perfil")}>
            <option value="">{t("Escolher…")}</option>
            {PERSONAS.map((x) => <option key={x.id} value={x.id}>{t(x.label)}</option>)}
          </select>
          <h3 style={{ marginTop: 18 }}>{t("Sua cidade")}</h3><p>{t("O Calendário mostra os feriados do seu estado e da sua cidade.")}</p>
          <CidadePicker value={p?.city} onPick={(c) => { store.saveProfile({ city: c }); say(c ? t("Cidade salva") : t("Cidade tirada")); }} />
          <p style={{ marginTop: 12 }}><a href="#tutorial">{fx(t("Ver o tutorial do {b} de novo", { b: bot }))}</a></p>
        </div>
        <Lembretes say={say} />
        <div className="box">
          <h3>{t("Seus dados")}</h3><p>{t("Baixe uma cópia de tudo que você guardou aqui, pra ter um backup no seu computador.")}</p>
          <div className="pal">
            <button className="ghost" onClick={async () => { say(t("Preparando sua cópia…")); const e = await exportAll(); say(e ? t("Não consegui: ") + e : t("Cópia baixada")); }}>{t("Baixar cópia de tudo")}</button>
          </div>
        </div>
        <div className="box">
          <h3>{t("Suporte")}</h3><p>{t("Dúvida, problema ou sugestão? Fale com a gente no WhatsApp {tel}.", { tel: SUPORTE_TEL })}</p>
          <a className="btn" href={SUPORTE_URL} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, whiteSpace: "nowrap", width: "100%", paddingLeft: 12, paddingRight: 12 }}><Icon n="whats" /> {t("Chamar no WhatsApp")}</a>
        </div>
        <div className="box">
          <h3>{t("Conta")}</h3><p>{loginLabel(session.user.email ?? "")}</p>
          <button className="ghost" onClick={() => supabase.auth.signOut()}><span className="user"><Icon n="out" /> {t("Sair")}</span></button>
          <TrocarSenha session={session} say={say} />
          <p style={{ marginTop: 12, fontSize: 14 }}><a href={`/termos${lq()}`}>{t("Termos de Uso")}</a> · <a href={`/privacidade${lq()}`}>{t("Privacidade")}</a> · <a href={`/reembolso${lq()}`}>{t("Reembolso (7 dias)")}</a> · <a href={`/perguntas${lq()}`}>{t("Perguntas e respostas")}</a></p>
          <p style={{ fontSize: 14 }}>{t("Quer desistir da compra em até 7 dias com o dinheiro de volta? Fale com a gente no WhatsApp {tel}.", { tel: SUPORTE_TEL })}</p>
          <ApagarConta />
          <p className="company-line" style={{ textAlign: "left", margin: "10px 0 0" }}>{companyLine()}</p>
        </div>
        {isAdmin && (
          <div className="box">
            <h3>Admin</h3><p>{t("Só você vê isto. Crie, pause e apague as contas dos testadores.")}</p>
            <a className="btn" href="#admin" style={{ textDecoration: "none", display: "inline-block" }}>{t("Abrir Admin")}</a>
          </div>
        )}
      </div>
    </section>
  );
}

function Top({ title, sub, action }: { title: string; sub: string; action?: React.ReactNode }) {
  return <div className="top"><div><h2>{title}</h2><p>{sub}</p></div>{action}</div>;
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
