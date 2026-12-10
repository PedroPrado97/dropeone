/** CÓPIA de lib/petsched.ts (a função do Supabase não enxerga a pasta lib). Mudou lá? Copie para cá.
 *
 * Meus Pets: quando cada cuidado acontece. Funções puras, sem imports, porque a MESMA lógica roda
 * no site e na função "lembretes" do Supabase (lá existe uma cópia: supabase/functions/lembretes/petsched.ts).
 * Os horários são de Brasília (UTC-3, sem horário de verão desde 2019).
 */
export type RepeatKind = "once" | "daily" | "weekly" | "monthly" | "every";
export type RoutineLike = {
  id: string; pet_id: string; category: string; title: string; start_date: string; times: string[];
  repeat: RepeatKind; weekdays: number[]; every_days: number | null; notify: boolean; active: boolean;
};

export const OFFSET = "-03:00";
const pad = (n: number) => String(n).padStart(2, "0");
/** "AAAA-MM-DD" de uma data, no fuso de Brasília. */
export function brYmd(d: Date) {
  const b = new Date(d.getTime() - 3 * 3600_000);
  return `${b.getUTCFullYear()}-${pad(b.getUTCMonth() + 1)}-${pad(b.getUTCDate())}`;
}
/** Dia + hora de Brasília → instante. */
export const brAt = (ymd: string, hm: string) => new Date(`${ymd}T${hm}:00${OFFSET}`);
export const addDays = (ymd: string, n: number) => {
  const [y, m, d] = ymd.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
};
const dayNum = (ymd: string) => { const [y, m, d] = ymd.split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400_000); };
/** 0 = domingo … 6 = sábado. */
export const weekday = (ymd: string) => { const [y, m, d] = ymd.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Os horários válidos (HH:MM), em ordem e sem repetir. */
export function cleanTimes(times: string[] | null | undefined) {
  const ok = (times ?? []).map((t) => t.trim().slice(0, 5)).filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t));
  return [...new Set(ok)].sort();
}

/** Esse cuidado acontece nesse dia? */
export function happensOn(r: RoutineLike, ymd: string) {
  if (!r.active || ymd < r.start_date) return false;
  switch (r.repeat) {
    case "once": return ymd === r.start_date;
    case "daily": return true;
    case "weekly": return (r.weekdays?.length ? r.weekdays : [weekday(r.start_date)]).includes(weekday(ymd));
    case "monthly": {
      const [y, m, d] = ymd.split("-").map(Number);
      const want = Number(r.start_date.slice(8, 10));
      return d === Math.min(want, lastDay(y, m));
    }
    case "every": return (dayNum(ymd) - dayNum(r.start_date)) % Math.max(1, r.every_days ?? 1) === 0;
  }
  return false;
}

/** Instantes (horários) desse cuidado nesse dia. */
export function timesOn(r: RoutineLike, ymd: string): Date[] {
  if (!happensOn(r, ymd)) return [];
  const t = cleanTimes(r.times);
  return (t.length ? t : ["09:00"]).map((h) => brAt(ymd, h));
}

/** Todas as ocorrências entre dois dias (inclusive), em ordem de horário. */
export function occurrences<R extends RoutineLike>(rs: R[], fromYmd: string, toYmd: string) {
  const out: { r: R; at: Date; ymd: string }[] = [];
  for (let d = fromYmd; d <= toYmd; d = addDays(d, 1)) for (const r of rs) for (const at of timesOn(r, d)) out.push({ r, at, ymd: d });
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** Próxima vez que acontece, a partir de agora (procura até ~1 ano). */
export function nextOccurrence(r: RoutineLike, now = new Date()) {
  const today = brYmd(now), first = today > r.start_date ? today : r.start_date;
  for (let i = 0; i < 400; i++) {
    const d = addDays(first, i);
    const t = timesOn(r, d).find((x) => x.getTime() >= now.getTime());
    if (t) return t;
    if (r.repeat === "once") return null;
  }
  return null;
}

/** Texto do aviso no celular. `fem` = fêmea (usa "a"/"da"); sem sexo informado, fica sem artigo. */
export function pushText(cat: string, title: string, pet: string, hm: string, sex: string | null) {
  const o = sex === "femea" ? "a " : sex === "macho" ? "o " : "";
  const de = sex === "femea" ? "da " : sex === "macho" ? "do " : "de ";
  const h = hm.endsWith(":00") ? `${Number(hm.slice(0, 2))}h` : hm.replace(":", "h");
  switch (cat) {
    case "alimentacao": return { title: `Hora de alimentar ${o}${pet}! 🐾`, body: `Está na hora da refeição das ${h}.` };
    case "agua": return { title: `Hora de trocar a água ${de}${pet}! 💧`, body: `Água fresquinha às ${h}.` };
    case "passeio": return { title: `Hora do passeio com ${o}${pet}! 🦮`, body: `Passeio das ${h}.` };
    case "medicamento": return { title: `Hora do remédio ${de}${pet}! 💊`, body: `${title} · ${h}` };
    case "banho": return { title: `Dia de banho e tosa ${de}${pet}! 🛁`, body: `${title} · ${h}` };
    case "limpeza": return { title: `Hora de limpar o cantinho ${de}${pet}! 🧹`, body: `${title} · ${h}` };
    case "vacina": return { title: `Vacina ${de}${pet} hoje! 💉`, body: `${title} · ${h}` };
    case "vermifugo": return { title: `Hora do vermífugo ${de}${pet}! 🐾`, body: `${title} · ${h}` };
    case "antipulgas": return { title: `Hora do antipulgas ${de}${pet}! 🐾`, body: `${title} · ${h}` };
    case "consulta": return { title: `Consulta ${de}${pet} às ${h}! 🩺`, body: title };
    default: return { title: `${title} · ${pet} 🐾`, body: `Às ${h}.` };
  }
}
