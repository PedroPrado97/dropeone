"use client";
import { useEffect, useRef, useState } from "react";
import type { Store } from "@/lib/useData";
import { supabase } from "@/lib/supabase";
import { AGENTS, ORDER, briefing, offlinePlan, offlineReply, type AgentKind } from "@/lib/agentes";
import Icon from "./Icon";

type Msg = { role: "user" | "assistant"; content: string; offline?: boolean };
type Props = { store: Store; say: (m: string) => void };

/** Tela que lista os agentes. */
export function AgentesHub() {
  return (
    <section>
      <div className="top"><div><h2>Agentes</h2><p>Especialistas que montam planos sob medida pra você. Conte um pouco e eles fazem o resto.</p></div></div>
      <div className="ag-grid">
        {ORDER.map((k) => {
          const a = AGENTS[k];
          return (
            <a key={k} className="ag-card" href={`#${k}`}>
              <span className="ag-emoji" aria-hidden>{a.emoji}</span>
              <span><b>{a.name}</b><small>{a.sub}</small></span>
              <Icon n="right" />
            </a>
          );
        })}
      </div>
    </section>
  );
}

const key = (uid: string, k: AgentKind) => `droppex-agente-${k}-${uid}`;

/** Um agente: formulário rápido pra começar e depois conversa. */
export default function Agente({ kind, store, say }: Props & { kind: AgentKind }) {
  const ag = AGENTS[kind];
  const uid = store.data.profile?.user_id ?? "anon";
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [form, setForm] = useState<Record<string, string>>({});
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try { const s = localStorage.getItem(key(uid, kind)); setMsgs(s ? JSON.parse(s) : []); } catch { setMsgs([]); }
    setForm({}); setText("");
  }, [uid, kind]);
  useEffect(() => {
    try { if (msgs.length) localStorage.setItem(key(uid, kind), JSON.stringify(msgs.slice(-40))); } catch {}
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, uid, kind]);

  async function ask(history: Msg[], fallback: () => string) {
    setMsgs(history); setBusy(true);
    let reply: Msg | null = null;
    try {
      const { data } = await supabase.auth.getSession();
      const r = await fetch("/api/agente", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` },
        body: JSON.stringify({
          kind, name: store.data.profile?.display_name?.split(" ")[0], persona: store.data.profile?.persona,
          today: new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
          messages: history.map(({ role, content }) => ({ role, content })),
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.text) { reply = { role: "assistant", content: j.text }; if (typeof j.left === "number") setLeft(j.left); }
    } catch { /* sem internet ou sem IA: cai no modelo pronto */ }
    setMsgs([...history, reply ?? { role: "assistant", content: fallback(), offline: true }]);
    setBusy(false);
  }

  function start(e: React.FormEvent) {
    e.preventDefault();
    const miss = ag.fields.find((f) => !f.optional && !form[f.id]?.trim());
    if (miss) { say(`Falta responder: ${miss.label}`); return; }
    ask([{ role: "user", content: briefing(kind, form) }], () => offlinePlan(kind, form));
  }
  function send(q: string) {
    q = q.trim(); if (!q || busy) return;
    setText("");
    ask([...msgs, { role: "user", content: q }], () => offlineReply(kind, q));
  }
  async function toNote(m: Msg) {
    const title = `${ag.emoji} ${ag.title}: ${firstHeading(m.content) || new Date().toLocaleDateString("pt-BR")}`;
    const n = await store.create("notes", { title: title.slice(0, 120), body: m.content, source: ag.name });
    if (n) say("Salvo em Notas ✔");
  }
  function reset() {
    try { localStorage.removeItem(key(uid, kind)); } catch {}
    setMsgs([]); setForm({});
  }

  return (
    <section className="agente">
      <div className="top">
        <div>
          <a className="ag-back" href="#agentes"><Icon n="left" /> Agentes</a>
          <h2><span aria-hidden>{ag.emoji}</span> {ag.name}</h2>
          <p>{ag.sub}</p>
        </div>
        {msgs.length > 0 && <button className="ghost" onClick={reset}>Começar de novo</button>}
      </div>

      {msgs.length === 0 ? (
        <form className="box ag-form" onSubmit={start}>
          <h3>Me conta um pouco</h3>
          <div className="ag-fields">
            {ag.fields.map((f) => (
              <label key={f.id} className={f.type === "choice" || f.id === "obs" ? "wide" : ""}>
                <span>{f.label}{f.optional && <small> (opcional)</small>}</span>
                {f.type === "choice" ? (
                  <div className="pal">
                    {f.options!.map((o) => (
                      <button type="button" key={o} className={`chip ${form[f.id] === o ? "on" : ""}`} aria-pressed={form[f.id] === o} onClick={() => setForm({ ...form, [f.id]: o })}>{o}</button>
                    ))}
                  </div>
                ) : (
                  <input className="field" type={f.type} inputMode={f.type === "number" ? "numeric" : undefined} placeholder={f.placeholder}
                    value={form[f.id] ?? ""} onChange={(e) => setForm({ ...form, [f.id]: e.target.value })} />
                )}
              </label>
            ))}
          </div>
          <button className="btn" disabled={busy}>{busy ? "Montando…" : kind === "saude" ? "Montar minha rotina" : kind === "viagens" ? "Montar minha viagem" : "Montar meu plano"}</button>
        </form>
      ) : (
        <div className="box ag-chat">
          <div className="ag-msgs" aria-live="polite">
            {msgs.map((m, i) => (
              <div key={i} className={`ag-msg ${m.role === "user" ? "me" : "bot"}`}>
                {m.role === "user" ? <p>{m.content.split("\n")[0]}{m.content.includes("\n") && <small> (com as suas respostas)</small>}</p> : <Rich text={m.content} />}
                {m.role === "assistant" && (
                  <div className="ag-tools">
                    <button className="chip" onClick={() => toNote(m)}><Icon n="book" /> Salvar em Notas</button>
                    {m.offline && <small>Plano básico (a IA não respondeu agora)</small>}
                  </div>
                )}
              </div>
            ))}
            {busy && <div className="ag-msg bot typing w-msg" aria-label="Pensando"><i /><i /><i /></div>}
            <div ref={end} />
          </div>
          <div className="pal ag-ideas">
            {ag.ideas.map((q) => <button key={q} className="chip" disabled={busy} onClick={() => send(q)}>{q}</button>)}
          </div>
          <form className="w-in" onSubmit={(e) => { e.preventDefault(); send(text); }}>
            <input className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder="Pergunte ou peça um ajuste…" aria-label={`Pergunte ao ${ag.name}`} />
            <button className="btn" disabled={busy} aria-label="Enviar"><Icon n="send" /></button>
          </form>
          {left !== null && <small className="ag-left">{left === 0 ? "Acabaram as perguntas de hoje." : `Ainda ${left === 1 ? "resta 1 pergunta" : `restam ${left} perguntas`} hoje.`}</small>}
        </div>
      )}
    </section>
  );
}

function firstHeading(t: string) {
  const h = t.split("\n").find((l) => /^#{1,3}\s/.test(l));
  return h?.replace(/^#+\s*/, "").replace(/\*\*/g, "").trim();
}

/** Mostra a resposta: títulos (##), listas (- ou 1.) e **negrito**. */
function Rich({ text }: { text: string }) {
  const out: React.ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => {
    if (!list) return;
    const L = list.ordered ? "ol" : "ul";
    out.push(<L key={out.length}>{list.items.map((x, i) => <li key={i}>{inline(x)}</li>)}</L>);
    list = null;
  };
  for (const raw of text.split("\n")) {
    const l = raw.trimEnd();
    const bullet = l.match(/^\s*[-*•]\s+(.*)/); const num = l.match(/^\s*\d+[.)]\s+(.*)/);
    if (bullet || num) {
      const ordered = !!num;
      if (!list || list.ordered !== ordered) { flush(); list = { ordered, items: [] }; }
      list.items.push((bullet ?? num)![1]); continue;
    }
    flush();
    if (!l.trim()) continue;
    const h = l.match(/^#{1,4}\s+(.*)/);
    if (h) out.push(<h4 key={out.length}>{inline(h[1])}</h4>);
    else if (/^-{3,}$/.test(l.trim())) continue;
    else out.push(<p key={out.length}>{inline(l)}</p>);
  }
  flush();
  return <div className="ag-rich">{out}</div>;
}
function inline(t: string) {
  return t.split(/(\*\*[^*]+\*\*)/).map((s, i) => (s.startsWith("**") && s.endsWith("**") ? <b key={i}>{s.slice(2, -2)}</b> : s.replace(/\*([^*]+)\*/g, "$1")));
}
