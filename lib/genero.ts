/** Sem React: usado no site e nas rotas do servidor (IA). */
/** Gênero do mascote: "m" (o Tito, o Guga) ou "f" (a Tita, a Nina). */
export type BotGender = "m" | "f";
const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
// Nomes que terminam em "a" mas são de menino (apelidos de Gustavo, Lucas…).
const MASC_A = new Set(["guga", "luca", "joshua", "nikita", "jesua", "elisha", "sasha", "misha", "dima", "kuka", "zeca", "juca", "tuca"]);
// Nomes de menina que não terminam em "a".
const FEM = new Set(["isabel", "bel", "mel", "raquel", "ester", "ruth", "rute", "beatriz", "bia", "lis", "liz", "luz", "flor", "iris", "isis", "nicole", "alice", "jade", "yasmin", "carmen", "miriam", "ingrid", "kim", "lili", "mimi", "lulu", "dede", "babi", "dani", "gabi", "cris", "malu", "lu", "ju", "nati", "rafa", "pri", "ani", "ane", "elis", "mary", "suzy", "sue", "joy", "lady", "princesa", "baby", "minnie", "nenem", "maite", "ines", "noemi", "abigail", "rachel", "esther", "sol", "clarice", "denise", "aline", "simone", "michele", "gisele", "lori", "ivy", "cleo", "zoe", "chloe"]);
/** Adivinha pelo nome: termina em "a" = menina (com exceções como Guga), senão menino. */
export function guessGender(name: unknown): BotGender {
  const n = fold(String(name || ""));
  if (!n) return "m";
  const first = n.split(" ")[0];
  if (MASC_A.has(first)) return "m";
  if (FEM.has(first)) return "f";
  return /a$/.test(first) ? "f" : "m";
}
export const isGender = (v: unknown): v is BotGender => v === "m" || v === "f";
/** Gênero guardado na conta (bot_gender) ou, se não tiver, adivinhado pelo nome. */
export const genderOf = (name: unknown, saved?: unknown): BotGender => (isGender(saved) ? saved : guessGender(name));

