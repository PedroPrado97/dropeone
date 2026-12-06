import { holidays } from "./calendar";

/** Lê o texto de um item da Caixa de entrada e sugere para onde ele deve ir. Sem React aqui (testável com node). */

export type Dest = "agenda" | "tarefa" | "projeto" | "nota";
export type EvKind = "meeting" | "reminder" | "birthday";
/** Etiqueta do Calendário (ids de DEFAULT_CATS em lib/calendar.ts). */
export type CalCat = "aniversario" | "viagem" | "financas" | "especial";

export type Suggestion = {
  dest: Dest;
  /** Nome curto e arrumado, ex.: "Aniversário da minha mãe". */
  title: string;
  /** Rótulo do tipo, ex.: "Aniversário", "Viagem", "Compromisso", "Tarefa". */
  label: string;
  icon: string;
  /** Só quando dest = "agenda". */
  start?: Date;
  end?: Date;
  hasTime?: boolean;
  kind?: EvKind;
  yearly?: boolean;
  cat?: CalCat;
};

const MESES = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const MES_RE = "(janeiro|fevereiro|mar[cç]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\\.?";
const DIAS = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];
const UF = new Set("ac al ap am ba ce df es go ma mt ms mg pa pb pr pe pi rj rn rs ro rr sc sp se to bh".split(" "));

export const strip = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const mesIdx = (m: string) => { const k = strip(m).replace(".", "").slice(0, 3); return MESES.findIndex((x) => x.startsWith(k)); };
export const day0 = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Próxima data com esse dia/mês a partir de hoje (se já passou neste ano, vai pro ano que vem). */
function nextDayMonth(d: number, m: number, now: Date, y?: number) {
  if (y != null) return new Date(y < 100 ? 2000 + y : y, m, d);
  const x = new Date(now.getFullYear(), m, d);
  if (x < day0(now)) x.setFullYear(now.getFullYear() + 1);
  return x;
}
/** "dia 20" sem mês: este mês se ainda não passou, senão o próximo. */
function nextDay(d: number, now: Date) {
  const x = new Date(now.getFullYear(), now.getMonth(), d);
  if (x < day0(now)) x.setMonth(x.getMonth() + 1);
  return x;
}

type Found = { start: Date; end?: Date; strong: boolean; cut: string[]; holiday?: boolean };

/** Feriados e datas com nome, com apelidos. A data vem de holidays() do Calendário (inclui os móveis, como Corpus Christi). */
const HOL_ALIASES: [RegExp, string | ((y: number) => Date)][] = [
  [/corpus\s+christi|corpus\s+cristi|corpus\s+crist/, "Corpus Christi"],
  [/carnaval/, "Carnaval"],
  [/quarta(?:-feira)?\s+de\s+cinzas/, "Quarta de Cinzas"],
  [/sexta(?:-feira)?\s+santa|paixao\s+de\s+cristo/, "Sexta-feira Santa"],
  [/pascoa/, "Páscoa"],
  [/tiradentes/, "Tiradentes"],
  [/dia\s+do\s+trabalh(?:o|ador)/, "Dia do Trabalho"],
  [/dia\s+das\s+maes/, "Dia das Mães"],
  [/dia\s+dos\s+pais/, "Dia dos Pais"],
  [/dia\s+dos\s+namorados/, (y) => new Date(y, 5, 12)],
  [/independencia/, "Independência"],
  [/(?:nossa\s+senhora|n\.?\s*sra\.?)\s+aparecida|dia\s+das\s+criancas/, "N. Sra. Aparecida"],
  [/finados/, "Finados"],
  [/proclamacao\s+da\s+republica/, "Proclamação da República"],
  [/consciencia\s+negra/, "Consciência Negra"],
  [/vespera\s+de\s+natal|noite\s+de\s+natal/, (y) => new Date(y, 11, 24)],
  [/natal/, "Natal"],
  [/reveillon|virada\s+do\s+ano|vespera\s+de\s+ano\s+novo/, (y) => new Date(y, 11, 31)],
  [/ano\s+novo/, "Ano Novo"],
];
function holidayDate(name: string | ((y: number) => Date), y: number) {
  if (typeof name === "function") return name(y);
  const h = holidays(y).find((x) => x.label === name);
  if (!h) return null;
  const [a, b, c] = h.date.split("-").map(Number);
  return new Date(a, b - 1, c);
}
const WD = "(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:-feira)?";

/** "Corpus Christi", "quinta antes do Corpus Christi", "véspera do Natal", "sábado depois da Páscoa"... */
function findHoliday(t: string, now: Date): Found | null {
  for (const [re, name] of HOL_ALIASES) {
    const hm = t.match(re);
    if (!hm) continue;
    let d: Date | null = null;
    for (const y of [now.getFullYear(), now.getFullYear() + 1]) {
      const x = holidayDate(name, y);
      if (x && x >= day0(now)) { d = x; break; }
    }
    if (!d) continue;
    const at = hm.index ?? 0, before = t.slice(0, at);
    const cut = [hm[0]];
    // "quinta(-feira) antecedente/anterior/antes do X" ou "quinta depois do X"
    const rel = before.match(new RegExp(`\\b(?:n[ao]\\s+)?${WD}\\s+(antecedente|anterior|antes|que\\s+antecede|depois|seguinte|apos|que\\s+vem\\s+depois)\\s+(?:a[o]?|d[oa]|ao|o|a)?\\s*$`));
    if (rel) {
      const w = DIAS.indexOf(rel[1]);
      const after = /depois|seguinte|apos|vem/.test(rel[2]);
      const x = new Date(d);
      if (x.getDay() !== w) {
        // Quando o feriado já cai nesse dia da semana, a pessoa quase sempre quer o próprio feriado (o "feriadão").
        if (after) do x.setDate(x.getDate() + 1); while (x.getDay() !== w);
        else do x.setDate(x.getDate() - 1); while (x.getDay() !== w);
      }
      return { start: x, strong: true, cut: [rel[0] + hm[0], ...cut], holiday: true };
    }
    const ves = before.match(/\bvespera\s+(?:d[oa]\s+|de\s+)?$/);
    if (ves) { const x = new Date(d); x.setDate(x.getDate() - 1); return { start: x, strong: true, cut: [ves[0] + hm[0]], holiday: true }; }
    const pre = before.match(/\b(?:n[oa]\s+|para\s+o\s+|pro\s+|feriado\s+d[eo]\s+|feriadao\s+d[eo]\s+)$/);
    return { start: d, strong: true, cut: [(pre?.[0] ?? "") + hm[0]], holiday: true };
  }
  return null;
}

/** "...e volto no domingo", "até segunda", "retorno dia 30": completa o fim de uma viagem. */
function withReturn(t: string, f: Found): Found {
  if (f.end) return f;
  const m = t.match(new RegExp(`(?:,?\\s*e\\s+)?\\b(?:volto|voltando|volta|retorno|retornando|ate)\\s+(?:n[oa]\\s+|o\\s+|a\\s+)?(?:proxim[oa]\\s+)?${WD}`));
  if (m) {
    const w = DIAS.indexOf(m[1]);
    const e = new Date(f.start);
    do e.setDate(e.getDate() + 1); while (e.getDay() !== w);
    return { ...f, end: e, cut: [...f.cut, m[0]] };
  }
  const n = t.match(/(?:,?\s*e\s+)?\b(?:volto|retorno|ate)\s+(?:n?o\s+)?dia\s+(\d{1,2})\b/);
  if (n) {
    const e = new Date(f.start.getFullYear(), f.start.getMonth(), +n[1]);
    if (e < f.start) e.setMonth(e.getMonth() + 1);
    return { ...f, end: e, cut: [...f.cut, n[0]] };
  }
  return f;
}


/** Acha datas em português no texto. strong = data de verdade (não só "hoje"). cut = pedaços a tirar do título. */
export function findDate(text: string, now = new Date()): Found | null {
  const f = findDate0(text, now);
  return f && !f.end ? withReturn(strip(text), f) : f;
}

function findDate0(text: string, now: Date): Found | null {
  const t = strip(text);
  let m: RegExpMatchArray | null;
  const MR = strip(MES_RE);
  // Intervalo: "de 2 a 5 de janeiro", "do dia 2 ao dia 5 de jan", "entre 2 e 5 de janeiro", "2 a 5/1"
  if ((m = t.match(new RegExp(`(?:\\b(?:de|do|entre)\\s+)?(?:dia\\s+)?(\\d{1,2})\\s*(?:de\\s+${MR}\\s+)?(?:a|ao|ate|e|-)\\s+(?:o\\s+)?(?:dia\\s+)?(\\d{1,2})\\s+de\\s+${MR}(?:\\s+de\\s+(\\d{4}))?`)))) {
    const mo2 = mesIdx(m[4]), mo1 = m[2] ? mesIdx(m[2]) : mo2;
    const y = m[5] ? +m[5] : undefined;
    const s = nextDayMonth(+m[1], mo1, now, y);
    const e = new Date(s.getFullYear() + (mo2 < mo1 ? 1 : 0), mo2, +m[3]);
    return { start: s, end: e, strong: true, cut: [m[0]] };
  }
  if ((m = t.match(/(?:\b(?:de|do|entre)\s+)?(?:dia\s+)?(\d{1,2})\s*(?:a|ao|ate|e|-)\s+(?:o\s+)?(?:dia\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/))) {
    const s = nextDayMonth(+m[1], +m[3] - 1, now, m[4] ? +m[4] : undefined);
    return { start: s, end: new Date(s.getFullYear(), +m[3] - 1, +m[2]), strong: true, cut: [m[0]] };
  }
  // "20 de dezembro", "dia 20 de dez de 2027"
  if ((m = t.match(new RegExp(`(?:\\b(?:no\\s+)?dia\\s+)?(\\d{1,2})\\s+de\\s+${MR}(?:\\s+de\\s+(\\d{4}))?`)))) {
    return { start: nextDayMonth(+m[1], mesIdx(m[2]), now, m[3] ? +m[3] : undefined), strong: true, cut: [m[0]] };
  }
  // "20/12", "20/12/2027"
  if ((m = t.match(/(?:\b(?:no\s+)?dia\s+)?\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/)) && +m[2] >= 1 && +m[2] <= 12) {
    return { start: nextDayMonth(+m[1], +m[2] - 1, now, m[3] ? +m[3] : undefined), strong: true, cut: [m[0]] };
  }
  // "dia 20"
  if ((m = t.match(/\b(?:no\s+)?dia\s+(\d{1,2})\b/)) && +m[1] >= 1 && +m[1] <= 31) {
    return { start: nextDay(+m[1], now), strong: true, cut: [m[0]] };
  }
  const hol = findHoliday(t, now);
  if (hol) return withReturn(t, hol);
  if ((m = t.match(/\bdepois\s+de\s+amanha\b/))) return { start: new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2), strong: true, cut: [m[0]] };
  if ((m = t.match(/\bamanha\b/))) return { start: new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), strong: true, cut: [m[0]] };
  // "sexta", "na próxima segunda", "segunda-feira"
  if ((m = t.match(/\b(?:(?:n[ao]|nest[ae]|ess[ae])\s+)?(?:proxim[ao]\s+)?(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:-feira)?\b/))) {
    const w = DIAS.indexOf(m[1]);
    let add = (w - now.getDay() + 7) % 7; if (add === 0) add = 7;
    return { start: new Date(now.getFullYear(), now.getMonth(), now.getDate() + add), strong: true, cut: [m[0]] };
  }
  if ((m = t.match(/\b(hoje(?:\s+a\s+noite|\s+de\s+noite)?|hj)\b/))) return { start: day0(now), strong: false, cut: [m[0]] };
  return null;
}

/** "às 15h", "15:30", "14h30", "as 9" → [h, min, pedaço achado] */
export function findTime(text: string): [number, number, string] | null {
  const t = strip(text);
  const m = t.match(/\b(?:as\s+|a\s+partir\s+das\s+)?(\d{1,2})(?::(\d{2})|h(\d{2})?|\s*horas?)\b/) ?? t.match(/\bas\s+(\d{1,2})\b/);
  if (!m) return null;
  const h = +m[1], mi = +(m[2] ?? m[3] ?? 0);
  if (h > 23 || mi > 59) return null;
  return [h, mi, m[0]];
}

const BIRTHDAY = /\b(aniversario|aniver|niver|bday)\b/;
const TRIP = /\b(viaj\w*|viagem|ferias|feriadao)\b/;
const MEETING = /\b(reuniao|call|consulta|medic[oa]|dentista|entrevista|encontro|compromisso|exame|aula|prova|show|festa|casamento|jantar|almoco com|curso|evento|palestra|cirurgia|vacina)\b/;
const MONEY = /\b(pagar|boleto|fatura|vencimento|vence|aluguel|imposto|ipva|iptu|parcela)\b/;
const TASK = /^(?:eu\s+)?(?:preciso|tenho que|tenho de|devo|lembrar de|lembra de|nao esquecer de|nao esquece de|bora|vou ter que)\b|^(comprar|ligar|pagar|marcar|fazer|mandar|enviar|responder|agendar|resolver|levar|buscar|pegar|limpar|arrumar|consertar|trocar|renovar|cancelar|ver|checar|conferir|estudar|ler|escrever|terminar|organizar|lavar|falar com|avisar|pedir|imprimir|baixar|instalar|atualizar|reservar|separar)\b/;
const PROJECT = /^(?:projeto\b|novo projeto\b|quero (?:criar|comecar|lancar|montar|abrir) )/;
const NOTE = /^(?:ideia\b|anotar\b|nota\b|livro\b|filme\b|serie\b|frase\b|citacao\b|aprendi\b)|https?:\/\//;

/** Escapa e tira pedaços (achados no texto sem acento) do texto original, com acento. */
function cutOut(text: string, parts: string[]) {
  let out = text;
  for (const p of parts) {
    if (!p) continue;
    const i = strip(out).indexOf(p.trim());
    if (i >= 0) out = out.slice(0, i) + " " + out.slice(i + p.trim().length);
  }
  return out;
}
const tidy = (s: string) => {
  let x = s.replace(/\s+/g, " ").replace(/\s+([,.!?])/g, "$1").trim()
    .replace(/^[,.;:\-–\s]+|[,.;:\-–\s]+$/g, "")
    .replace(/^(?:e|é|que|vai ser|será|tem|tenho|eu tenho|vou ter|o|a|no|na)\s+/i, "")
    .replace(/\s+(?:no|na|em|de|do|da|que|e|é)$/i, "").trim();
  x = x.split(" ").map((w) => (UF.has(strip(w)) && w.length === 2 ? w.toUpperCase() : w)).join(" ");
  return x.charAt(0).toUpperCase() + x.slice(1);
};

/** Título curto para Agenda/Calendário: corta mensagens longas na primeira pausa ("Palmeiras x Grêmio, eu sou..." → "Palmeiras x Grêmio"). */
export function shortTitle(t: string, max = 50): string {
  if (t.length <= max) return t;
  const m = t.slice(15).search(/[,.;:!?]|\s(?:eu|que|porque|pq|e eu|mas|né|ne)\s/i);
  if (m >= 0 && m + 15 <= max) return t.slice(0, m + 15).trim();
  const cut = t.slice(0, max); const sp = cut.lastIndexOf(" ");
  return (sp > 20 ? cut.slice(0, sp) : cut).replace(/[,.;:\s]+$/, "") + "…";
}

/** O palpite do sistema. null = sem contexto: a pessoa escolhe o destino. */
export function suggest(text: string, now = new Date()): Suggestion | null {
  const s = suggest0(text, now);
  return s && s.dest !== "nota" ? { ...s, title: shortTitle(s.title) } : s;
}

function suggest0(text: string, now: Date): Suggestion | null {
  const raw = text.trim();
  const t = strip(raw);
  if (!t) return null;
  const date = findDate(raw, now);
  const time = findTime(raw);
  const isB = BIRTHDAY.test(t), isT = TRIP.test(t) || (!!date?.holiday && /\b(?:vou|vamos|ir|indo)\s+(?:pra|para|pro|a|ao)\b/.test(t)), isM = MEETING.test(t), isMoney = MONEY.test(t);
  // "Hoje" sozinho é diário ("hoje eu vim pra roça"); vira agenda só com hora ou assunto de compromisso.
  const dated = date && (date.strong || time || isM || isB);

  if (date && dated) {
    const cut = [...date.cut, ...(time ? [time[2]] : [])];
    let title = tidy(cutOut(raw, cut));
    const start = new Date(date.start);
    if (time && !isB) start.setHours(time[0], time[1]);
    else start.setHours(9, 0);
    const end = date.end ? new Date(date.end) : undefined;
    if (isB) {
      title = tidy(title.replace(/^.*?\b(anivers[aá]rio|aniver|niver)\b/i, "Aniversário"));
      if (!/^anivers/i.test(title)) title = `Aniversário: ${title}`;
      return { dest: "agenda", title, label: "Aniversário", icon: "cake", start, end, hasTime: false, kind: "birthday", yearly: true, cat: "aniversario" };
    }
    if (isT) {
      const dest = title.match(/\b(?:para|pra|pro|p\/)\s+(.+)$/i);
      title = dest ? tidy(`Viagem para ${dest[1]}`) : tidy(title.replace(/^(?:eu\s+)?(?:vou\s+|vamos\s+|irei\s+)?(?:viajar|viagem|de\s+f[ée]rias|f[ée]rias)\b/i, "Viagem"));
      if (!/^(viagem|f[ée]rias)/i.test(title)) title = `Viagem: ${title}`;
      return { dest: "agenda", title, label: "Viagem", icon: "send", start, end, hasTime: !!time, kind: "reminder", cat: "viagem" };
    }
    title = tidy(title.replace(/^(?:eu\s+)?(?:tenho|vou ter|terei|vai ter|tem)\s+/i, "").replace(/^(?:preciso|tenho que|lembrar de)\s+/i, ""));
    if (isMoney) return { dest: "agenda", title, label: "Conta a pagar", icon: "wallet", start, end, hasTime: !!time, kind: "reminder", cat: "financas" };
    return { dest: "agenda", title, label: isM ? "Compromisso" : "Lembrete", icon: isM ? "meet" : "sun", start, end, hasTime: !!time, kind: isM ? "meeting" : "reminder", cat: "viagem" };
  }
  if (PROJECT.test(t)) return { dest: "projeto", title: tidy(raw.replace(/^(?:novo\s+)?projeto\s*[:\-–]?\s*|^quero\s+/i, "")), label: "Projeto", icon: "proj" };
  if (NOTE.test(t)) return { dest: "nota", title: tidy(raw.replace(/^(?:ideia|anotar|nota)\s*[:\-–]?\s*/i, "")) || raw, label: "Nota", icon: "bulb" };
  if (TASK.test(t)) return { dest: "tarefa", title: tidy(raw.replace(/^(?:eu\s+)?(?:preciso|tenho que|tenho de|devo|lembrar de|lembra de|n[aã]o esquecer de|n[aã]o esquece de|bora|vou ter que)\s+/i, "")), label: "Tarefa", icon: "check" };
  return null;
}

/** Datas (YYYY-MM-DD) de cada dia entre início e fim, para marcar no Calendário. */
export function daysBetween(start: Date, end?: Date): string[] {
  const pad = (n: number) => String(n).padStart(2, "0");
  const out: string[] = [];
  const d = day0(start), last = day0(end ?? start);
  for (let i = 0; d <= last && i < 62; i++) { out.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`); d.setDate(d.getDate() + 1); }
  return out;
}

/** "20 de dez" / "2 a 5 de jan" / "sex, 12 de dez · 15:00" */
export function whenLabel(s: Suggestion) {
  if (!s.start) return "";
  const f = (d: Date) => d.toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "");
  const y = s.start.getFullYear() !== new Date().getFullYear() ? ` de ${s.start.getFullYear()}` : "";
  const range = s.end && +s.end !== +s.start ? `${s.start.getDate()}${s.start.getMonth() === s.end.getMonth() ? "" : " de " + s.start.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")} a ${f(s.end)}` : f(s.start);
  const h = s.hasTime ? ` · ${String(s.start.getHours()).padStart(2, "0")}:${String(s.start.getMinutes()).padStart(2, "0")}` : "";
  return range + y + (s.yearly ? " (todo ano)" : "") + h;
}
