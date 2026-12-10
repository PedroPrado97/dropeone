import EN from "./i18n/en";
import ES from "./i18n/es";

/**
 * IDIOMAS do Drope One: português (padrão), inglês e espanhol.
 * Como funciona: todo texto da tela passa por t("texto em português"). Se o idioma escolhido for inglês ou espanhol,
 * t() procura a tradução em lib/i18n/en.ts ou lib/i18n/es.ts. Se ainda não tiver tradução, mostra o português
 * (assim nada quebra enquanto uma tela não foi traduzida).
 * Partes que mudam ficam entre chaves: t("Olá, {n}!", { n: nome }).
 * A escolha fica na conta (auth user_metadata.lang) e também no aparelho (localStorage), para a tela de entrar.
 */
export type Lang = "pt" | "en" | "es";
export const LANGS: { id: Lang; label: string; flag: string; locale: string }[] = [
  { id: "pt", label: "Português", flag: "🇧🇷", locale: "pt-BR" },
  { id: "en", label: "English", flag: "🇺🇸", locale: "en-US" },
  { id: "es", label: "Español", flag: "🇪🇸", locale: "es-ES" },
];
const DICTS: Record<Lang, Record<string, string> | null> = { pt: null, en: EN, es: ES };
const KEY = "drope-lang";

export const isLang = (v: unknown): v is Lang => v === "pt" || v === "en" || v === "es";
// Começa em português (igual ao que o servidor desenha) e só depois lê o aparelho (initLang), para não dar conflito na tela.
let current: Lang = "pt";
let inited = false;
/** Lê o idioma guardado neste aparelho (chamado pelo useLang depois que a página abre). */
export function initLang() {
  if (inited || typeof window === "undefined") return;
  inited = true;
  try { const s = localStorage.getItem(KEY); if (isLang(s)) setLang(s); } catch { /* modo privado */ }
}
const subs = new Set<() => void>();

/** Idioma atual (para textos montados fora de componentes). */
export const lang = () => current;
/** Código de região para datas e números (pt-BR, en-US, es-ES). */
export const locale = () => LANGS.find((l) => l.id === current)!.locale;

/** Troca o idioma da tela na hora (não salva na conta; ver saveLang em Ajustes). */
export function setLang(l: unknown) {
  if (!isLang(l)) return;
  inited = true;
  try { localStorage.setItem(KEY, l); } catch { /* modo privado */ }
  if (typeof document !== "undefined") document.documentElement.lang = LANGS.find((x) => x.id === l)!.locale;
  if (l === current) return;
  current = l; subs.forEach((f) => f());
}

/** Para o hook useLang (lib/useLang.ts): avisa quando o idioma muda. */
export function subscribeLang(f: () => void) { subs.add(f); return () => { subs.delete(f); }; }

/** Traduz um texto escrito em português. Ex.: t("Salvar") ou t("Olá, {n}!", { n: "Ana" }). */
export function t(pt: string, vars?: Record<string, string | number>) {
  const d = DICTS[current];
  let s = (d && d[pt]) || pt;
  if (vars) for (const k in vars) s = s.split(`{${k}}`).join(String(vars[k]));
  return s;
}

/** Escolhe entre singular e plural: tn(n, "{n} tarefa", "{n} tarefas"). */
export const tn = (n: number, one: string, many: string, vars?: Record<string, string | number>) =>
  t(n === 1 ? one : many, { n, ...vars });
