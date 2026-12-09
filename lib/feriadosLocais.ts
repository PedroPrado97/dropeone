/**
 * Feriados estaduais e municipais. Sem React aqui.
 *
 * Estaduais: lista fixa abaixo (leis estaduais; datas que não mudam de ano para ano).
 * Municipais: public/feriados-municipais.txt, uma cidade por linha: "Nome;UF;DDMM=Nome|DDMM=Nome".
 * Gerado a partir do repositório aberto joaopbini/feriados-brasil (licença MIT), anos 2025 e 2026,
 * guardando só as datas fixas (as que caem no mesmo dia todo ano) e tirando as que já são nacionais.
 * Cobre cerca de 3.800 das 5.570 cidades. Quem não estiver na lista recebe só os estaduais.
 */
import { iso, type Mark } from "./calendar";

type Rule = [ddmm: string, name: string];

export const STATE_HOLIDAYS: Record<string, Rule[]> = {
  AC: [["2001", "Dia do Católico"], ["2301", "Dia do Evangélico"], ["0803", "Dia da Mulher"], ["1506", "Aniversário do Acre"], ["0608", "Revolução Acreana"], ["0509", "Dia da Amazônia"]],
  AL: [["2406", "São João"], ["2906", "São Pedro"], ["1609", "Emancipação de Alagoas"], ["3011", "Dia do Evangélico"]],
  AM: [["0509", "Elevação do Amazonas"], ["0812", "N. Sra. da Conceição"]],
  AP: [["1903", "São José"], ["1505", "Dia de Cabralzinho"], ["2507", "São Tiago"], ["1309", "Criação do Amapá"], ["3011", "Dia do Evangélico"]],
  BA: [["0207", "Independência da Bahia"]],
  CE: [["2503", "Data Magna do Ceará"]],
  DF: [["3011", "Dia do Evangélico"]],
  MA: [["2807", "Adesão do Maranhão"]],
  MS: [["1110", "Criação do MS"]],
  PA: [["1508", "Adesão do Pará"], ["0812", "N. Sra. da Conceição"]],
  PB: [["2607", "Homenagem a João Pessoa"], ["0508", "Fundação da Paraíba"]],
  PE: [["0603", "Revolução Pernambucana"], ["2406", "São João"]],
  PI: [["1910", "Dia do Piauí"]],
  RJ: [["2304", "Dia de São Jorge"]],
  RN: [["0310", "Mártires de Cunhaú e Uruaçu"]],
  RO: [["0401", "Criação de Rondônia"], ["1806", "Dia do Evangélico"]],
  RR: [["0510", "Criação de Roraima"]],
  RS: [["2009", "Revolução Farroupilha"]],
  SC: [["1108", "Dia de Santa Catarina"]],
  SE: [["0807", "Emancipação de Sergipe"]],
  SP: [["0907", "Revolução Constitucionalista"]],
  TO: [["0809", "N. Sra. da Natividade"], ["0510", "Criação do Tocantins"]],
};

export const UFS = Object.keys(STATE_HOLIDAYS).concat(["ES", "GO", "MG", "MT", "PR"]).sort();

/** "Curitiba;PR" -> { name: "Curitiba", uf: "PR" }. */
export function parseCity(c: string | null | undefined) {
  if (!c) return null;
  const [name, uf] = c.split(";");
  return name && uf ? { name, uf } : null;
}
export const cityLabel = (c: string | null | undefined) => { const p = parseCity(c); return p ? `${p.name} (${p.uf})` : ""; };

/** Tira acentos e caixa, para comparar nomes de cidade. */
export const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Lê o arquivo dos municípios: chave "nome;UF" (sem acento) -> regras. */
export function parseMunicipal(txt: string): Map<string, Rule[]> {
  const out = new Map<string, Rule[]>();
  for (const line of txt.split("\n")) {
    const [name, uf, rules] = line.split(";");
    if (!name || !uf || !rules) continue;
    out.set(`${fold(name)};${uf}`, rules.split("|").map((r) => { const i = r.indexOf("="); return [r.slice(0, i), r.slice(i + 1)] as Rule; }));
  }
  return out;
}

let munP: Promise<Map<string, Rule[]>> | null = null;
/** Baixa a lista de feriados municipais uma vez só (fica guardada enquanto o site está aberto). */
export const loadMunicipal = () => (munP ??= fetch("/feriados-municipais.txt").then((r) => r.text()).then(parseMunicipal).catch(() => { munP = null; return new Map(); }));

export type LocalMark = Mark & { local: "estado" | "cidade" };

/** Feriados do estado e da cidade num ano. Nunca repete uma data que já é feriado nacional (nacionais passados em `skip`). */
export function localHolidays(y: number, city: string | null | undefined, mun: Map<string, Rule[]> | null, skip: Set<string> = new Set()): LocalMark[] {
  const p = parseCity(city);
  if (!p) return [];
  const out: LocalMark[] = [], seen = new Set(skip);
  const push = (rules: Rule[] | undefined, local: LocalMark["local"]) => {
    for (const [ddmm, label] of rules ?? []) {
      const date = iso(y, +ddmm.slice(2) - 1, +ddmm.slice(0, 2));
      if (seen.has(date)) continue;
      seen.add(date);
      out.push({ id: `loc-${local}-${date}`, date, label: cleanName(label, p.name), cat: "feriado", local });
    }
  };
  push(mun?.get(`${fold(p.name)};${p.uf}`), "cidade");
  push(STATE_HOLIDAYS[p.uf], "estado");
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** "Feriado municipal" vira "Feriado de Curitiba"; nomes longos demais são encurtados. */
function cleanName(label: string, city: string) {
  const l = label.replace(/\s+/g, " ").trim();
  if (/^feriado municipal$/i.test(l)) return `Feriado de ${city}`;
  if (/^anivers[aá]rio( da cidade| do munic[ií]pio)?$/i.test(l)) return `Aniversário de ${city}`;
  return l.length > 60 ? l.slice(0, 57).trimEnd() + "…" : l;
}
