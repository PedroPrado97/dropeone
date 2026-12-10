/** Dropinho's lines. {n} is replaced by the user's name. Translations live in lib/i18n (t). */
import { t } from "./i18n";
type Period = "madrugada" | "manha" | "tarde" | "noite";
export const period = (h: number): Period => (h < 5 ? "madrugada" : h < 12 ? "manha" : h < 18 ? "tarde" : "noite");

const BY_PERIOD: Record<Period, string[]> = {
  madrugada: [
    "Ainda acordado, {n}?", "Madrugada criativa ou insônia?", "As melhores ideias aparecem agora, né?",
    "Anota aí e vai dormir, eu guardo tudo.", "O mundo dormindo e a gente aqui.", "Café ou chá a essa hora?",
    "Só mais uma coisinha e cama, combinado?", "Silêncio bom pra pensar, hein.", "Ei, corujão. O que tá na cabeça?",
    "Joga na caixa de entrada e descansa.",
  ],
  manha: [
    "Bom dia, {n}!", "Bom dia! O que vamos fazer hoje?", "Café tomado? Bora começar.", "Dia novo, caixa nova.",
    "Qual é a primeira coisa de hoje?", "Bom dia! Uma tarefa de cada vez.", "Manhã é hora de fazer o difícil primeiro.",
    "Acordei animado. E você?", "Bom dia! Tô pronto quando você estiver.", "Que tal escolher as 3 prioridades do dia?",
  ],
  tarde: [
    "Boa tarde, {n}!", "Boa tarde! Como tá indo o dia?", "Almoçou direitinho?", "Hora de destravar aquele projeto?",
    "Boa tarde! O que falta pra hoje?", "Uma pausa rápida e a gente segue.", "Tarde produtiva vindo aí.",
    "Bora riscar mais uma da lista?", "Boa tarde! Alguma ideia nova pra guardar?", "Metade do dia foi. Bora com tudo na outra.",
  ],
  noite: [
    "Boa noite, {n}!", "Boa noite! Como foi o dia?", "Fechando o dia? Esvazia a cabeça aqui.", "O que ficou pra amanhã?",
    "Boa noite! Bora planejar o amanhã?", "Dia cumprido. Descansa, que eu guardo tudo.", "Noite boa pra ler e anotar.",
    "Alguma ideia que surgiu hoje? Me conta.", "Boa noite! Revisão rápida antes de desligar?", "Já já é hora de dormir, hein.",
  ],
};

const ANY = [
  "O que vamos fazer hoje?", "Em que posso ajudar?", "Tô aqui, pode mandar.", "Captura primeiro, organiza depois.",
  "Cabeça é pra ter ideias, não pra guardar.", "Bora organizar essa mente?", "Uma coisa de cada vez.",
  "O que tá ocupando sua cabeça agora?", "Me passa o que precisar, eu lembro por você.", "Pequenos passos, grandes projetos.",
  "Qual projeto merece atenção hoje?", "Ideia boa não pode se perder.", "Clica em mim que eu falo mais.",
  "Já fez a revisão da semana?", "Destilar é guardar só o que importa.",
];

export function pick(h: number, name: string, ctx: string[], last?: string): string {
  const pool = [...BY_PERIOD[period(h)], ...BY_PERIOD[period(h)], ...ANY, ...ctx];
  let s = last;
  for (let i = 0; i < 6 && s === last; i++) s = pool[Math.floor(Math.random() * pool.length)];
  return t(s ?? ANY[0]).replace("{n}", name);
}
