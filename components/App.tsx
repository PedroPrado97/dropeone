"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { useData } from "@/lib/useData";
import Icon from "./Icon";
import Login from "./Login";
import Financas from "./Financas";
import Calendario from "./Calendario";
import Admin from "./Admin";
import Busca from "./Busca";
import Boasvindas from "./Boasvindas";
import Aceite, { acceptedTerms } from "./Aceite";
import { Hoje, Tarefas, Caixa, Para, Notas, Agenda, Revisao, Ajustes } from "./Views";

/** Todas as telas (endereços #...). Só as de NAV aparecem no menu; o resto abre por botões. */
export const VIEWS = [
  ["hoje", "Hoje"], ["caixa", "Caixa"], ["tarefas", "Tarefas"], ["projetos", "Projetos"],
  ["notas", "Notas"], ["calendario", "Calendário"], ["financas", "Finanças"],
  ["agenda", "Agenda"], ["revisao", "Revisão"], ["ajustes", "Ajustes"], ["admin", "Admin"], ["busca", "Busca"], ["tutorial", "Tutorial"], ["conversar", "Conversar"],
] as const;
export type ViewKey = (typeof VIEWS)[number][0];
const NAV: ViewKey[] = ["hoje", "caixa", "tarefas", "projetos", "notas", "calendario", "financas"];
/** Telas fora do menu: qual aba do menu fica acesa quando você está nelas. */
const PARENT: Partial<Record<ViewKey, ViewKey>> = { agenda: "calendario", revisao: "hoje", conversar: "hoje", tutorial: "hoje" };

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (session === undefined) return <Loading />;
  if (!session) return <Login />;
  if (!acceptedTerms(session)) return <Aceite again={!!session.user.user_metadata?.terms_version} onDone={() => supabase.auth.refreshSession()} />;
  return <Shell session={session} />;
}

function Shell({ session }: { session: Session }) {
  const [toast, setToast] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const say = useCallback((m: string) => {
    setToast(m); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(""), 3000);
  }, []);
  const store = useData(session.user.id, say);
  // Aba Admin só para o dono. Lê do servidor (getUser) para não depender de um login antigo.
  const [isAdmin, setIsAdmin] = useState(session.user.app_metadata?.role === "admin");
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => { if (data.user) setIsAdmin(data.user.app_metadata?.role === "admin"); });
  }, []);
  const views = VIEWS.filter(([k]) => NAV.includes(k));
  const [view, setView] = useState<ViewKey>("hoje");
  const [q, setQ] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  // Hash routing: #tarefas, #notas, ...
  useEffect(() => {
    const read = () => {
      const h = location.hash.slice(1) as ViewKey;
      setView(VIEWS.some(([k]) => k === h) ? h : "hoje"); // "admin" sem permissão cai em Hoje abaixo
      if (h !== "busca") setQ(""); // a busca vale só na tela de busca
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

  const theme = store.data.profile?.palette === "dark" ? "dark" : "light";
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  const brand = "DROPPEX";
  useEffect(() => { document.title = brand; }, [brand]);

  const go = (v: ViewKey) => { location.hash = v; };
  const props = { store, say, go, q, setQ, session, isAdmin };
  const lit = PARENT[view] ?? view;
  const firstName = store.data.profile?.display_name?.split(" ")[0] || "";
  const inboxCount = store.data.inbox.length;

  return (
    <>
      <header>
        <a className="brand" href="#hoje" style={{ textDecoration: "none", color: "inherit" }}>
          <img className="logo-icon" src="/droppex-icon.png" alt="" width={34} height={34} />
          <span>{brand}</span>
        </a>
        <nav aria-label="Seções">
          {views.map(([k, n]) => (
            <a key={k} href={`#${k}`} aria-current={k === lit ? "page" : undefined}>
              {n}{k === "caixa" && inboxCount > 0 && <b>{inboxCount}</b>}
            </a>
          ))}
        </nav>
        <label className="search">
          <Icon n="search" />
          <input ref={searchRef} value={q} placeholder="Buscar em tudo" aria-label="Buscar"
            onChange={(e) => { setQ(e.target.value); if (view !== "busca" && e.target.value.trim()) go("busca"); }} />
          <span className="k">/</span>
        </label>
        <a className="hbtn only-phone" href="#busca" aria-label="Buscar em tudo" aria-current={view === "busca" ? "page" : undefined}><Icon n="search" /></a>
        <a className="hbtn" href="#ajustes" aria-label={isAdmin ? "Ajustes e Admin" : "Ajustes"} title="Ajustes" aria-current={view === "ajustes" || view === "admin" ? "page" : undefined}><Icon n="gear" /></a>
      </header>
      <main>
        {store.loading ? <Loading /> : (
          <>
            {(view === "hoje" || view === "tutorial" || view === "conversar") && <Hoje {...props} />}
            {view === "busca" && <Busca {...props} />}
            {view === "tarefas" && <Tarefas {...props} />}
            {view === "caixa" && <Caixa {...props} />}
            {view === "projetos" && <Para {...props} />}
            {view === "notas" && <Notas {...props} />}
            {(view === "agenda" || view === "calendario") && <CalTabs view={view} />}
            {view === "agenda" && <Agenda {...props} />}
            {view === "calendario" && <Calendario say={say} />}
            {view === "financas" && <Financas say={say} q="" name={firstName} persona={store.data.profile?.persona ?? null} />}
            {view === "revisao" && <Revisao {...props} />}
            {view === "ajustes" && <Ajustes {...props} />}
            {view === "admin" && (isAdmin ? <Admin say={say} /> : <Hoje {...props} />)}
          </>
        )}
        <footer className="foot"><a href="/termos">Termos de Uso</a><a href="/privacidade">Privacidade</a></footer>
      </main>
      {!store.loading && view === "conversar" && store.data.profile?.welcomed !== false && <Boasvindas store={store} chat close={() => history.length > 1 ? history.back() : go("hoje")} />}
      {!store.loading && (store.data.profile?.welcomed === false || view === "tutorial") && (
        <Boasvindas store={store} onlyTour={store.data.profile?.welcomed !== false} close={() => { if (view === "tutorial") go("hoje"); }} />
      )}
      <div id="toast" role="status" className={toast ? "on" : ""}>{toast}</div>
    </>
  );
}

/** Agenda (compromissos com hora) e Calendário (planejamento do ano) moram na mesma aba. */
function CalTabs({ view }: { view: ViewKey }) {
  return (
    <div className="pal subtabs" role="tablist" aria-label="Calendário">
      <a role="tab" aria-selected={view === "calendario"} className={`chip ${view === "calendario" ? "on" : ""}`} href="#calendario">Planejamento do ano</a>
      <a role="tab" aria-selected={view === "agenda"} className={`chip ${view === "agenda" ? "on" : ""}`} href="#agenda">Compromissos</a>
    </div>
  );
}

/** Enquanto carrega: só o ícone do Dropinho respirando, sem texto. */
function Loading() {
  return <div className="loading" role="status" aria-label="Carregando"><img className="breathe" src="/droppex-icon.png" alt="" width={64} height={64} /></div>;
}
