/**
 * Meus Pets: tipos, listas (espécies, cuidados, gastos, saúde) e contas do painel.
 * Funções puras (sem React/Supabase), testáveis com Node.
 */
import { addDays, brYmd, occurrences, type RepeatKind, type RoutineLike } from "./petsched";

export type Sex = "macho" | "femea";
export type Pet = {
  id: string; name: string; species: string; species_other: string | null; breed: string | null; sex: Sex | null;
  birth: string | null; birth_approx: boolean; weight: number | null; notes: string | null; photo_path: string | null;
  vet_name: string | null; vet_phone: string | null; created_at: string; photo_url?: string;
};
export type Routine = RoutineLike & { notes: string | null; created_at: string; repeat: RepeatKind };
export type PetLog = { id: string; routine_id: string; pet_id: string; due_at: string; status: "done" | "skipped" | "snoozed"; snooze_until: string | null; done_at: string };
export type Health = { id: string; pet_id: string; kind: string; title: string; date: string | null; next_date: string | null; weight: number | null; notes: string | null; created_at: string };
export type PetTx = { id: string; amount: number; description: string; date: string; pet_id: string | null; pet_cat: string | null; created_at: string; kind: string; source?: string | null };
export type PetRec = { id: string; name: string; amount: number; day: number; pet_id: string | null; pet_cat: string | null; active: boolean; start_ym?: string | null };

export const SPECIES: [string, string, string][] = [
  ["cachorro", "Cachorro", "🐶"], ["gato", "Gato", "🐱"], ["passaro", "Pássaro", "🐦"], ["peixe", "Peixe", "🐟"],
  ["tartaruga", "Tartaruga", "🐢"], ["coelho", "Coelho", "🐰"], ["hamster", "Hamster", "🐹"], ["reptil", "Réptil", "🦎"], ["outro", "Outros", "🐾"],
];
export const speciesLabel = (p: Pick<Pet, "species" | "species_other">) =>
  p.species === "outro" ? (p.species_other?.trim() || "Outro") : SPECIES.find((s) => s[0] === p.species)?.[1] ?? p.species;
export const speciesEmoji = (s: string) => SPECIES.find((x) => x[0] === s)?.[2] ?? "🐾";

/** Categorias de cuidados: [chave, nome, emoji, título sugerido]. */
export const CARE: [string, string, string, string][] = [
  ["alimentacao", "Alimentação", "🍖", "Refeição"], ["agua", "Troca de água", "💧", "Trocar a água"], ["passeio", "Passeio", "🦮", "Passeio"],
  ["medicamento", "Medicamentos", "💊", "Remédio"], ["banho", "Banho e tosa", "🛁", "Banho e tosa"], ["limpeza", "Limpeza do ambiente", "🧹", "Limpar o cantinho"],
  ["vacina", "Vacinação", "💉", "Vacina"], ["vermifugo", "Vermifugação", "🪱", "Vermífugo"], ["antipulgas", "Antipulgas", "🛡️", "Antipulgas"],
  ["consulta", "Consulta veterinária", "🩺", "Consulta no veterinário"], ["outro", "Atividade personalizada", "⭐", ""],
];
export const careOf = (k: string) => CARE.find((c) => c[0] === k) ?? CARE[CARE.length - 1];

/** Categorias de gastos com pets. No módulo de Finanças todas ficam na categoria "Pets". */
export const PET_COSTS: [string, string][] = [
  ["alimentacao", "Alimentação"], ["veterinario", "Veterinário"], ["medicamentos", "Medicamentos"], ["vacinas", "Vacinas"],
  ["banho", "Banho e tosa"], ["acessorios", "Acessórios"], ["higiene", "Higiene"], ["plano", "Plano de saúde animal"], ["outros", "Outros"],
];
export const costLabel = (k: string | null) => PET_COSTS.find((c) => c[0] === k)?.[1] ?? "Outros";

/** Registros da carteira de saúde. */
export const HEALTH: [string, string, string][] = [
  ["vacina", "Vacina", "💉"], ["consulta", "Consulta", "🩺"], ["medicamento", "Medicamento", "💊"], ["vermifugo", "Vermífugo", "🪱"],
  ["antipulgas", "Antipulgas", "🛡️"], ["exame", "Exame", "🔬"], ["alergia", "Alergia", "⚠️"], ["peso", "Peso", "⚖️"], ["obs", "Observação", "📝"],
];
export const healthOf = (k: string) => HEALTH.find((h) => h[0] === k) ?? HEALTH[HEALTH.length - 1];

export const REPEAT: [RepeatKind, string][] = [["once", "Uma vez"], ["daily", "Todo dia"], ["weekly", "Toda semana"], ["monthly", "Todo mês"], ["every", "A cada X dias"]];
export const WEEK = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/** "3 anos", "~2 anos", "5 meses", "recém-nascido". */
export function ageLabel(p: Pick<Pet, "birth" | "birth_approx">, now = new Date()) {
  if (!p.birth) return "";
  const [y, m, d] = p.birth.split("-").map(Number);
  let months = (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m) - (now.getDate() < d ? 1 : 0);
  if (months < 0) return "";
  const t = p.birth_approx ? "~" : "";
  if (months < 1) return "recém-nascido";
  if (months < 12) return `${t}${months} ${months === 1 ? "mês" : "meses"}`;
  const yrs = Math.floor(months / 12);
  months %= 12;
  return `${t}${yrs} ${yrs === 1 ? "ano" : "anos"}${!p.birth_approx && months && yrs < 3 ? ` e ${months} ${months === 1 ? "mês" : "meses"}` : ""}`;
}
/** Idade aproximada em anos → data de nascimento estimada. */
export function birthFromAge(years: number, now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), 1);
  d.setMonth(d.getMonth() - Math.round(years * 12));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

/** Como o cuidado se repete, em palavras. */
export function repeatLabel(r: Pick<Routine, "repeat" | "weekdays" | "every_days" | "start_date" | "times">) {
  const t = (r.times?.length ? r.times : ["09:00"]).join(", ");
  const [, , d] = r.start_date.split("-");
  switch (r.repeat) {
    case "once": return `${r.start_date.split("-").reverse().join("/")} às ${t}`;
    case "daily": return `Todo dia às ${t}`;
    case "weekly": return `${(r.weekdays?.length ? [...r.weekdays].sort() : []).map((w) => WEEK[w]).join(", ") || "Toda semana"} às ${t}`;
    case "monthly": return `Todo dia ${Number(d)} do mês às ${t}`;
    case "every": return `A cada ${r.every_days ?? 1} dias às ${t}`;
  }
}

export type Slot = { r: Routine; at: Date; ymd: string; key: string; log: PetLog | null; state: "done" | "skipped" | "snoozed" | "late" | "todo" };
/** Cuidados de um intervalo de dias, com o que já foi feito. */
export function agenda(rs: Routine[], logs: PetLog[], from: string, to: string, now = new Date()): Slot[] {
  const byKey = new Map(logs.map((l) => [`${l.routine_id}|${new Date(l.due_at).getTime()}`, l]));
  return occurrences(rs, from, to).map(({ r, at, ymd }) => {
    const key = `${r.id}|${at.getTime()}`, log = byKey.get(key) ?? null;
    const state: Slot["state"] = log ? log.status : at.getTime() < now.getTime() - 30 * 60_000 ? "late" : "todo";
    return { r, at, ymd, key, log, state };
  });
}
export const todayYmd = (now = new Date()) => brYmd(now);
export const hm = (d: Date) => d.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });

/** Próximas vacinas, doses e consultas: da carteira de saúde (próxima data) e das rotinas. */
export function upcomingHealth(health: Health[], rs: Routine[], now = new Date(), days = 60) {
  const today = brYmd(now), lim = addDays(today, days);
  const a = health.filter((h) => h.next_date && h.next_date >= today && h.next_date <= lim)
    .map((h) => ({ pet_id: h.pet_id, date: h.next_date!, label: `${healthOf(h.kind)[2]} ${h.title}`, from: "saude" as const }));
  const b = occurrences(rs.filter((r) => ["vacina", "consulta", "vermifugo", "antipulgas"].includes(r.category)), today, lim)
    .map(({ r, ymd }) => ({ pet_id: r.pet_id, date: ymd, label: `${careOf(r.category)[2]} ${r.title}`, from: "rotina" as const }));
  const seen = new Set<string>();
  return [...a, ...b].sort((x, y) => x.date.localeCompare(y.date)).filter((x) => { const k = `${x.pet_id}|${x.date}|${x.label}`; if (seen.has(k)) return false; seen.add(k); return true; });
}

/** Gastos do mês: total, por pet e por categoria. Só gastos já feitos (até hoje). */
export function spend(txs: PetTx[], ym: string, today: string) {
  const month = txs.filter((t) => t.kind === "expense" && t.date.startsWith(ym) && t.date <= today);
  const sum = (l: PetTx[]) => Math.round(l.reduce((s, t) => s + Number(t.amount), 0) * 100) / 100;
  const group = (f: (t: PetTx) => string) => {
    const m = new Map<string, number>();
    for (const t of month) m.set(f(t), Math.round(((m.get(f(t)) ?? 0) + Number(t.amount)) * 100) / 100);
    return [...m].sort((a, b) => b[1] - a[1]);
  };
  return { total: sum(month), byPet: group((t) => t.pet_id ?? ""), byCat: group((t) => t.pet_cat ?? "outros"), count: month.length };
}
/** Gastos que se repetem todo mês (previsão), por mês. */
export const monthlyForecast = (rec: PetRec[], petId?: string) =>
  Math.round(rec.filter((r) => r.active && (!petId || r.pet_id === petId)).reduce((s, r) => s + Number(r.amount), 0) * 100) / 100;

/** Acha o pet pelo nome (sem acento/maiúscula). Um pet só e nome vazio = ele. */
export function findPet<T extends { name: string }>(pets: T[], name?: string | null) {
  const n = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  if (!name?.trim()) return pets.length === 1 ? pets[0] : null;
  const q = n(name);
  return pets.find((p) => n(p.name) === q) ?? pets.find((p) => n(p.name).startsWith(q) || q.startsWith(n(p.name))) ?? null;
}
