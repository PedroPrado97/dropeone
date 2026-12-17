"use client";
import { CapText } from "./CapText";
import { useEffect, useRef, useState } from "react";
import type { Store } from "@/lib/useData";
import { supabase } from "@/lib/supabase";
import { AGENTS, ORDER, ageFrom, briefing, offlinePlan, offlineReply, type AgentKind, type Field } from "@/lib/agentes";
import { cityLabel } from "@/lib/feriadosLocais";
import Icon from "./Icon";
import { DateWheel, TimeWheel } from "./Roda";
import LugarPicker from "./LugarPicker";
import Dinheiro from "./Dinheiro";
import { locale, t, tn } from "@/lib/i18n";
import Rich from "./Rich";
import { attachFile } from "@/lib/attachments";
import { baixar, roteiroPdf } from "@/lib/roteiroPdf";
import Duo from "./Duo";

type Msg = { role: "user" | "assistant"; content: string; offline?: boolean };
type Props = { store: Store; say: (m: string) => void };

/** Tela que lista os agentes. */
export function AgentesHub() {
  return (
    <section>
      <div className="top"><div><h2>{t("Agentes")}</h2><p>{t("Especialistas que montam planos sob medida pra você. Conte um pouco e eles fazem o resto.")}</p></div></div>
      <div className="ag-grid">
        {ORDER.map((k) => {
          const a = AGENTS[k];
          return (
            <a key={k} className="ag-card" href={`#${k}`}>
              <Duo e={a.emoji} box className="ag-emoji" size={28} />
              <span><b>{a.name}</b><small>{t(a.sub)}</small></span>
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
  // Data de nascimento fica na conta (user_metadata.birth_date): o Drope Fit usa a idade sem perguntar de novo.
  const [birth, setBirth] = useState<string | null | undefined>(undefined);
  useEffect(() => { supabase.auth.getUser().then(({ data }) => setBirth((data.user?.user_metadata?.birth_date as string) || null)).catch(() => setBirth(null)); }, []);
  const age = ageFrom(birth);
  async function saveBirth(v: string) {
    setBirth(v || null);
    const { error } = await supabase.auth.updateUser({ data: { birth_date: v || null } });
    if (error) say(t("Não consegui salvar a data de nascimento agora."));
  }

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
          age: age ?? undefined, city: store.data.profile?.city ? cityLabel(store.data.profile.city) : undefined,
          today: new Date().toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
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
    if (miss) { say(t("Falta responder: {c}", { c: t(miss.label) })); return; }
    if (form.ida && form.volta && form.volta < form.ida) { say(t("A volta está antes da ida. Confere as datas?")); return; }
    ask([{ role: "user", content: briefing(kind, form) }], () => offlinePlan(kind, form));
  }
  function send(q: string) {
    q = q.trim(); if (!q || busy) return;
    setText("");
    ask([...msgs, { role: "user", content: q }], () => offlineReply(kind, q));
  }
  const [pdfBusy, setPdfBusy] = useState<number | null>(null);
  const pdfInfo = (m: Msg) => ({ agent: ag.name, title: docTitle(kind, msgs, m.content), text: m.content });
  /** Gera o PDF do roteiro e guarda numa nota nova (o texto fica junto, para a busca achar). */
  async function toNote(m: Msg, i: number) {
    if (pdfBusy !== null) return;
    setPdfBusy(i);
    try {
      const info = pdfInfo(m);
      const n = await store.create("notes", { title: `${info.title}`.slice(0, 120), body: m.content, source: ag.name });
      if (!n) return;
      try {
        const file = await roteiroPdf(info);
        const err = await attachFile("notes", (n as { id: string }).id, file);
        say(err ? t("Salvei a nota, mas o PDF não foi junto: {e}", { e: err }) : t("Salvo em Notas com o PDF ✔"));
      } catch { say(t("Salvei a nota, mas não consegui criar o PDF agora.")); }
    } finally { setPdfBusy(null); }
  }
  async function download(m: Msg, i: number) {
    if (pdfBusy !== null) return;
    setPdfBusy(i);
    try { baixar(await roteiroPdf(pdfInfo(m))); } catch { say(t("Não consegui criar o PDF agora.")); } finally { setPdfBusy(null); }
  }
  function reset() {
    try { localStorage.removeItem(key(uid, kind)); } catch {}
    setMsgs([]); setForm({});
  }

  return (
    <section className="agente">
      <div className="top">
        <div>
          <a className="ag-back" href="#agentes"><Icon n="left" /> {t("Agentes")}</a>
          <h2 className="ag-h2"><Duo e={ag.emoji} box className="ag-tit" size={30} /> {ag.name}</h2>
          <p>{t(ag.sub)}</p>
        </div>
        <div className="ag-side">
          {kind === "saude" && (
            <aside className="ag-aviso" role="note" aria-label={t("Aviso importante")}>
              <b className="ag-aviso-t"><span className="ag-aviso-i" aria-hidden>!</span>{t("Não substitui um profissional")}</b>
              <p>{t("A Drope One não tem autoridade para passar treinos profissionais. O Drope Fit sugere só atividades simples, como caminhada e alongamento. Para treinos, dores ou dúvidas de saúde, procure um profissional de educação física ou da saúde.")}</p>
            </aside>
          )}
          {msgs.length > 0 && <button className="ghost" onClick={reset}>{t("Começar de novo")}</button>}
        </div>
      </div>

      {msgs.length === 0 ? (
        <form className="box ag-form" onSubmit={start}>
          <h3>{t("Me conta um pouco")}</h3>
          <div className="ag-fields">
            {kind === "saude" && birth !== undefined && (
              <div className="fld" role="group" aria-labelledby="fl-nasc">
                <span id="fl-nasc">{t("Data de nascimento")}{age != null && <small> ({t("{n} anos, fica salva no seu perfil", { n: age })})</small>}</span>
                <DateWheel value={birth ?? ""} onChange={saveBirth} label={t("Data de nascimento")} placeholder={t("Escolher")} fromYear={new Date().getFullYear() - 100} toYear={new Date().getFullYear()} startAt={`${new Date().getFullYear() - 30}-01-01`} max={new Date().toISOString().slice(0, 10)} />
              </div>
            )}
            {ag.fields.map((f) => <FieldInput key={f.id} f={f} value={form[f.id] ?? ""} set={(v) => setForm((p) => ({ ...p, [f.id]: v }))} />)}
          </div>
          <button className="btn" disabled={busy}>{busy ? t("Montando…") : t(ag.cta)}</button>
        </form>
      ) : (
        <div className="box ag-chat">
          <div className="ag-msgs" aria-live="polite">
            {msgs.map((m, i) => (
              <div key={i} className={`ag-msg ${m.role === "user" ? "me" : "bot"}`}>
                {m.role === "user" ? <p>{m.content.split("\n")[0]}{m.content.includes("\n") && <small> ({t("com as suas respostas")})</small>}</p> : <Rich text={m.content} />}
                {m.role === "assistant" && (
                  <div className="ag-tools">
                    <button className="chip" disabled={pdfBusy !== null} onClick={() => toNote(m, i)}><Icon n="book" /> {pdfBusy === i ? t("Criando PDF…") : t("Salvar em Notas (PDF)")}</button>
                    <button className="chip" disabled={pdfBusy !== null} onClick={() => download(m, i)}><Icon n="down" /> {t("Baixar PDF")}</button>
                    {m.offline && <small>{t("Plano básico (a IA não respondeu agora)")}</small>}
                  </div>
                )}
              </div>
            ))}
            {busy && <div className="ag-msg bot typing w-msg" aria-label={t("Pensando")}><i /><i /><i /></div>}
            <div ref={end} />
          </div>
          <div className="pal ag-ideas">
            {ag.ideas.map((q) => <button key={q} className="chip" disabled={busy} onClick={() => send(t(q))}>{t(q)}</button>)}
          </div>
          <form className="w-in" onSubmit={(e) => { e.preventDefault(); send(text); }}>
            <CapText className="field" value={text} onChange={setText} placeholder={t("Pergunte ou peça um ajuste…")} aria-label={t("Pergunte ao {b}", { b: ag.name })} />
            <button className="btn" disabled={busy} aria-label={t("Enviar")}><Icon n="send" /></button>
          </form>
          {left !== null && <small className="ag-left">{left === 0 ? t("Acabaram as perguntas de hoje.") : tn(left, "Ainda resta 1 pergunta hoje.", "Ainda restam {n} perguntas hoje.")}</small>}
        </div>
      )}
    </section>
  );
}

/** Datas de viagem/prova: só daqui pra frente, e nunca antes de 2027 (lançamento da Drope One). */
const FIRST_YEAR = Math.max(2027, new Date().getFullYear());
const TODAY = new Date().toISOString().slice(0, 10);

/** Um campo do formulário inicial: escolha, várias escolhas, data/hora na rodinha, lugar com sugestões ou texto. */
function FieldInput({ f, value, set }: { f: Field; value: string; set: (v: string) => void }) {
  const wide = f.type === "choice" || f.type === "multi" || f.id === "obs" || f.id === "dificuldade";
  const multi = value ? value.split(", ") : [];
  // Escolhas e rodinhas não são "um campo só": usam grupo em vez de <label> (senão o leitor de tela lê o título no 1º botão).
  const group = f.type === "choice" || f.type === "multi" || f.type === "date" || f.type === "time";
  const Wrap = group ? "div" : "label";
  return (
    <Wrap className={`fld ${wide ? "wide" : ""}`} {...(group ? { role: "group", "aria-labelledby": `fl-${f.id}` } : {})}>
      <span id={`fl-${f.id}`}>{t(f.label)}{f.optional && <small> ({t("opcional")})</small>}</span>
      {f.type === "choice" ? (
        <div className="pal">
          {f.options!.map((o) => (
            <button type="button" key={o} className={`chip ${value === o ? "on" : ""}`} aria-pressed={value === o} onClick={() => set(o)}>{t(o)}</button>
          ))}
        </div>
      ) : f.type === "multi" ? (
        <div className="pal">
          {f.options!.map((o) => {
            const on = multi.includes(o);
            return <button type="button" key={o} className={`chip ${on ? "on" : ""}`} aria-pressed={on} onClick={() => set((on ? multi.filter((x) => x !== o) : [...multi, o]).join(", "))}>{t(o)}</button>;
          })}
        </div>
      ) : f.type === "date" ? (
        <DateWheel value={value} onChange={set} label={t(f.label)} optional={f.optional} placeholder={t("Escolher data")} fromYear={FIRST_YEAR} toYear={FIRST_YEAR + 5} startAt={TODAY > `${FIRST_YEAR}-01-01` ? TODAY : `${FIRST_YEAR}-01-01`} min={TODAY > `${FIRST_YEAR}-01-01` ? TODAY : `${FIRST_YEAR}-01-01`} />
      ) : f.type === "time" ? (
        <TimeWheel value={value} onChange={set} label={t(f.label)} optional={f.optional} placeholder={t("Escolher horário")} />
      ) : f.type === "money" ? (
        <Dinheiro className="field" placeholder={f.placeholder && t(f.placeholder)} value={value} onChange={(e) => set(e.target.value)} aria-label={t(f.label)} />
      ) : f.type === "place" ? (
        <LugarPicker value={value} onChange={set} label={t(f.label)} placeholder={f.placeholder && t(f.placeholder)} />
      ) : (
        <input className="field" type={f.type} inputMode={f.type === "number" ? "numeric" : undefined} placeholder={f.placeholder && t(f.placeholder)} value={value} onChange={(e) => set(e.target.value)} />
      )}
    </Wrap>
  );
}

const DOC: Record<AgentKind, [string, string | null]> = { viagens: ["Roteiro de viagem", "destino"], estudos: ["Plano de estudos", "materia"], saude: ["Rotina de movimento", null] };
/** Título do PDF/nota: "Roteiro de viagem: Salvador", "Plano de estudos: espanhol"… (tirado das respostas do formulário). */
function docTitle(kind: AgentKind, msgs: Msg[], content: string) {
  const [name, fid] = DOC[kind];
  const f = fid ? AGENTS[kind].fields.find((x) => x.id === fid) : undefined;
  const brief = msgs.find((x) => x.role === "user")?.content ?? "";
  const label = f ? t(f.label).replace(/\s*\(.*\)$/, "").replace(/[?…¿]/g, "") : "";
  const v = label ? brief.split("\n").find((l) => l.startsWith(`- ${label}: `))?.slice(label.length + 4).trim() : "";
  const what = v || (fid ? firstHeading(content) : "");
  return what ? `${t(name)}: ${what}` : t(name);
}
function firstHeading(txt: string) {
  const h = txt.split("\n").find((l) => /^#{1,3}\s/.test(l));
  return h?.replace(/^#+\s*/, "").replace(/\*\*/g, "").trim();
}
