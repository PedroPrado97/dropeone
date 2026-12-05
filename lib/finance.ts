/**
 * Finance helpers: categories, money formatting, monthly math and the sentence parser that
 * turns "gastei hoje 8,97 numa corrida de uber" into a transaction.
 * Pure functions only (no React, no Supabase), so they can be tested with plain Node.
 */

export type TxKind = "expense" | "income";
export type AccountKind = "corrente" | "carteira" | "poupanca" | "cartao" | "investimento";
export type Account = { id: string; name: string; kind: AccountKind; initial_balance: number; archived: boolean; created_at: string };
export type Tx = { id: string; kind: TxKind; amount: number; description: string; category: string; account_id: string | null; date: string; created_at: string; source?: string | null; scope?: "pessoal" | "trabalho" };
export type Budget = { id: string; category: string; monthly_limit: number };
export type Goal = { id: string; name: string; target: number; saved: number; due: string | null; created_at: string };

export const ACCOUNT_KIND: Record<AccountKind, string> = {
  corrente: "Conta corrente", carteira: "Dinheiro", poupanca: "Poupança", cartao: "Cartão de crédito", investimento: "Investimento",
};

type Cat = { name: string; color: string; words: string[] };
/** Keywords are accent-free and lowercase. Multi-word keys are checked before single words. */
export const EXPENSE_CATS: Cat[] = [
  { name: "Transporte", color: "#3b82f6", words: ["uber", "99", "99pop", "taxi", "onibus", "metro", "trem", "gasolina", "combustivel", "etanol", "posto", "estacionamento", "pedagio", "corrida", "passagem", "bilhete unico", "carro", "moto", "oficina", "lavagem", "brt"] },
  { name: "Alimentação", color: "#f97316", words: ["ifood", "rappi", "restaurante", "almoco", "almocei", "janta", "jantar", "jantei", "lanche", "lanchonete", "cafe", "padaria", "pizza", "hamburguer", "burger", "delivery", "comida", "bar", "cerveja", "sorvete", "acai", "marmita", "sushi", "mcdonalds", "bk"] },
  { name: "Mercado", color: "#16a34a", words: ["supermercado", "mercado", "feira", "hortifruti", "acougue", "atacadao", "assai", "carrefour"] },
  { name: "Moradia", color: "#8b5cf6", words: ["aluguel", "condominio", "luz", "energia", "agua", "gas", "internet", "iptu", "faxina", "diarista", "reforma", "moveis"] },
  { name: "Saúde", color: "#ef4444", words: ["farmacia", "remedio", "medico", "consulta", "exame", "dentista", "plano de saude", "academia", "psicologo", "terapia", "hospital"] },
  { name: "Assinaturas", color: "#0ea5e9", words: ["netflix", "spotify", "assinatura", "prime video", "amazon prime", "disney", "hbo", "max", "youtube premium", "icloud", "chatgpt", "claude", "adobe", "figma", "deezer", "globoplay"] },
  { name: "Lazer", color: "#ec4899", words: ["cinema", "show", "ingresso", "viagem", "hotel", "airbnb", "passeio", "jogo", "balada", "festa", "parque", "praia", "steam"] },
  { name: "Compras", color: "#eab308", words: ["mercado livre", "roupa", "roupas", "camisa", "tenis", "sapato", "loja", "amazon", "shopee", "shein", "presente", "shopping", "celular novo", "eletronico"] },
  { name: "Educação", color: "#14b8a6", words: ["curso", "livro", "livros", "faculdade", "escola", "mensalidade", "aula", "material escolar", "udemy"] },
  { name: "Contas e serviços", color: "#64748b", words: ["conta de celular", "telefone", "plano de celular", "boleto", "banco", "tarifa", "anuidade", "seguro", "imposto", "taxa", "cartorio"] },
  { name: "Dívidas e parcelas", color: "#b91c1c", words: ["parcela", "prestacao", "financiamento", "emprestimo", "fatura", "consignado", "divida"] },
  { name: "Pets", color: "#a16207", words: ["pet", "racao", "veterinario", "petshop", "banho e tosa"] },
  { name: "Impostos", color: "#7c3aed", words: ["das do mei", "guia do mei", "boleto do das", "darf", "simples nacional", "carne leao", "irpf"] },
  { name: "Trabalho", color: "#0f766e", words: ["coworking", "dominio", "hospedagem", "material de trabalho", "freela pago"] },
  { name: "Outros", color: "#9ca3af", words: [] },
];
export const INCOME_CATS: Cat[] = [
  { name: "Salário", color: "#3b903e", words: ["salario", "pagamento do mes", "holerite", "decimo terceiro", "ferias"] },
  { name: "Projetos e clientes", color: "#6dc249", words: ["cliente", "freela", "freelance", "projeto", "job", "orcamento aprovado", "nota fiscal"] },
  { name: "Bolsa e mesada", color: "#65a30d", words: ["bolsa", "mesada", "estagio", "auxilio", "bolsa auxilio"] },
  { name: "Vendas", color: "#22c55e", words: ["vendi", "venda", "vendas"] },
  { name: "Rendimentos", color: "#10b981", words: ["rendimento", "rendimentos", "juros", "dividendo", "dividendos", "cdb", "tesouro"] },
  { name: "Reembolso", color: "#84cc16", words: ["reembolso", "devolucao", "estorno", "cashback"] },
  { name: "Outras receitas", color: "#a3a3a3", words: [] },
];
const ALL_CATS = [...EXPENSE_CATS, ...INCOME_CATS];
export const catColor = (name: string) => ALL_CATS.find((c) => c.name === name)?.color ?? "#9ca3af";
export const catsFor = (kind: TxKind) => (kind === "income" ? INCOME_CATS : EXPENSE_CATS).map((c) => c.name);

/** Brand spellings used as the description when the sentence mentions them. */
const BRANDS: Record<string, string> = {
  uber: "Uber", "99": "99", "99pop": "99", ifood: "iFood", rappi: "Rappi", netflix: "Netflix", spotify: "Spotify", amazon: "Amazon",
  "amazon prime": "Amazon Prime", "prime video": "Prime Video", disney: "Disney+", hbo: "HBO", max: "Max", "youtube premium": "YouTube Premium",
  icloud: "iCloud", chatgpt: "ChatGPT", claude: "Claude", adobe: "Adobe", figma: "Figma", shopee: "Shopee", shein: "Shein",
  "mercado livre": "Mercado Livre", mcdonalds: "McDonald's", bk: "Burger King", carrefour: "Carrefour", assai: "Assaí", atacadao: "Atacadão",
  airbnb: "Airbnb", steam: "Steam", udemy: "Udemy", deezer: "Deezer", globoplay: "Globoplay",
};

/* ---------------- money & dates ---------------- */
const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const brl = (n: number) => BRL.format(Number.isFinite(n) ? n : 0);
export const brlShort = (n: number) => (Math.abs(n) >= 10000 ? `R$ ${(n / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : brl(n));
const round2 = (n: number) => Math.round(n * 100) / 100;

const pad = (n: number) => String(n).padStart(2, "0");
export const ymdOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const ymOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
export const shiftYm = (ym: string, n: number) => { const [y, m] = ym.split("-").map(Number); return ymOf(new Date(y, m - 1 + n, 1)); };
export const daysInYm = (ym: string) => { const [y, m] = ym.split("-").map(Number); return new Date(y, m, 0).getDate(); };
export const ymLabel = (ym: string, short = false) => {
  const [y, m] = ym.split("-").map(Number);
  const s = new Date(y, m - 1, 1).toLocaleDateString("pt-BR", short ? { month: "short" } : { month: "long", year: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1).replace(".", "");
};
export const dateLabel = (iso: string, now = new Date()) => {
  const t = ymdOf(now), y = ymdOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  if (iso === t) return "Hoje"; if (iso === y) return "Ontem";
  const [a, b, c] = iso.split("-").map(Number);
  return new Date(a, b - 1, c).toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "");
};

/** Reads money typed by a person: "8,97", "1.234,56", "R$ 50", "8.97". */
export function parseMoney(s: string): number | null {
  const t = s.replace(/r\$|\s/gi, "");
  if (!/\d/.test(t)) return null;
  let n: number;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) n = Number(t.replace(/\./g, "").replace(",", "."));
  else if (/^\d+,\d{1,2}$/.test(t)) n = Number(t.replace(",", "."));
  else if (/^\d+(\.\d{1,2})?$/.test(t)) n = Number(t);
  else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(t)) n = Number(t.replace(/,/g, ""));
  else return null;
  return Number.isFinite(n) && n > 0 ? round2(n) : null;
}

/* ---------------- calculations ---------------- */
export const inMonth = (txs: Tx[], ym: string) => txs.filter((t) => t.date.startsWith(ym));
export const sum = (txs: Tx[], kind: TxKind) => round2(txs.filter((t) => t.kind === kind).reduce((s, t) => s + Number(t.amount), 0));
export const accountBalance = (a: Account, txs: Tx[], upTo = "9999-12-31") =>
  round2(Number(a.initial_balance) + txs.filter((t) => t.account_id === a.id && t.date <= upTo).reduce((s, t) => s + (t.kind === "income" ? 1 : -1) * Number(t.amount), 0));

export function byCategory(txs: Tx[], kind: TxKind = "expense") {
  const m = new Map<string, number>();
  for (const t of txs) if (t.kind === kind) m.set(t.category, (m.get(t.category) ?? 0) + Number(t.amount));
  const total = [...m.values()].reduce((a, b) => a + b, 0);
  return [...m.entries()].map(([name, value]) => ({ name, value: round2(value), pct: total ? value / total : 0 })).sort((a, b) => b.value - a.value);
}

/** Month summary with the projection for the current month (spent so far + daily average × days left). */
export function monthStats(txs: Tx[], ym: string, now = new Date()) {
  const list = inMonth(txs, ym);
  const income = sum(list, "income"), expense = sum(list, "expense");
  const prev = inMonth(txs, shiftYm(ym, -1));
  const prevExpense = sum(prev, "expense");
  const days = daysInYm(ym);
  const cur = ymOf(now) === ym;
  const past = ym < ymOf(now);
  const elapsed = cur ? now.getDate() : past ? days : 0;
  const dailyAvg = elapsed ? expense / elapsed : 0;
  // Fixed bills (rent, subscriptions…) happen once a month, so only day-to-day spending is extrapolated.
  const variable = list.filter((t) => t.kind === "expense" && !FIXED_CATS.includes(t.category)).reduce((s, t) => s + Number(t.amount), 0);
  // Só projeta o ritmo quando há gastos do dia a dia em pelo menos 7 dias diferentes do mês.
  // Com 1 ou 2 gastos (um Uber de teste, por exemplo) a "média por dia" não diz nada e a previsão viraria chute.
  const varDays = new Set(list.filter((t) => t.kind === "expense" && !FIXED_CATS.includes(t.category)).map((t) => t.date)).size;
  const enough = varDays >= MIN_DAYS;
  const projected = cur && enough ? round2(expense + (elapsed ? variable / elapsed : 0) * (days - elapsed)) : expense;
  return {
    income, expense, result: round2(income - expense), prevExpense,
    vsPrev: prevExpense ? (expense - prevExpense) / prevExpense : null,
    savingsRate: income ? (income - expense) / income : null,
    dailyAvg: round2(dailyAvg), projected, enough, varDays, daysLeft: cur ? days - elapsed : 0, current: cur, count: list.length,
  };
}

/** Dias com gastos do dia a dia que o mês precisa ter para a previsão usar o ritmo diário. */
export const MIN_DAYS = 7;
export const FIXED_CATS = ["Moradia", "Assinaturas", "Contas e serviços", "Educação", "Dívidas e parcelas"];

export function budgetStatus(b: Budget, txs: Tx[], ym: string, now = new Date()) {
  const spent = round2(inMonth(txs, ym).filter((t) => t.kind === "expense" && t.category === b.category).reduce((s, t) => s + Number(t.amount), 0));
  const limit = Number(b.monthly_limit);
  const left = round2(limit - spent);
  const daysLeft = ymOf(now) === ym ? daysInYm(ym) - now.getDate() + 1 : 0;
  return { spent, limit, left, pct: limit ? spent / limit : 0, perDay: daysLeft && left > 0 ? round2(left / daysLeft) : 0, state: spent > limit ? "over" : spent >= limit * 0.8 ? "near" : "ok" } as const;
}

/** Monthly surplus averaged over the last full months that have any data (up to 3). */
export function avgSurplus(txs: Tx[], now = new Date()) {
  const cur = ymOf(now);
  const months = [1, 2, 3].map((i) => shiftYm(cur, -i)).filter((ym) => inMonth(txs, ym).length);
  if (!months.length) return null;
  return round2(months.reduce((s, ym) => s + sum(inMonth(txs, ym), "income") - sum(inMonth(txs, ym), "expense"), 0) / months.length);
}

export function goalPlan(g: Goal, surplus: number | null, now = new Date()) {
  const left = round2(Math.max(0, Number(g.target) - Number(g.saved)));
  const pct = Math.min(1, Number(g.saved) / Number(g.target));
  let monthsLeft: number | null = null, perMonth: number | null = null;
  if (g.due) {
    const [y, m] = g.due.split("-").map(Number);
    monthsLeft = Math.max(1, (y - now.getFullYear()) * 12 + (m - 1 - now.getMonth()) + 1);
    perMonth = round2(left / monthsLeft);
  }
  const eta = !left ? 0 : surplus && surplus > 0 ? Math.ceil(left / surplus) : null;
  return { left, pct, monthsLeft, perMonth, eta };
}

/* ---------------- sentence parser ---------------- */
export const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

const UNITS: Record<string, number> = {
  zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10,
  onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19,
  vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
  cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900,
};
/** "oito e noventa e sete" → "8 e 97"; "mil e duzentos" → "1200". A new number starts when a part is bigger than the last one. */
export function wordsToDigits(text: string): string {
  const toks = text.split(/(\s+)/);
  const out: string[] = [];
  let cur: { total: number; last: number } | null = null;
  let pendingE: string[] = [];
  const flush = () => { if (cur) out.push(String(cur.total)); cur = null; };
  for (const tk of toks) {
    if (/^\s+$/.test(tk)) { (cur ? pendingE : out).push(tk); continue; }
    const w = tk.replace(/[.,!?]$/, "");
    const v = UNITS[w];
    if (w === "mil" && cur) { cur.total = cur.total * 1000; cur.last = 1000; pendingE = []; continue; }
    if (w === "mil" && !cur) { cur = { total: 1000, last: 1000 }; continue; }
    if (v !== undefined && !(w === "um" || w === "uma") || ((w === "um" || w === "uma") && cur)) {
      const val = v ?? 1;
      if (cur && pendingE.some((x) => x.trim() === "e") && val < cur.last && order(val) < order(cur.last)) { cur.total += val; cur.last = val; pendingE = []; continue; }
      if (cur && !pendingE.some((x) => x.trim() === "e") && cur.last >= 1000 && val < 1000) { cur.total += val; cur.last = val; pendingE = []; continue; }
      flush(); out.push(...pendingE); pendingE = [];
      cur = { total: val, last: val }; continue;
    }
    if (cur && w === "e" && pendingE.every((x) => !x.trim())) { pendingE.push(tk); continue; }
    flush(); out.push(...pendingE); pendingE = [];
    out.push(tk);
  }
  flush(); out.push(...pendingE);
  return out.join("");
}
const order = (n: number) => (n >= 1000 ? 4 : n >= 100 ? 3 : n >= 10 ? 2 : 1);

const INCOME_VERBS = /\b(recebi|ganhei|entrou|entraram|caiu|cairam|receita|vendi|faturei|me pagaram|me pagou|depositaram|reembolsaram|salario)\b/;
const EXPENSE_VERBS = /\b(gastei|paguei|comprei|torrei|saiu|despesa|gasto|pago|debitou|assinei|abasteci|almocei|jantei|pedi)\b/;
const MONEY_UNIT = "(?:reais|real|conto|contos|pila|pilas|mangos?|r\\$)";
const NUM = "(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)";

function findAmount(t: string): { value: number; start: number; end: number } | null {
  const cands: { value: number; start: number; end: number; score: number }[] = [];
  const re = new RegExp(`(r\\$\\s*)?${NUM}(\\s*${MONEY_UNIT})?(?:\\s*(?:e|com)\\s*(\\d{1,2})\\s*(centavos?)?)?(\\s*centavos?)?`, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const [all, rs, num, unit, cents, centsWord, onlyCents] = m;
    const before = t.slice(Math.max(0, m.index - 6), m.index);
    if (/\bdia\s*$/.test(before)) continue; // "dia 3" is a date
    let value = parseMoney(num);
    if (value == null) continue;
    let end = m.index + all.length;
    if (onlyCents && !unit) value = value / 100;
    else if (cents != null && (unit || centsWord || !/[.,]/.test(num))) value = Math.floor(value) + Number(cents.padEnd(2, "0").slice(0, 2)) / 100;
    else if (cents != null) end = m.index + all.indexOf(cents) - 1; // "50,00 e 3" → ignore the trailing number
    // When the "e 97" part didn't apply, don't eat it.
    if (cents != null && !(unit || centsWord || !/[.,]/.test(num))) end = m.index + (rs ?? "").length + num.length + (unit ?? "").length;
    cands.push({ value: round2(value), start: m.index, end, score: (rs || unit ? 2 : 0) + (centsWord || onlyCents ? 1 : 0) });
  }
  if (!cands.length) return null;
  cands.sort((a, b) => b.score - a.score || a.start - b.start);
  return cands[0];
}

const WEEKDAYS = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];
function findDate(t: string, now: Date): { date: string; words: RegExp[] } {
  const d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const at = (n: number) => ymdOf(new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + n));
  if (/\banteontem\b/.test(t)) return { date: at(-2), words: [/\banteontem\b/] };
  if (/\bontem\b/.test(t)) return { date: at(-1), words: [/\bontem\b/] };
  const dm = t.match(/\bdia (\d{1,2})(?:\/(\d{1,2}))?\b/);
  if (dm) {
    const day = Number(dm[1]); let month = dm[2] ? Number(dm[2]) - 1 : d0.getMonth(); let year = d0.getFullYear();
    let d = new Date(year, month, day);
    if (d > d0) { if (dm[2]) year--; else month--; d = new Date(year, month, day); }
    if (day >= 1 && day <= 31) return { date: ymdOf(d), words: [/\bdia \d{1,2}(\/\d{1,2})?\b/] };
  }
  for (let i = 0; i < 7; i++) {
    const re = new RegExp(`\\b(?:na |no |nesta |nessa |essa |esta |ultima |ultimo |passada )?${WEEKDAYS[i]}(?:-feira| feira)?(?: passada)?\\b`);
    if (re.test(t)) {
      let back = (d0.getDay() - i + 7) % 7; if (back === 0) back = 7;
      return { date: at(-back), words: [re] };
    }
  }
  return { date: at(0), words: [/\bhoje\b/] };
}

function findCategory(t: string, kind: TxKind) {
  const cats = kind === "income" ? INCOME_CATS : EXPENSE_CATS;
  let best: { cat: string; word: string; idx: number } | null = null;
  // Longer keywords first so "mercado livre" wins over "mercado".
  const pairs = cats.flatMap((c) => c.words.map((w) => ({ cat: c.name, w }))).sort((a, b) => b.w.length - a.w.length);
  let brand: string | null = null;
  for (const { cat, w } of pairs) {
    const m = new RegExp(`(^|[^a-z0-9])${w.replace(/ /g, "\\s+")}($|[^a-z0-9])`).exec(t);
    if (!m) continue;
    if (!best) best = { cat, word: w, idx: m.index };
    if (!brand && BRANDS[w]) { brand = BRANDS[w]; best = { cat, word: w, idx: m.index }; }
  }
  return { category: best?.cat ?? (kind === "income" ? "Outras receitas" : "Outros"), brand, word: best?.word ?? null };
}

const STOP = new Set(["gastei", "paguei", "comprei", "torrei", "recebi", "ganhei", "entrou", "caiu", "hoje", "ontem", "anteontem", "reais", "real", "centavos", "centavo", "conto", "contos", "pila", "pilas", "r$", "de", "do", "da", "dos", "das", "no", "na", "nos", "nas", "num", "numa", "em", "com", "um", "uma", "uns", "umas", "o", "a", "os", "as", "e", "pra", "para", "pro", "por", "foi", "que", "eu", "mais", "agora", "gasto", "despesa", "receita", "lancar", "lanca", "anota", "anotar", "coloca", "registra", "dia", "pelo", "pela", "valor", "mangos"]);

export type ParsedTx = { kind: TxKind; amount: number; date: string; category: string; description: string; accountId: string | null };

/** Turns a spoken or typed sentence into a transaction. Returns null when no amount is found. */
export function parseTx(input: string, accounts: Pick<Account, "id" | "name" | "kind">[] = [], now = new Date()): ParsedTx | null {
  const t = wordsToDigits(norm(input).replace(/[!?;]/g, " ").replace(/\s+/g, " ").trim())
    .replace(/(\d+(?:,\d+)?)(?:\s*mil|\s+1000)\b/g, (_, n: string) => String(Math.round(Number(n.replace(",", ".")) * 1000)));
  const amt = findAmount(t);
  if (!amt) return null;
  const kind: TxKind = INCOME_VERBS.test(t) && !EXPENSE_VERBS.test(t.slice(0, 12)) ? "income" : "expense";
  const { date, words } = findDate(t, now);
  const { category, brand } = findCategory(t, kind);

  // Account: by name ("no nubank"), or by kind ("no cartão", "em dinheiro", "no pix" → checking).
  let accountId: string | null = null; let accWords: RegExp | null = null;
  for (const a of [...accounts].sort((x, y) => y.name.length - x.name.length)) {
    const n = norm(a.name).trim(); if (!n) continue;
    const re = new RegExp(`(?:(?:no|na|pelo|pela|do|da|com o|com a|via)\\s+)?${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`);
    if (re.test(t)) { accountId = a.id; accWords = re; break; }
  }
  if (!accountId) {
    const byKind: [RegExp, Account["kind"]][] = [[/\b(?:no |com o |pelo )?cartao(?: de credito)?\b|\bno credito\b/, "cartao"], [/\b(?:em |no |com )dinheiro\b|\bem especie\b/, "carteira"], [/\b(?:no |via |por )?pix\b|\bno debito\b/, "corrente"]];
    for (const [re, k] of byKind) { const a = accounts.find((x) => x.kind === k); if (re.test(t)) { accWords = re; if (a) accountId = a.id; break; } }
  }

  // Description: the brand if there is one; otherwise what's left after removing amount, date and filler words.
  let description = brand ?? "";
  if (!description) {
    let rest = t.slice(0, amt.start) + " " + t.slice(amt.end);
    for (const w of words) rest = rest.replace(w, " ");
    if (accWords) rest = rest.replace(accWords, " ");
    rest = rest.replace(/\b(?:na |no |nesta |nessa )?(?:segunda|terca|quarta|quinta|sexta|sabado|domingo)(?:-feira| feira)?(?: passada)?\b/g, " ");
    rest = rest.replace(/\b(me pagaram|me pagou|com o cliente)\b/g, (m) => (m.includes("cliente") ? "cliente" : " "));
    const toks = rest.split(/\s+/).filter(Boolean).filter((w) => !/^\d/.test(w));
    while (toks.length && STOP.has(toks[0])) toks.shift();
    while (toks.length && STOP.has(toks[toks.length - 1])) toks.pop();
    const filtered = toks.filter((w, i) => !(["gastei", "paguei", "comprei", "recebi", "ganhei", "reais", "real", "centavos", "hoje"].includes(w)) || i > 0);
    description = recoverAccents(input, filtered.join(" ")).slice(0, 60);
  }
  if (!description) description = category;
  if (!brand) description = description.charAt(0).toUpperCase() + description.slice(1);
  return { kind, amount: amt.value, date, category, description, accountId };
}

/** The parser works without accents; this puts back the original spelling ("almoco" → "almoço"). */
function recoverAccents(original: string, plain: string) {
  if (!plain) return plain;
  const words = original.split(/\s+/);
  return plain.split(" ").map((p) => words.find((w) => norm(w).replace(/[.,!?]/g, "") === p)?.replace(/[.,!?]/g, "") ?? p).join(" ");
}

/* ---------------- questions to the assistant ---------------- */
export type Period = { from: string; to: string; label: string };
export function periodFrom(t: string, now = new Date()): Period {
  const d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const at = (n: number) => ymdOf(new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + n));
  if (/\bhoje\b/.test(t)) return { from: at(0), to: at(0), label: "hoje" };
  if (/\bontem\b/.test(t)) return { from: at(-1), to: at(-1), label: "ontem" };
  if (/semana passada/.test(t)) { const k = (d0.getDay() + 6) % 7; return { from: at(-k - 7), to: at(-k - 1), label: "na semana passada" }; }
  if (/\bsemana\b/.test(t)) { const k = (d0.getDay() + 6) % 7; return { from: at(-k), to: at(0), label: "nesta semana" }; }
  if (/mes passado/.test(t)) { const ym = shiftYm(ymOf(d0), -1); return { from: `${ym}-01`, to: `${ym}-${daysInYm(ym)}`, label: "no mês passado" }; }
  if (/\bano\b/.test(t)) return { from: `${d0.getFullYear()}-01-01`, to: at(0), label: "neste ano" };
  const ym = ymOf(d0);
  return { from: `${ym}-01`, to: at(0), label: "neste mês" };
}
export const isQuestion = (input: string) => /\?|^\s*(quanto|qual|quais|como|onde|tenho|to |estou|resumo|saldo|me mostra|mostra)/.test(norm(input)) && !/^\s*(gastei|paguei|comprei|recebi|ganhei)/.test(norm(input));
export function categoryIn(t: string): string | null {
  const n = norm(t);
  for (const c of [...EXPENSE_CATS, ...INCOME_CATS]) {
    if (n.includes(norm(c.name))) return c.name;
    if (c.words.some((w) => new RegExp(`\\b${w}\\b`).test(n))) return c.name;
  }
  return null;
}

/** True when a sentence reads like a money entry ("gastei 30 no almoço", "recebi 500"). */
export const looksLikeTx = (input: string) => {
  const t = norm(input);
  return (EXPENSE_VERBS.test(t) || INCOME_VERBS.test(t)) && parseTx(input) !== null;
};
