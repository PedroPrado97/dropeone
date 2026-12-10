"use client";
import { useSyncExternalStore } from "react";

/** Nome do mascote que a pessoa escolheu no cadastro (fica na conta: user_metadata.bot_name). Padrão: "Dropinho". */
export const DEFAULT_BOT = "Dropinho";
let current = DEFAULT_BOT;
const subs = new Set<() => void>();

export const cleanBotName = (s: unknown) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, 20) : "");
export function setBotName(n: unknown) {
  const v = cleanBotName(n) || DEFAULT_BOT;
  if (v === current) return;
  current = v; subs.forEach((f) => f());
}
/** Nome atual (para textos montados fora de componentes). */
export const botName = () => current;
/** Troca "Dropinho" pelo nome escolhido num texto pronto. */
export const withBot = (t: string) => (current === DEFAULT_BOT ? t : t.replace(/Dropinho/g, current));
/** Nome atual dentro de um componente (atualiza a tela quando muda). */
export function useBotName() {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => current, () => DEFAULT_BOT);
}

/** Idade completa a partir de AAAA-MM-DD. */
export function ageFrom(iso: string | null | undefined, today = new Date()) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ""); if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  let a = today.getFullYear() - y;
  if (today.getMonth() + 1 < mo || (today.getMonth() + 1 === mo && today.getDate() < d)) a--;
  return a >= 0 && a < 130 ? a : null;
}
