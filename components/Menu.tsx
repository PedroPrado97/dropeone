"use client";
import { useEffect, useRef } from "react";
import { useBot } from "@/lib/mascote";
import Icon from "./Icon";
import { SUPORTE_URL } from "@/lib/suporte";
import type { ViewKey } from "./App";
import { t } from "@/lib/i18n";

/**
 * O MENU LATERAL — a lista de tudo que aparece nele.
 * Para colocar um serviço novo no menu: acrescente uma linha { key, label, icon } no grupo certo
 * (ou crie um grupo novo). A "key" é o endereço da tela (#key) e precisa existir em VIEWS (App.tsx).
 * Os ícones ficam em components/Icon.tsx.
 */
export type MenuItem = { key: ViewKey; label: string; icon: string };
export type MenuGroup = { title: string; items: MenuItem[] };

export const MENU: MenuGroup[] = [
  {
    title: "Dia a dia",
    items: [
      { key: "hoje", label: "Hoje", icon: "sun" },
      { key: "caixa", label: "Caixa de entrada", icon: "inbox" },
      { key: "tarefas", label: "Tarefas", icon: "check" },
      { key: "calendario", label: "Calendário", icon: "cal" },
      { key: "pets", label: "Meus Pets", icon: "paw" },
    ],
  },
  {
    title: "Organizar",
    items: [
      { key: "projetos", label: "P.A.R.A.", icon: "proj" },
      { key: "notas", label: "Notas", icon: "book" },
    ],
  },
  {
    title: "Dinheiro",
    items: [{ key: "financas", label: "Finanças", icon: "wallet" }],
  },
  {
    title: "Agentes",
    items: [
      { key: "saude", label: "Drope Fit", icon: "heart" },
      { key: "viagens", label: "Drope Travel", icon: "plane" },
      { key: "estudos", label: "Drope Class", icon: "cap" },
    ],
  },
  {
    title: "Jogos",
    items: [{ key: "pingo", label: "Pingo", icon: "grid" }],
  },
];

/** Todas as telas que estão no menu (as outras ficam acesas pelo "pai" delas, ver PARENT no App). */
export const MENU_KEYS: ViewKey[] = [...MENU.flatMap((g) => g.items.map((i) => i.key)), "conversar"];

type Props = {
  lit: ViewKey; view: ViewKey; open: boolean; close: () => void;
  isAdmin: boolean; inboxCount: number; brand: string;
};

/** No computador: coluna fixa à esquerda. No celular: gaveta que abre pelo botão ☰. */
export default function Menu({ lit, view, open, close, isAdmin, inboxCount, brand }: Props) {
  const { name: bot, fx } = useBot();
  const ref = useRef<HTMLElement>(null);
  // Gaveta aberta: Esc fecha e o foco vai para dentro dela.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    ref.current?.querySelector<HTMLElement>("a[aria-current], a")?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);

  return (
    <>
      <div className={`dmenu-veil ${open ? "on" : ""}`} onClick={close} aria-hidden="true" />
      <aside ref={ref} id="menu-lateral" className={`dmenu ${open ? "on" : ""}`} aria-label={t("Menu")}>
        <div className="dmenu-top">
          <a className="brand" href="#hoje" onClick={close}>
            <img className="logo-icon" src="/droppex-icon.png" alt="" width={34} height={34} />
            <span>{brand}</span>
          </a>
          <button className="x only-drawer" onClick={close} aria-label={t("Fechar menu")}><Icon n="x" /></button>
        </div>
        {/* Primeiro botão: conversar com o mascote (pedido do Drope, estilo "Pergunte ao Agente"). */}
        <a className="dmenu-chat" href="#conversar" onClick={close} aria-current={lit === "conversar" ? "page" : undefined}>
          <img src="/droppex-icon.png" alt="" width={30} height={30} />
          <span aria-label={fx(t("Conversar com o {b}", { b: bot }))}><small aria-hidden="true">{t("Conversar com")}</small><b aria-hidden="true">{bot}</b></span>
        </a>
        <nav className="dmenu-nav" aria-label={t("Seções")}>
          {MENU.map((g) => (
            <div className="dmenu-g" key={g.title}>
              <p>{g.title === "Dropinho" ? bot : t(g.title)}</p>
              {g.items.map((it) => (
                <a key={it.key} href={`#${it.key}`} onClick={close} aria-current={it.key === lit ? "page" : undefined}>
                  <Icon n={it.icon} /><span>{t(it.label)}</span>
                  {it.key === "caixa" && inboxCount > 0 && <b aria-label={t("{n} itens", { n: inboxCount })}>{inboxCount}</b>}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="dmenu-bot">
          <a href="#busca" onClick={close} aria-current={view === "busca" ? "page" : undefined}>
            <Icon n="search" /><span>{t("Buscar em tudo")}</span>
          </a>
          <a href={SUPORTE_URL} target="_blank" rel="noopener noreferrer" onClick={close}>
            <Icon n="whats" /><span>{t("Suporte no WhatsApp")}</span>
          </a>
          <a href="#ajustes" onClick={close} aria-current={view === "ajustes" || view === "admin" ? "page" : undefined}>
            <Icon n="gear" /><span>{isAdmin ? t("Ajustes e Admin") : t("Ajustes")}</span>
          </a>
        </div>
      </aside>
    </>
  );
}
