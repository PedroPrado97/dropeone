import { day0, findDate, strip, type Suggestion } from "./inbox";
import { parseMoney } from "./finance";

/**
 * "Mensagem completa": quando um texto fala de várias coisas ao mesmo tempo (datas, gastos, viagem, gasolina),
 * aqui ele é quebrado em partes: Agenda/Calendário, Tarefas e Finanças. Tudo por regras, sem IA paga.
 * Sem React aqui (testável com node --experimental-strip-types).
 */

export type City = { name: string; uf: string; lat: number; lon: number; cap: boolean };
export type Cost = { id: string; label: string; amount: number };
export type Fuel = {
  car: string | null;
  /** km por litro na estrada. */
  kmL: number;
  from: City | null;
  to: City | null;
  /** Distância só de ida, em linha reta (a tela troca pela distância da estrada quando consegue). */
  straightKm: number | null;
  etanol: boolean;
};
export type PlanTask = { id: string; title: string; due: Date | null };
export type PlanEvent = Suggestion & { id: string };
export type Plano = {
  title: string;
  events: PlanEvent[];
  tasks: PlanTask[];
  costs: Cost[];
  fuel: Fuel | null;
  /** Primeiro dia (para o prazo da meta em Finanças). */
  firstDay: Date | null;
};

const ESTADOS: Record<string, string> = {
  acre: "AC", alagoas: "AL", amapa: "AP", amazonas: "AM", bahia: "BA", ceara: "CE", "distrito federal": "DF", "espirito santo": "ES", goias: "GO", maranhao: "MA",
  "mato grosso do sul": "MS", "mato grosso": "MT", "minas gerais": "MG", minas: "MG", para: "PA", paraiba: "PB", parana: "PR", pernambuco: "PE", piaui: "PI", "rio de janeiro": "RJ",
  "rio grande do norte": "RN", "rio grande do sul": "RS", rondonia: "RO", roraima: "RR", "santa catarina": "SC", "sao paulo": "SP", sergipe: "SE", tocantins: "TO",
};
const UFS = new Set(Object.values(ESTADOS).map((u) => u.toLowerCase()));

/* ---------------- dinheiro ---------------- */
const MONEY_RE = /r\$\s*(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?)|(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?)\s*(?:reais|real|conto|pila)\b|\b(\d{1,5},\d{2})\b/g;
type Amount = { amount: number; at: number; end: number };
function amounts(t: string): Amount[] {
  const out: Amount[] = [];
  for (const m of t.matchAll(MONEY_RE)) {
    const n = parseMoney(m[1] ?? m[2] ?? m[3]);
    if (n) out.push({ amount: n, at: m.index ?? 0, end: (m.index ?? 0) + m[0].length });
  }
  return out;
}

const EVENT_WORDS = "corrida|maratona|meia maratona|caminhada|pedal|triathlon|show|casamento|congresso|curso|workshop|palestra|prova|jogo|festa|evento|campeonato|formatura|feira|retiro|encontro|torneio|apresentacao|batizado|aniversario";
const EVENT_RE = new RegExp(`\\b(${EVENT_WORDS})\\b`, "g");
const TICKET_EVENTS = /^(show|festa|jogo|feira|evento|apresentacao)$/;

/** Dá nome a um valor olhando a palavra-chave mais próxima antes dele (e logo depois). */
function labelFor(before: string, after: string): string {
  const rules: [RegExp, string | ((m: RegExpMatchArray) => string)][] = [
    [/\btenis\b/g, "Tênis"],
    [/\binscri[cç]ao\b/g, "Inscrição"],
    [new RegExp(`\\b(${EVENT_WORDS})\\b[^.]{0,40}?\\b(custa|custar|custou|sai|saiu|vai sair|valor|e de|fica)\\b`, "g"), (m) => (TICKET_EVENTS.test(m[1]) ? "Ingresso" : "Inscrição") + ` (${m[1]})`],
    [/\b(hotel|hospedagem|pousada|airbnb|hostel|diaria)s?\b/g, "Hospedagem"],
    [/\b(passagem|passagens|onibus|aviao|voo)\b/g, "Passagem"],
    [/\bingressos?\b/g, "Ingresso"],
    [/\bpedagios?\b/g, "Pedágio"],
    [/\b(comida|alimentacao|almoco|jantar|lanche|restaurante)\b/g, "Alimentação"],
    [/\b(uber|taxi|99)\b/g, "Transporte"],
    [/\b(gasolina|combustivel|etanol|alcool|abastecer)\b/g, "Combustível"],
    [/\bcomprar\s+(?:um|uma|o|a|os|as|uns|umas)?\s*([a-z]+(?:\s+(?:de|da|do)\s+[a-z]+)?)/g, (m) => cap(m[1])],
  ];
  let best: { at: number; label: string } | null = null;
  for (const [re, l] of rules) {
    for (const m of before.matchAll(re)) {
      const at = (m.index ?? 0) + m[0].length;
      if (!best || at > best.at) best = { at, label: typeof l === "string" ? l : l(m) };
    }
  }
  if (best) return best.label;
  for (const [re, l] of rules) { const m = [...after.slice(0, 30).matchAll(re)][0]; if (m) return typeof l === "string" ? l : l(m); }
  return "Outro gasto";
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------------- carros ---------------- */
/** Consumo médio na estrada com gasolina (km/l), arredondado de testes do Inmetro. É estimativa: a pessoa pode mudar. */
const CARS: [RegExp, string, number][] = [
  [/\bhb\s?20\s?s?\b.*?\b1[.,]6\b|\bhb\s?20\s?s?\s?1[.,]6/, "HB20 1.6", 12],
  [/\bhb\s?20\s?s?\b.*?\bturbo\b/, "HB20 1.0 turbo", 14],
  [/\bhb\s?20\s?s\b/, "HB20S", 13.5],
  [/\bhb\s?20\b/, "HB20", 13.5],
  [/\bonix\b.*?\bturbo\b|\bonix plus\b/, "Onix turbo", 15],
  [/\bonix\b/, "Onix", 14.5],
  [/\bprisma\b/, "Prisma", 13],
  [/\bcobalt\b/, "Cobalt", 11.5],
  [/\bspin\b/, "Spin", 11],
  [/\btracker\b/, "Tracker", 13],
  [/\bcelta\b/, "Celta", 13.5],
  [/\bgol\b.*?\b1[.,]6\b/, "Gol 1.6", 12],
  [/\bgol\b/, "Gol", 13.5],
  [/\bvoyage\b/, "Voyage", 12.5],
  [/\bsaveiro\b/, "Saveiro", 12],
  [/\bfox\b/, "Fox", 12.5],
  [/\bup\b/, "Up", 14.5],
  [/\bpolo\b/, "Polo", 14],
  [/\bvirtus\b/, "Virtus", 13.5],
  [/\bnivus\b/, "Nivus", 13.5],
  [/\bt-?cross\b/, "T-Cross", 13],
  [/\bmobi\b/, "Mobi", 14.5],
  [/\buno\b/, "Uno", 13.5],
  [/\bpalio\b/, "Palio", 13],
  [/\bargo\b/, "Argo", 13.5],
  [/\bcronos\b/, "Cronos", 13.5],
  [/\bstrada\b/, "Strada", 12.5],
  [/\btoro\b/, "Toro", 10.5],
  [/\bpulse\b|\bfastback\b/, "Pulse/Fastback", 13.5],
  [/\bkwid\b/, "Kwid", 15],
  [/\bsandero\b.*?\b1[.,]6\b|\blogan\b.*?\b1[.,]6\b/, "Sandero/Logan 1.6", 12],
  [/\bsandero\b|\blogan\b/, "Sandero/Logan", 13.5],
  [/\bduster\b/, "Duster", 11],
  [/\bka\b.*?\b1[.,]5\b/, "Ka 1.5", 12.5],
  [/\bka\b/, "Ka", 14],
  [/\bfiesta\b/, "Fiesta", 12.5],
  [/\becosport\b/, "EcoSport", 11],
  [/\bcorolla\b/, "Corolla", 13],
  [/\byaris\b|\betios\b/, "Yaris/Etios", 13.5],
  [/\bcivic\b/, "Civic", 13],
  [/\bcity\b|\bfit\b/, "City/Fit", 13.5],
  [/\bhr-?v\b/, "HR-V", 12],
  [/\bcreta\b/, "Creta", 12],
  [/\bkicks\b/, "Kicks", 13],
  [/\brenegade\b|\bcompass\b/, "Jeep", 10.5],
  [/\bc3\b|\bc4\b|\b208\b|\b2008\b/, "Peugeot/Citroën", 13],
  [/\bmoto\b|\bmotocicleta\b|\bcg\b|\bbiz\b|\bfan\b/, "moto", 35],
];
export const DEFAULT_KML = 12;

export function findCar(t: string): { label: string; kmL: number } | null {
  for (const [re, label, kml] of CARS) if (re.test(t)) return { label, kmL: kml };
  return null;
}

/* ---------------- cidades ---------------- */
export function parseCities(txt: string): City[] {
  return txt.split("\n").filter(Boolean).map((l) => { const [name, uf, lat, lon, c] = l.split(";"); return { name, uf, lat: +lat, lon: +lon, cap: c === "1" }; });
}
let index: Map<string, City[]> | null = null, indexOf: City[] | null = null;
function cityIndex(cities: City[]) {
  if (index && indexOf === cities) return index;
  index = new Map(); indexOf = cities;
  for (const c of cities) { const k = strip(c.name).replace(/[-']/g, " "); index.set(k, [...(index.get(k) ?? []), c]); }
  return index;
}
/** Nomes de cidade que também são palavras comuns: só contam com preposição antes ("em Natal"). */
const COMMON = new Set("natal esperanca alegria paraiso pedra luz cruz central corrente bonito gloria presidente feliz vitoria sossego saudade campo alegre aurora planalto palmas formosa jardim boa vista nova uniao bom jesus america serra areia cristal triunfo progresso".split(" "));
const PREP = /\b(?:em|para|pra|pro|ate|de|da|do|a|moro em|sou de)\s*$/;

type CityHit = { city: City; at: number; role: "origin" | "dest" | "?" };
export function findCities(raw: string, cities: City[]): CityHit[] {
  const idx = cityIndex(cities);
  const t = strip(raw).replace(/[-']/g, " ");
  const words = [...t.matchAll(/[a-z0-9]+/g)];
  const hits: CityHit[] = [];
  for (let i = 0; i < words.length; i++) {
    for (let n = Math.min(6, words.length - i); n >= 1; n--) {
      const key = words.slice(i, i + n).map((w) => w[0]).join(" ");
      const list = idx.get(key);
      if (!list) continue;
      const at = words[i].index ?? 0;
      const before = t.slice(Math.max(0, at - 14), at);
      const origCap = /[A-ZÀ-Ú]/.test(raw.charAt(at));
      const hasPrep = PREP.test(before);
      if (key.length < 3 || (!hasPrep && (COMMON.has(key) || !origCap)) || (COMMON.has(key) && !hasPrep && n === 1)) continue;
      // Estado logo depois: "Itabuna Bahia", "Itabuna, BA", "Itabuna-BA"
      const after = t.slice((words[i + n - 1].index ?? 0) + words[i + n - 1][0].length).replace(/^[\s,/]+/, "");
      let uf: string | null = null;
      const w2 = after.match(/^([a-z]{2})\b/);
      if (w2 && UFS.has(w2[1])) uf = w2[1].toUpperCase();
      else for (const [nome, u] of Object.entries(ESTADOS)) if (after.startsWith(nome + " ") || after === nome || after.startsWith(nome + ",") || after.startsWith(nome + ".")) { uf = u; break; }
      const pick = (uf && list.find((c) => c.uf === uf)) || null;
      const pre = t.slice(Math.max(0, at - 24), at);
      const role = /\b(moro em|moro na cidade de|sou de|saio de|saindo de|partindo de|daqui de|aqui em|aqui de|da cidade de)\s*$/.test(pre) ? "origin"
        : /\b(em|para|pra|pro|ate|na cidade de)\s*$/.test(pre) ? "dest" : "?";
      hits.push({ city: pick ?? (list.length === 1 ? list[0] : (list.find((c) => c.cap) ?? list[0])), at, role });
      // guarda as outras opções de mesmo nome para desempatar pelo estado da outra cidade
      (hits[hits.length - 1] as CityHit & { all?: City[] }).all = pick ? [pick] : list;
      i += n - 1;
      break;
    }
  }
  // Mesmo nome em vários estados: prefere o estado da outra cidade citada.
  const ufs = hits.filter((h) => (h as CityHit & { all?: City[] }).all?.length === 1).map((h) => h.city.uf);
  for (const h of hits) { const all = (h as CityHit & { all?: City[] }).all; if (all && all.length > 1) h.city = all.find((c) => ufs.includes(c.uf)) ?? h.city; }
  return hits;
}

export function straightKm(a: City, b: City) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
/** Sem a rota exata, a estrada costuma ser uns 35% maior que a linha reta. */
export const ROAD_FACTOR = 1.35;

/** Conta da gasolina: km (ida) × 2 se ida e volta ÷ km/l × preço. */
export function fuelCost(kmOneWay: number, kmL: number, price: number, roundTrip = true) {
  const km = kmOneWay * (roundTrip ? 2 : 1);
  const liters = kmL > 0 ? km / kmL : 0;
  return { km, liters, cost: Math.round(liters * price * 100) / 100 };
}

/* ---------------- a mensagem ---------------- */
const FUEL_RE = /\b(gasolina|combustivel|etanol|alcool|abastec\w*|tanque|litros?)\b/;
const MONEY_WORDS = /\b(gast\w*|custa\w*|custo|pagar|paguei|comprar|preco|valor|reais|r\$|orcamento)\b|r\$/;

/** Barato de checar: a mensagem fala de dinheiro E de data (ou de gasolina), e é comprida o bastante? */
export function isRich(text: string, now = new Date()): boolean {
  const t = strip(text);
  if (t.length < 40) return false;
  const money = amounts(t).length, fuel = FUEL_RE.test(t) && MONEY_WORDS.test(t);
  const date = findDate(text, now);
  const areas = (money || fuel ? 1 : 0) + (date?.strong ? 1 : 0) + (/\b(preciso|tenho que|comprar)\b/.test(t) ? 1 : 0);
  return (fuel && (!!date || money > 0)) || (money >= 2 && areas >= 2) || (money >= 1 && !!date?.strong && t.length > 90);
}

let n = 0;
const nid = () => `p${++n}`;

/** Quebra a mensagem em partes. cities = lista de /cidades.txt (pode vir vazia enquanto carrega). */
export function plan(text: string, now = new Date(), cities: City[] = []): Plano {
  const raw = text.trim();
  const t = strip(raw);
  const date = findDate(raw, now);
  const hits = cities.length ? findCities(raw, cities) : [];
  const origin = hits.find((h) => h.role === "origin")?.city ?? null;
  const dest = hits.find((h) => h.role === "dest" && h.city !== origin && h.city.name !== origin?.name)?.city
    ?? hits.find((h) => h.city.name !== origin?.name)?.city ?? null;
  const evWord = [...t.matchAll(EVENT_RE)].map((m) => m[1]).find((w) => w !== "aniversario") ?? null;
  const travels = !!dest && (!!origin || /\b(viaj\w*|viagem|outra cidade|pra la|para la|ida e volta|estrada)\b/.test(t) || FUEL_RE.test(t));
  const where = dest ? ` em ${dest.name}` : "";
  const title = evWord ? cap(evWord) + where : dest ? `Viagem para ${dest.name}` : "Plano";

  const events: PlanEvent[] = [];
  let first: Date | null = null;
  if (date) {
    const start = new Date(date.start); start.setHours(9, 0);
    const end = date.end ? new Date(date.end) : undefined;
    first = day0(start);
    // O dia do evento em si: "a corrida acontece dia 18", "corrida dia 18"
    let evDay: Date | null = null;
    if (evWord && end) {
      const m = t.match(new RegExp(`\\b${evWord}\\b[^.!?]{0,40}?\\bdia\\s+(\\d{1,2})\\b`)) ?? t.match(new RegExp(`\\bdia\\s+(\\d{1,2})\\b[^.!?]{0,25}?\\b${evWord}\\b`));
      if (m) {
        for (let d = new Date(first); d <= end; d.setDate(d.getDate() + 1)) if (d.getDate() === +m[1]) { evDay = new Date(d); break; }
      }
    }
    const at = (d: Date) => { const x = new Date(d); x.setHours(9, 0); return x; };
    const trip = (e?: Date): PlanEvent => ({ id: nid(), dest: "agenda", title: dest ? `Viagem para ${dest.name}${evWord && !evDay ? ` (${evWord})` : ""}` : title, label: "Viagem", icon: "send", start, end: e, hasTime: false, kind: "reminder", cat: "viagem" });
    const ev = (d: Date, e?: Date): PlanEvent => ({ id: nid(), dest: "agenda", title, label: "Compromisso", icon: "meet", start: at(d), end: e, hasTime: false, kind: "meeting", cat: "especial" });
    if (end) {
      if (travels) events.push(trip(end));
      if (evWord && evDay) events.push(ev(evDay));
      else if (evWord && !travels) events.push(ev(start, end));
      else if (!travels && !evWord) events.push({ ...trip(end), title, label: "Evento", cat: "especial" });
    } else if (evWord) events.push(ev(start));
    else if (travels) events.push(trip());
    // Lembrete na véspera (se ainda dá tempo).
    const eve = new Date(first); eve.setDate(eve.getDate() - 1); eve.setHours(19, 0);
    if (eve > now) {
      const what = travels ? `viagem para ${dest!.name} amanhã. Arrumar a mala!` : `amanhã tem ${title}`;
      events.push({ id: nid(), dest: "agenda", title: `Lembrete: ${what}`, label: "Lembrete", icon: "sun", start: eve, hasTime: true, kind: "reminder", cat: "especial" });
    }
  }

  // Tarefas: "preciso comprar um tênis", "tenho que reservar o hotel"
  const tasks: PlanTask[] = [];
  const due = first ? new Date(first.getTime() - 86400000) : null;
  for (const m of t.matchAll(/\b(?:preciso|tenho que|tenho de|vou ter que|nao posso esquecer de|lembrar de)\s+(?:de\s+)?(comprar|reservar|pagar|fazer|levar|separar|alugar|trocar|renovar|agendar|marcar)\s+(?:um|uma|o|a|os|as|uns|umas)?\s*([a-z]+(?:\s+(?:de|da|do)\s+[a-z]{3,})?)/g)) {
    const thing = m[2].replace(/\s+de$/, "");
    const orig = raw.normalize("NFC");
    // Recupera o acento do texto original ("tenis" → "tênis").
    const i = strip(orig).indexOf(thing, m.index);
    const pretty = i >= 0 ? orig.slice(i, i + thing.length) : thing;
    const title2 = `${cap(m[1])} ${pretty}${evWord ? ` (${evWord})` : ""}`;
    if (!tasks.some((x) => strip(x.title) === strip(title2))) tasks.push({ id: nid(), title: title2, due });
  }

  // Gastos (sem repetir o mesmo valor com o mesmo nome, e o valor citado duas vezes conta uma vez).
  const costs: Cost[] = [];
  const am = amounts(t);
  am.forEach((a, k) => {
    const before = t.slice(k ? am[k - 1].end : 0, a.at);
    const label = labelFor(before, t.slice(a.end));
    if (costs.some((c) => c.amount === a.amount)) return;
    costs.push({ id: nid(), label, amount: a.amount });
  });

  let fuel: Fuel | null = null;
  if (FUEL_RE.test(t) || (travels && origin)) {
    const car = findCar(t);
    const etanol = /\b(etanol|alcool)\b/.test(t) && !/\bgasolina\b/.test(t);
    const kmL = (car?.kmL ?? DEFAULT_KML) * (etanol ? 0.7 : 1);
    fuel = { car: car?.label ?? null, kmL: Math.round(kmL * 10) / 10, from: origin, to: dest, straightKm: origin && dest ? straightKm(origin, dest) : null, etanol };
    // "gasolina" com valor já dito não vira cálculo duplicado
    const ci = costs.findIndex((c) => c.label === "Combustível");
    if (ci >= 0) fuel = null;
  }

  return { title, events, tasks, costs, fuel, firstDay: first };
}
