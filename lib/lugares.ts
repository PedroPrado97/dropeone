/** Sugestões de lugar enquanto a pessoa digita: cidades do Brasil (public/cidades.txt), estados, países
 *  e as cidades mais visitadas do mundo. Ex.: "bel" → Belo Horizonte, Belém, Bélgica… */
import { fold } from "./feriadosLocais";
import type { City } from "./plano";

export type Lugar = { label: string; sub: string; kind: "cidade" | "estado" | "pais" | "mundo" };

export const UFS: Record<string, string> = {
  AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia", CE: "Ceará", DF: "Distrito Federal", ES: "Espírito Santo",
  GO: "Goiás", MA: "Maranhão", MT: "Mato Grosso", MS: "Mato Grosso do Sul", MG: "Minas Gerais", PA: "Pará", PB: "Paraíba", PR: "Paraná",
  PE: "Pernambuco", PI: "Piauí", RJ: "Rio de Janeiro", RN: "Rio Grande do Norte", RS: "Rio Grande do Sul", RO: "Rondônia", RR: "Roraima",
  SC: "Santa Catarina", SP: "São Paulo", SE: "Sergipe", TO: "Tocantins",
};

const CODES = ("AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ " +
  "DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI " +
  "KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE " +
  "PG PH PK PL PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TZ UA UG US UY " +
  "UZ VA VC VE VN VU WS YE ZA ZM ZW HK MO PR AW CW GF GP MQ").split(" ");

let countries: string[] | null = null;
export function paises(): string[] {
  if (countries) return countries;
  try {
    const dn = new Intl.DisplayNames(["pt-BR"], { type: "region" });
    countries = CODES.map((c) => dn.of(c) || c).filter((n) => n.length > 2);
  } catch { countries = ["Argentina", "Chile", "Uruguai", "Paraguai", "Portugal", "Espanha", "França", "Itália", "Estados Unidos", "México", "Bélgica"]; }
  return countries;
}

/** Cidades fora do Brasil que mais aparecem em viagem de brasileiro. */
const MUNDO: [string, string][] = [
  ["Buenos Aires", "Argentina"], ["Bariloche", "Argentina"], ["Mendoza", "Argentina"], ["Ushuaia", "Argentina"], ["Santiago", "Chile"],
  ["Atacama (San Pedro)", "Chile"], ["Montevidéu", "Uruguai"], ["Punta del Este", "Uruguai"], ["Assunção", "Paraguai"], ["Ciudad del Este", "Paraguai"],
  ["Lima", "Peru"], ["Cusco", "Peru"], ["Bogotá", "Colômbia"], ["Cartagena", "Colômbia"], ["Medellín", "Colômbia"], ["Cancún", "México"],
  ["Cidade do México", "México"], ["Punta Cana", "República Dominicana"], ["Havana", "Cuba"], ["Orlando", "Estados Unidos"], ["Miami", "Estados Unidos"],
  ["Nova York", "Estados Unidos"], ["Las Vegas", "Estados Unidos"], ["Los Angeles", "Estados Unidos"], ["San Francisco", "Estados Unidos"],
  ["Toronto", "Canadá"], ["Vancouver", "Canadá"], ["Lisboa", "Portugal"], ["Porto", "Portugal"], ["Madri", "Espanha"], ["Barcelona", "Espanha"],
  ["Sevilha", "Espanha"], ["Paris", "França"], ["Nice", "França"], ["Londres", "Reino Unido"], ["Edimburgo", "Reino Unido"], ["Dublin", "Irlanda"],
  ["Roma", "Itália"], ["Milão", "Itália"], ["Veneza", "Itália"], ["Florença", "Itália"], ["Amsterdã", "Países Baixos"], ["Bruxelas", "Bélgica"],
  ["Berlim", "Alemanha"], ["Munique", "Alemanha"], ["Viena", "Áustria"], ["Praga", "Tchéquia"], ["Budapeste", "Hungria"], ["Zurique", "Suíça"],
  ["Genebra", "Suíça"], ["Atenas", "Grécia"], ["Santorini", "Grécia"], ["Istambul", "Turquia"], ["Dubai", "Emirados Árabes Unidos"],
  ["Cairo", "Egito"], ["Cidade do Cabo", "África do Sul"], ["Marrakech", "Marrocos"], ["Tóquio", "Japão"], ["Bangkok", "Tailândia"],
  ["Bali", "Indonésia"], ["Sydney", "Austrália"], ["Pequim", "China"], ["Xangai", "China"], ["Seul", "Coreia do Sul"], ["Maldivas", "Maldivas"],
];

/** Até `n` sugestões para o texto digitado (a partir de 2 letras). */
export function buscarLugares(q: string, cities: City[], n = 8): Lugar[] {
  const t = fold(q.replace(/[,(].*$/, ""));
  if (t.length < 2) return [];
  const score = (name: string) => { const f = fold(name); return f.startsWith(t) ? 0 : f.split(/[\s-]+/).some((w) => w.startsWith(t)) ? 1 : -1; };
  const caps: Lugar[] = [], estados: Lugar[] = [], ps: Lugar[] = [], mundo: Lugar[] = [], outras: [number, Lugar][] = [];
  for (const c of cities) {
    const s = score(c.name); if (s < 0) continue;
    const l: Lugar = { label: `${c.name}, ${c.uf}`, sub: c.cap ? "capital" : "cidade", kind: "cidade" };
    if (c.cap && s === 0) caps.push(l); else outras.push([s * 100 + c.name.length, l]);
  }
  for (const [uf, nome] of Object.entries(UFS)) if (score(nome) >= 0 || fold(uf) === t) estados.push({ label: nome, sub: "estado", kind: "estado" });
  for (const p of paises()) if (score(p) === 0) ps.push({ label: p, sub: "país", kind: "pais" });
  for (const [c, p] of MUNDO) if (score(c) >= 0) mundo.push({ label: `${c}, ${p}`, sub: "cidade", kind: "mundo" });
  outras.sort((a, b) => a[0] - b[0]);
  const all = [...caps, ...estados, ...ps.slice(0, 3), ...mundo.slice(0, 3), ...outras.map((x) => x[1])];
  const seen = new Set<string>();
  return all.filter((l) => !seen.has(l.label) && seen.add(l.label)).slice(0, n);
}
