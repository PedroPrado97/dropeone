"use client";
import { useSyncExternalStore } from "react";

/** Nome do mascote que a pessoa escolheu no cadastro (fica na conta: user_metadata.bot_name). Padrão: "Dropinho". */
export const DEFAULT_BOT = "Dropinho";
let current = DEFAULT_BOT;
let gender: BotGender = "m";
const subs = new Set<() => void>();

export { guessGender, isGender, genderOf, type BotGender } from "./genero";
import { genderOf, type BotGender } from "./genero";

/** Ajusta um texto pronto (que fala "o Dropinho", "seu parceiro"…) para mascote menina. Em pt e es. */
export function genderize(text: string, g: BotGender, name = current) {
  if (g === "m") return text;
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const N = `(${esc}|Dropinho)`;
  return text
    .replace(new RegExp(`\\b([Oo]) ${N}\\b`, "g"), (_m, o, n) => `${o === "O" ? "A" : "a"} ${n}`)
    .replace(new RegExp(`\\b([Dd])o ${N}\\b`, "g"), (_m, d, n) => `${d}a ${n}`)
    .replace(new RegExp(`\\b([Nn])o ${N}\\b`, "g"), (_m, d, n) => `${d}a ${n}`)
    .replace(new RegExp(`\\b([Aa])o ${N}\\b`, "g"), (_m, a, n) => `${a === "A" ? "À" : "à"} ${n}`)
    .replace(new RegExp(`\\b([Pp])ro ${N}\\b`, "g"), (_m, p, n) => `${p}ra ${n}`)
    .replace(new RegExp(`\\b([Pp])elo ${N}\\b`, "g"), (_m, p, n) => `${p}ela ${n}`)
    .replace(new RegExp(`${N} Financeiro\\b`, "g"), "$1 Financeira")
    .replace(new RegExp(`${N} Financiero\\b`, "g"), "$1 Financiera")
    .replace(/\bseu parceiro\b/g, "sua parceira").replace(/\bSeu parceiro\b/g, "Sua parceira")
    .replace(/\bo mascote\b/g, "a mascote")
    .replace(/\bo robô/g, "a robô")
    .replace(/\btu compañero\b/g, "tu compañera")
    .replace(/\bele vira\b/g, "ela vira").replace(/\bEle vai\b/g, "Ela vai")
    .replace(/\bmetade organizador\b/g, "metade organizadora")
    .replace(/\bvolto turbinado\b/g, "volto turbinada");
}

export const cleanBotName = (s: unknown) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, 20) : "");
export function setBotName(n: unknown, saved?: unknown) {
  const v = cleanBotName(n) || DEFAULT_BOT;
  const g = genderOf(v, saved);
  if (v === current && g === gender) return;
  current = v; gender = g; snap = { name: v, g }; subs.forEach((f) => f());
}
let snap: { name: string; g: BotGender } = { name: current, g: gender };
const DEFAULT_SNAP = { name: DEFAULT_BOT, g: "m" as BotGender };
/** Gênero atual do mascote. */
export const botGender = () => gender;
/** Nome + gênero dentro de um componente; fx() ajusta "o/a", "parceiro/parceira", "Financeiro/Financeira". */
export function useBot() {
  const s = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => snap, () => DEFAULT_SNAP);
  return { name: s.name, g: s.g, fx: (t: string) => genderize(t, s.g, s.name) };
}
/** Nome atual (para textos montados fora de componentes). */
export const botName = () => current;
/** Troca "Dropinho" pelo nome escolhido num texto pronto. */
export const withBot = (t: string) => genderize(current === DEFAULT_BOT ? t : t.replace(/Dropinho/g, current), gender);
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
