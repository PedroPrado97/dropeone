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
import Agente, { AgentesHub } from "./Agentes";
import Aceite, { acceptedTerms } from "./Aceite";
import Cadastro, { signedUp } from "./Cadastro";
import Renovar, { querRenovar, vencido } from "./Renovar";
import { setBotName } from "@/lib/mascote";
import { lang, setLang, t } from "@/lib/i18n";
import { useLang } from "@/lib/useLang";
import Pingo from "./Pingo";
import Pets from "./Pets";
import Menu from "./Menu";
import { Hoje, Tarefas, Caixa, Para, Notas, Agenda, Revisao, Ajustes } from "./Views";

/** Todas as telas (endereços #...). O que aparece no menu lateral fica em MENU (components/Menu.tsx). */
export const VIEWS = [
  ["hoje", "Hoje"], ["caixa", "Caixa"], ["tarefas", "Tarefas"], ["projetos", "P.A.R.A."],
  ["notas", "Notas"], ["calendario", "Calendário"], ["financas", "Finanças"],
  ["agenda", "Agenda"], ["revisao", "Revisão"], ["ajustes", "Ajustes"], ["admin", "Admin"], ["busca", "Busca"], ["tutorial", "Tutorial"], ["conversar", "Conversar"], ["pingo", "Pingo"], ["pets", "Meus Pets"],
  ["agentes", "Agentes"], ["saude", "Drope Fit"], ["viagens", "Drope Travel"], ["estudos", "Drope Class"],
] as const;
export type ViewKey = (typeof VIEWS)[number][0];
/** Telas fora do menu: qual aba do menu fica acesa quando você está nelas. */
const PARENT: Partial<Record<ViewKey, ViewKey>> = { agenda: "calendario", revisao: "hoje", tutorial: "hoje" };

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [renovar, setRenovar] = useState(false);
  useEffect(() => { setRenovar(querRenovar()); }, []);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  // Nome do mascote escolhido no cadastro vale para o site todo.
  useEffect(() => { setBotName(session?.user.user_metadata?.bot_name); }, [session]);
  // Idioma escolhido em Ajustes (fica na conta) vale em qualquer aparelho.
  useEffect(() => {
    if (!session) return;
    const saved = session.user.user_metadata?.lang;
    if (saved) setLang(saved);
    // Escolheu o idioma na tela de entrar e ainda não tem na conta: guarda (a IA responde nele).
    else if (lang() !== "pt") supabase.auth.updateUser({ data: { lang: lang() } });
  }, [session]);
  useLang(); // troca de idioma refaz a tela toda
  if (session === undefined) return <Loading />;
  if (!session) return <Login />;
  if (!acceptedTerms(session)) return <Aceite again={!!session.user.user_metadata?.terms_version} onDone={() => supabase.auth.refreshSession()} />;
  if (!signedUp(session)) return <Cadastro session={session} onDone={() => supabase.auth.refreshSession()} />;
  // Plano vencido: acesso pausado (os dados continuam guardados). Link do e-mail (?renovar=1) abre a mesma tela.
  if (vencido(session) || renovar) return <Renovar session={session} onClose={() => { setRenovar(false); history.replaceState(null, "", "/"); }} />;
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
  const [view, setView] = useState<ViewKey>("hoje");
  const [q, setQ] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const searchRef = useRef<HTMLInputElement>(null);

  // Hash routing: #tarefas, #notas, ...
  useEffect(() => {
    const read = () => {
      const h = location.hash.slice(1) as ViewKey;
      setView(VIEWS.some(([k]) => k === h) ? h : "hoje"); // "admin" sem permissão cai em Hoje abaixo
      if (h !== "busca") setQ(""); // a busca vale só na tela de busca
      setMenuOpen(false);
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
  const brand = "Drope One";
  useEffect(() => { document.title = brand; }, [brand]);

  const go = (v: ViewKey) => { location.hash = v; };
  const props = { store, say, go, q, setQ, session, isAdmin };
  const lit = PARENT[view] ?? view;
  const firstName = store.data.profile?.display_name?.split(" ")[0] || "";
  const inboxCount = store.data.inbox.length;

  return (
    <>
      <Menu lit={lit} view={view} open={menuOpen} close={closeMenu} isAdmin={isAdmin} inboxCount={inboxCount} brand={brand}
        search={(
          <label className="search">
            <Icon n="search" />
            <input ref={searchRef} value={q} placeholder={t("Buscar em tudo")} aria-label={t("Buscar")}
              onChange={(e) => { setQ(e.target.value); if (view !== "busca" && e.target.value.trim()) go("busca"); }} />
            <span className="k">/</span>
          </label>
        )} />
      {/* Barra do topo: só no celular/tablet (no computador o menu lateral faz esse papel). */}
      <header>
        <button className="hbtn" onClick={() => setMenuOpen(true)} aria-label={t("Abrir menu")} aria-expanded={menuOpen} aria-controls="menu-lateral">
          <Icon n="menu" />{inboxCount > 0 && <i className="dot" aria-hidden="true" />}
        </button>
        <a className="brand" href="#hoje">
          <img className="logo-icon" src="/droppex-icon.png" alt="" width={30} height={30} />
          <span>{brand}</span>
        </a>
        <a className="hbtn" href="#busca" aria-label={t("Buscar em tudo")} aria-current={view === "busca" ? "page" : undefined}><Icon n="search" /></a>
        <a className="hbtn" href="#ajustes" aria-label={isAdmin ? t("Ajustes e Admin") : t("Ajustes")} aria-current={view === "ajustes" || view === "admin" ? "page" : undefined}><Icon n="gear" /></a>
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
            {view === "calendario" && <Calendario say={say} city={store.data.profile?.city ?? null} setCity={(c) => store.saveProfile({ city: c })} />}
            {view === "financas" && <Financas say={say} q="" name={firstName} persona={store.data.profile?.persona ?? null} />}
            {view === "pingo" && <Pingo session={session} say={say} />}
            {view === "pets" && <Pets say={say} name={firstName} />}
            {view === "revisao" && <Revisao {...props} />}
            {view === "ajustes" && <Ajustes {...props} />}
            {view === "agentes" && <AgentesHub />}
            {(view === "saude" || view === "viagens" || view === "estudos") && <Agente key={view} kind={view} store={store} say={say} />}
            {view === "admin" && (isAdmin ? <Admin say={say} /> : <Hoje {...props} />)}
          </>
        )}
        <footer className="foot"><a href="/termos">{t("Termos de Uso")}</a><a href="/privacidade">{t("Privacidade")}</a></footer>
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
    <div className="pal subtabs" role="tablist" aria-label={t("Calendário")}>
      <a role="tab" aria-selected={view === "calendario"} className={`chip ${view === "calendario" ? "on" : ""}`} href="#calendario">{t("Planejamento do ano")}</a>
      <a role="tab" aria-selected={view === "agenda"} className={`chip ${view === "agenda" ? "on" : ""}`} href="#agenda">{t("Compromissos")}</a>
    </div>
  );
}

/** Enquanto carrega: só o ícone do Dropinho respirando, sem texto. */
function Loading() {
  return <div className="loading" role="status" aria-label={t("Carregando")}><img className="breathe" src="/droppex-icon.png" alt="" width={64} height={64} /></div>;
}
