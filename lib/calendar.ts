import { locale, subscribeLang, t } from "./i18n";
/** Calendário anual: modelo de dados, valores iniciais (zerados) e cálculos de datas. Sem React aqui. */

export type Cat = { id: string; name: string; color: string; ink: string };
export type Mark = { id: string; date: string; label: string; cat: string; repeat?: "month" | "year" };
export type Quarter = { name: string; color: string; words: string[]; habits: string[] };
/** energy/focus = check-in antigo (até dez/2026). Fica guardado para não perder nada; a tela nova usa `rate`. */
export type MonthData = { text: string; notes: string; energy: number; focus: number; rate: (number | null)[] };
export type DayData = { note?: string; habits?: number[] };
export type Semester = { focus: string; why: string };
export type CalData = {
  v: 1;
  intention: string;
  semesters: Semester[];
  quarters: Quarter[];
  months: MonthData[];
  marks: Mark[];
  days: Record<string, DayData>;
  cats: Cat[];
  checkin: string[];
  /** false = esconder os feriados do estado e da cidade (vêm do perfil, não ficam salvos em marks). */
  local?: boolean;
};

/** Listas que mudam com o idioma escolhido (MONTHS[0] = "Janeiro" / "January" / "Enero").
 * São arrays de verdade, atualizados no lugar quando a pessoa troca o idioma. */
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
export const MONTHS: string[] = [];
export const MON: string[] = [];
export const WEEK: string[] = [];
function fillNames() {
  const l = locale();
  MONTHS.splice(0, 12, ...Array.from({ length: 12 }, (_, i) => cap(new Date(2000, i, 1).toLocaleDateString(l, { month: "long" }))));
  MON.splice(0, 12, ...MONTHS.map((m) => m.slice(0, 3).toUpperCase()));
  WEEK.splice(0, 7, ...Array.from({ length: 7 }, (_, i) => new Date(2023, 0, 1 + i).toLocaleDateString(l, { weekday: "short" }).replace(".", "").slice(0, 3).toUpperCase()));
}
fillNames(); subscribeLang(fillNames);

/** Cores que combinam com o Sinapse (fundo preto, verde da marca). */
export const PALETTE = ["#6dc249", "#3ecfa0", "#5ec8f2", "#8b7cf6", "#f0598b", "#f0a030", "#ffe27a", "#c58b5a", "#ffffff"];
/** Texto legível por cima de uma cor. */
export const inkFor = (hex: string) => {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#0a0f0d" : "#ffffff";
};

const pad = (n: number) => String(n).padStart(2, "0");
export const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
export const quarterOf = (m: number) => Math.floor(m / 3);
export const uid = () => Math.random().toString(36).slice(2, 10);

/** Domingo de Páscoa (algoritmo de Meeus). */
export function easter(y: number) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month - 1, day);
}
const shift = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const isoOf = (d: Date) => iso(d.getFullYear(), d.getMonth(), d.getDate());
/** n-ésimo domingo do mês (Dia das Mães, Dia dos Pais). */
const nthSunday = (y: number, m: number, n: number) => { const first = new Date(y, m, 1); return new Date(y, m, 1 + ((7 - first.getDay()) % 7) + 7 * (n - 1)); };

/** Feriados nacionais e datas comemorativas do Brasil. Não são dados pessoais, então já vêm marcados. */
export function holidays(y: number): Omit<Mark, "id">[] {
  const p = easter(y);
  const f = (date: string, label: string, cat = "feriado") => ({ date, label, cat });
  return [
    f(iso(y, 0, 1), "Ano Novo"),
    f(isoOf(shift(p, -48)), "Carnaval"), f(isoOf(shift(p, -47)), "Carnaval"), f(isoOf(shift(p, -46)), "Quarta de Cinzas"),
    f(isoOf(shift(p, -2)), "Sexta-feira Santa"), f(isoOf(p), "Páscoa"),
    f(iso(y, 3, 21), "Tiradentes"), f(iso(y, 4, 1), "Dia do Trabalho"),
    f(isoOf(nthSunday(y, 4, 2)), "Dia das Mães", "especial"),
    f(isoOf(shift(p, 60)), "Corpus Christi"),
    f(isoOf(nthSunday(y, 7, 2)), "Dia dos Pais", "especial"),
    f(iso(y, 8, 7), "Independência"), f(iso(y, 9, 12), "N. Sra. Aparecida"),
    f(iso(y, 10, 2), "Finados"), f(iso(y, 10, 15), "Proclamação da República"), f(iso(y, 10, 20), "Consciência Negra"),
    f(iso(y, 11, 25), "Natal"),
    ...[0, 3, 6, 9].map((m) => f(iso(y, m, 1), "Início do trimestre", "trimestre")),
  ];
}

export const DEFAULT_CATS: Cat[] = [
  { id: "feriado", name: "Feriado", color: "#8b7cf6", ink: "#ffffff" },
  { id: "trimestre", name: "Trimestre", color: "#3b903e", ink: "#ffffff" },
  { id: "aniversario", name: "Aniversário", color: "#ffe27a", ink: "#0a0f0d" },
  { id: "financas", name: "Finanças", color: "#f0598b", ink: "#ffffff" },
  { id: "viagem", name: "Viagem e eventos", color: "#6dc249", ink: "#0a0f0d" },
  { id: "especial", name: "Data especial", color: "#5ec8f2", ink: "#0a0f0d" },
];

/** Um ano novo, zerado: só a estrutura, os feriados e as etiquetas. Tudo o resto a pessoa preenche. */
export function blankYear(y: number): CalData {
  const qc = ["#6dc249", "#8b7cf6", "#f0a030", "#5ec8f2"];
  return {
    v: 1,
    intention: "",
    semesters: [{ focus: "", why: "" }, { focus: "", why: "" }],
    quarters: qc.map((color) => ({ name: "", color, words: ["", "", "", ""], habits: ["", "", ""] })),
    months: MONTHS.map(() => ({ text: "", notes: "", energy: 0, focus: 0, rate: AREAS.map(() => null) })),
    marks: holidays(y).map((h) => ({ ...h, id: uid() })),
    days: {},
    cats: DEFAULT_CATS.map((c) => ({ ...c })),
    checkin: ["Energia", "Foco"],
  };
}

/** Preenche campos que faltem (dados salvos numa versão antiga continuam abrindo). */
export function normalize(raw: Partial<CalData> | null | undefined, y: number): CalData {
  const b = blankYear(y);
  if (!raw || typeof raw !== "object" || !raw.quarters) return b;
  return {
    ...b, ...raw,
    semesters: b.semesters.map((s, i) => ({ ...s, ...raw.semesters?.[i] })),
    quarters: b.quarters.map((q, i) => ({ ...q, ...raw.quarters?.[i] })),
    months: b.months.map((m, i) => {
      const x = { ...m, ...raw.months?.[i] };
      return { ...x, rate: AREAS.map((_, j) => { const v = x.rate?.[j]; return typeof v === "number" && v >= 0 && v <= 5 ? v : null; }) };
    }),
    marks: raw.marks ?? b.marks, days: raw.days ?? {}, cats: raw.cats?.length ? raw.cats : b.cats,
    checkin: raw.checkin?.length === 2 ? raw.checkin : b.checkin,
  };
}

/** "Meu mês": 5 áreas da vida com nota de 0 a 5 em cada mês. A ordem é fixa (é a posição em MonthData.rate). */
export const AREAS = [
  { key: "corpo", name: "Corpo", desc: "Movimento, disposição e cuidado físico." },
  { key: "mente", name: "Mente", desc: "Clareza, equilíbrio e saúde mental." },
  { key: "prazer", name: "Prazer", desc: "Alegria, hobbies e satisfação com a vida." },
  { key: "conexao", name: "Conexão", desc: "Relações, presença e conexão consigo mesmo." },
  { key: "evolucao", name: "Evolução", desc: "Disciplina, aprendizados e experiências novas." },
] as const;

/** Média das áreas que receberam nota (0 conta). null = nenhuma nota no mês. */
export function monthAvg(md: Pick<MonthData, "rate"> | undefined | null): number | null {
  const v = (md?.rate ?? []).filter((x): x is number => typeof x === "number");
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}
/** Diferença entre dois valores (null se faltar algum). */
export const delta = (now: number | null | undefined, before: number | null | undefined) =>
  now == null || before == null ? null : Math.round((now - before) * 10) / 10;

/** Marcações de um dia, incluindo as que se repetem todo mês ou todo ano. */
export function marksOn(marks: Mark[], date: string): Mark[] {
  const [, mm, dd] = date.split("-");
  return marks.filter((k) => {
    if (k.date === date) return true;
    if (k.date > date) return false;
    if (k.repeat === "month") return k.date.slice(8) === dd;
    if (k.repeat === "year") return k.date.slice(5) === `${mm}-${dd}`;
    return false;
  });
}

export type Cell = { date: string; d: number; out: boolean };
/** Semanas do mês começando no domingo, com os dias vizinhos (apagados) completando as pontas. */
export function monthGrid(y: number, m: number): Cell[][] {
  const first = new Date(y, m, 1), start = shift(first, -first.getDay());
  const last = new Date(y, m + 1, 0), weeks = Math.ceil((first.getDay() + last.getDate()) / 7);
  return Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, i) => {
    const d = shift(start, w * 7 + i);
    return { date: isoOf(d), d: d.getDate(), out: d.getMonth() !== m };
  }));
}

/** Quanto dos hábitos do trimestre foi cumprido, contando só os dias que já passaram. */
export function habitRate(data: CalData, y: number, q: number, today = new Date()) {
  const n = data.quarters[q].habits.filter((h) => h.trim()).length;
  if (!n) return null;
  let possible = 0, done = 0;
  for (let m = q * 3; m < q * 3 + 3; m++) {
    const days = new Date(y, m + 1, 0).getDate();
    for (let d = 1; d <= days; d++) {
      if (new Date(y, m, d) > today) break;
      possible += n;
      const hs = data.days[iso(y, m, d)]?.habits ?? [];
      done += hs.filter((i) => data.quarters[q].habits[i]?.trim()).length;
    }
  }
  return possible ? done / possible : null;
}

/** Frases do Dropinho no calendário, conforme o que está preenchido. */
export function calLines(data: CalData, y: number, now = new Date()): string[] {
  const out: string[] = [];
  const ny = now.getFullYear(), q = quarterOf(now.getMonth());
  if (ny < y) {
    const days = Math.ceil((new Date(y, 0, 1).getTime() - now.getTime()) / 86400000);
    out.push(t(days === 1 ? "Falta {n} dia pra {y} começar!" : "Faltam {n} dias pra {y} começar!", { n: days, y }), t("Bora deixar {y} pronto antes de começar?", { y }));
  }
  if (!data.intention.trim()) out.push(t("Qual palavra vai guiar o seu {y}?", { y }));
  const qi = ny === y ? q : 0, qq = data.quarters[qi];
  if (!qq.name.trim()) out.push(t("Dá um nome pro {n}º trimestre. Tipo um tema.", { n: qi + 1 }));
  if (!qq.habits.some((h) => h.trim())) out.push(t("Escolhe {h} hábitos novos pro {n}º trimestre.", { h: qq.habits.length, n: qi + 1 }));
  else out.push(t("Hábitos do trimestre: {x}.", { x: qq.habits.filter((h) => h.trim()).join(", ") }));
  if (qq.name.trim()) out.push(t("Esse trimestre é de {x}. Bora?", { x: qq.name.trim() }));
  if (ny === y) {
    const today = iso(y, now.getMonth(), now.getDate());
    const n = qq.habits.filter((h) => h.trim()).length, done = (data.days[today]?.habits ?? []).length;
    if (n) out.push(done >= n ? t("Todos os hábitos de hoje feitos. Orgulho!") : t("Hoje: {d} de {n} hábitos. Clica no dia de hoje pra marcar.", { d: done, n }));
    const r = habitRate(data, y, q, now);
    if (r != null) out.push(t("Você cumpriu {p}% dos hábitos neste trimestre.", { p: Math.round(r * 100) }));
  }
  const from = ny === y ? iso(y, now.getMonth(), now.getDate()) : iso(y, 0, 1);
  for (let i = 0; i < 40; i++) {
    const d = new Date(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8) + i);
    if (d.getFullYear() !== y) break;
    const ms = marksOn(data.marks, isoOf(d)).filter((k) => k.cat !== "trimestre");
    if (ms.length) { out.push(i === 0 ? t("Hoje é dia de {x}!", { x: ms[0].label }) : t(i === 1 ? "Daqui a {n} dia: {x}." : "Daqui a {n} dias: {x}.", { n: i, x: ms[0].label })); break; }
  }
  if (ny === y) {
    const m = now.getMonth(), a = monthAvg(data.months[m]), b = m > 0 ? monthAvg(data.months[m - 1]) : null, dd = delta(a, b);
    if (a == null) { if (now.getDate() >= 20) out.push(t("Como foi seu mês? Dá uma nota de 0 a 5 pra cada área em Meu mês.")); }
    else if (dd != null && dd > 0) out.push(t("Seu mês está {d} ponto(s) acima do mês passado. Bom ritmo!", { d: dd.toLocaleString(locale()) }));
    else if (dd != null && dd < 0) out.push(t("Seu mês caiu um pouco em relação ao anterior. Tudo bem: é só um sinal pra cuidar."));
  }
  out.push(t("Clica num dia pra marcar hábitos e datas."), t("Um ano bom é feito de dias comuns bem vividos."), t("Tudo aqui é seu: muda nomes, cores e etiquetas."), t("Nada precisa ser perfeito. Só precisa aparecer."));
  return out;
}
