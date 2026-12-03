"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { useData } from "@/lib/useData";
import Icon from "./Icon";
import Login from "./Login";
import { Hoje, Tarefas, Caixa, Para, Notas, Agenda, Revisao, Ajustes } from "./Views";

export const VIEWS = [
  ["hoje", "Hoje"], ["tarefas", "Tarefas"], ["caixa", "Caixa"], ["projetos", "PARA"],
  ["notas", "Notas"], ["agenda", "Agenda"], ["revisao", "Revisão"], ["ajustes", "Ajustes"],
] as const;
export type ViewKey = (typeof VIEWS)[number][0];

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (session === undefined) return <div className="loading">Carregando…</div>;
  if (!session) return <Login />;
  return <Shell session={session} />;
}

function Shell({ session }: { session: Session }) {
  const [toast, setToast] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const say = useCallback((m: string) => {
    setToast(m); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(""), 3000);
  }, []);
  const store = useData(session.user.id, say);
  const [view, setView] = useState<ViewKey>("hoje");
  const [q, setQ] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  // Hash routing: #tarefas, #notas, ...
  useEffect(() => {
    const read = () => {
      const h = location.hash.slice(1) as ViewKey;
      setView(VIEWS.some(([k]) => k === h) ? h : "hoje");
      window.scrollTo(0, 0);
    };
    read(); window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = (e.target as HTMLElement).tagName;
      if (e.key === "/" && t !== "INPUT" && t !== "TEXTAREA") { e.preventDefault(); searchRef.current?.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const theme = store.data.profile?.palette === "light" ? "light" : "dark";
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  const brand = store.data.profile?.brand || "Sinapse";
  useEffect(() => { document.title = brand; }, [brand]);

  /** Sends one item to the matching Notion database through our server route. */
  const sendToNotion = useCallback(async (kind: "task" | "note" | "inbox" | "event", title: string, extra?: Record<string, unknown>) => {
    const { data } = await supabase.auth.getSession();
    const r = await fetch("/api/notion", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token}` },
      body: JSON.stringify({ kind, title, ...extra }),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok) say("Enviado para o Notion");
    else say(j.error || "Não consegui enviar para o Notion");
    return r.ok;
  }, [say]);

  const go = (v: ViewKey) => { location.hash = v; };
  const props = { store, say, go, q, sendToNotion, session };
  const inboxCount = store.data.inbox.length;

  return (
    <>
      <header>
        <a className="brand" href="#hoje" style={{ textDecoration: "none", color: "inherit" }}>
          <span className="logo"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2"><circle cx="12" cy="12" r="3" /><circle cx="12" cy="12" r="8" strokeDasharray="3 3" /></svg></span>
          <span>{brand}</span>
        </a>
        <nav aria-label="Seções">
          {VIEWS.map(([k, n]) => (
            <a key={k} href={`#${k}`} aria-current={k === view ? "page" : undefined}>
              {n}{k === "caixa" && inboxCount > 0 && <b>{inboxCount}</b>}
            </a>
          ))}
        </nav>
        <label className="search">
          <Icon n="search" />
          <input ref={searchRef} value={q} placeholder="Buscar em tudo" aria-label="Buscar"
            onChange={(e) => { setQ(e.target.value); if (!["tarefas", "notas", "caixa"].includes(view)) go("tarefas"); }} />
          <span className="k">/</span>
        </label>
      </header>
      <main>
        {store.loading ? <div className="loading">Abrindo seu segundo cérebro…</div> : (
          <>
            {view === "hoje" && <Hoje {...props} />}
            {view === "tarefas" && <Tarefas {...props} />}
            {view === "caixa" && <Caixa {...props} />}
            {view === "projetos" && <Para {...props} />}
            {view === "notas" && <Notas {...props} />}
            {view === "agenda" && <Agenda {...props} />}
            {view === "revisao" && <Revisao {...props} />}
            {view === "ajustes" && <Ajustes {...props} />}
          </>
        )}
      </main>
      <div id="toast" role="status" className={toast ? "on" : ""}>{toast}</div>
    </>
  );
}
