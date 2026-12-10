/**
 * Pingo: o jogo da palavra do dia (5 letras, 6 tentativas).
 * Tudo aqui é lógica pura, sem tela, para dar para testar sozinho.
 */
export const LEN = 5;
export const TRIES = 6;

/** Tira acento e cedilha: "limão" → "limao". O jogador digita sem acento. */
export const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export type Mark = "certo" | "lugar" | "nao";

/** Compara um palpite com a resposta. Letras repetidas só contam quantas vezes existem na resposta. */
export function score(guess: string, answer: string): Mark[] {
  const g = plain(guess), a = plain(answer);
  const out: Mark[] = Array(LEN).fill("nao");
  const left: Record<string, number> = {};
  for (let i = 0; i < LEN; i++) {
    if (g[i] === a[i]) out[i] = "certo";
    else left[a[i]] = (left[a[i]] ?? 0) + 1;
  }
  for (let i = 0; i < LEN; i++) {
    if (out[i] === "certo") continue;
    if (left[g[i]]) { out[i] = "lugar"; left[g[i]]--; }
  }
  return out;
}

/** Cor de cada tecla do teclado: a melhor informação que já se tem sobre a letra. */
export function keyMarks(guesses: string[], answer: string): Record<string, Mark> {
  const rank = { nao: 0, lugar: 1, certo: 2 } as const;
  const keys: Record<string, Mark> = {};
  for (const g of guesses) score(g, answer).forEach((m, i) => {
    const k = plain(g)[i];
    if (!keys[k] || rank[m] > rank[keys[k]]) keys[k] = m;
  });
  return keys;
}

/** Primeiro dia do jogo. A palavra muda à meia-noite (hora do aparelho). */
const START = new Date(2026, 11, 9);
export function dayNumber(now = new Date()): number {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((d.getTime() - START.getTime()) / 86400000);
}
export function dailyWord(day = dayNumber()): string {
  const n = ANSWERS.length;
  return ANSWERS[((day % n) + n) % n];
}
export function randomWord(not?: string): string {
  let w = not;
  while (w === not) w = ANSWERS[Math.floor(Math.random() * ANSWERS.length)];
  return w!;
}

/** Texto para mandar no WhatsApp depois de jogar (só as cores, sem entregar a palavra). */
export function shareText(day: number, guesses: string[], answer: string, won: boolean): string {
  const em = { certo: "🟩", lugar: "🟨", nao: "⬜" } as const;
  const rows = guesses.map((g) => score(g, answer).map((m) => em[m]).join(""));
  return `Pingo #${day + 1} ${won ? guesses.length : "X"}/${TRIES}\n${rows.join("\n")}\ndropeone.vercel.app`;
}

export type Stats = { played: number; wins: number; streak: number; best: number; dist: number[]; lastDay: number | null };
export const emptyStats = (): Stats => ({ played: 0, wins: 0, streak: 0, best: 0, dist: Array(TRIES).fill(0), lastDay: null });

/** Soma uma partida do dia às estatísticas. A sequência só continua se o último dia jogado foi ontem. */
export function addResult(s: Stats, day: number, won: boolean, tries: number): Stats {
  if (s.lastDay === day) return s;
  const streak = won ? (s.lastDay === day - 1 ? s.streak + 1 : 1) : 0;
  const dist = [...s.dist];
  if (won) dist[tries - 1]++;
  return { played: s.played + 1, wins: s.wins + (won ? 1 : 0), streak, best: Math.max(s.best, streak), dist, lastDay: day };
}

/** Palavras que podem sair como resposta: comuns, do dia a dia. */
export const ANSWERS: string[] = [
  "saber", "cores", "aluno", "tecla", "renda", "suave", "vozes", "nariz", "metro", "limão", "pelos", "oeste",
  "senha", "arroz", "talco", "geada", "lugar", "cabra", "prado", "claro", "areia", "dente", "calma", "cravo",
  "ninho", "sabor", "comum", "aviso", "vivos", "trama", "noite", "sorte", "cesta", "pesca", "blusa", "bravo",
  "casal", "pegar", "salto", "calmo", "pagar", "remar", "grupo", "colar", "firme", "tenda", "miolo", "cerca",
  "lento", "caçar", "forte", "susto", "radar", "andar", "hinos", "lápis", "sopro", "girar", "horta", "rocha",
  "ouvir", "vasos", "terra", "feliz", "garra", "honra", "baile", "dedos", "redes", "primo", "tigre", "pinho",
  "filha", "livro", "sinal", "ganso", "copos", "trono", "legal", "mouse", "pedra", "fatia", "ajuda", "macio",
  "sacar", "fotos", "posse", "medir", "pilha", "coisa", "lucro", "morno", "assim", "papai", "globo", "cofre",
  "farol", "multa", "reino", "fruto", "bolsa", "lobos", "viver", "achar", "órgão", "obras", "saúde", "lindo",
  "fonte", "tocar", "preço", "curso", "balde", "rampa", "gosto", "comer", "dados", "beijo", "tomar", "levar",
  "nossa", "sobra", "tarde", "largo", "moral", "galão", "barco", "lista", "ritmo", "então", "perna", "fogos",
  "peixe", "dicas", "trevo", "malas", "regra", "pente", "bruxa", "dardo", "serra", "garfo", "telha", "muito",
  "áudio", "jarra", "fogão", "praça", "fruta", "navio", "haver", "doces", "prato", "malha", "braço", "tempo",
  "torre", "passo", "porco", "briga", "poema", "pizza", "venda", "jeito", "louça", "massa", "lagoa", "hotel",
  "junho", "manga", "lutar", "cafés", "prata", "mexer", "sapos", "leves", "mesas", "abrir", "exame", "samba",
  "grama", "manso", "olhos", "pipas", "pneus", "sério", "leite", "pular", "letra", "falar", "gatos", "molho",
  "topar", "vídeo", "terno", "filho", "local", "bicho", "troco", "julho", "cesto", "caldo", "tanto", "lados",
  "placa", "prova", "caixa", "piada", "nunca", "turno", "pingo", "capaz", "força", "citar", "ideia", "homem",
  "humor", "risco", "plano", "rodar", "poder", "maior", "rosas", "mapas", "prumo", "verão", "palma", "zebra",
  "linha", "beber", "peças", "menor", "tênis", "setor", "gesto", "brejo", "retas", "astro", "circo", "norte",
  "régua", "melão", "ousar", "marca", "filme", "motor", "selva", "vacas", "disco", "vista", "chuva", "folha",
  "corpo", "carne", "prima", "furto", "valor", "juros", "único", "frevo", "monte", "bater", "latas", "prego",
  "nível", "quilo", "trens", "canal", "rapaz", "ficha", "morro", "digno", "trigo", "ilhas", "pouco", "sujar",
  "praia", "avião", "mosca", "irmãs", "milho", "brisa", "papel", "ótimo", "olhar", "janta", "teste", "amigo",
  "banco", "mundo", "tecer", "sofás", "cacho", "justo", "conta", "porém", "quase", "raiva", "salsa", "presa",
  "ombro", "couro", "porto", "folga", "clima", "telão", "misto", "tinta", "calça", "preto", "solar", "cinto",
  "fazer", "flora", "danos", "extra", "março", "velho", "chave", "falha", "senso", "ruído", "lavar", "moeda",
  "carro", "verde", "carta", "graça", "botas", "jovem", "chefe", "nozes", "pisar", "ferro", "viola", "tropa",
  "etapa", "museu", "breve", "grilo", "subir", "golpe", "parte", "creme", "outro", "mágoa", "ondas", "canto",
  "duplo", "rolha", "dever", "certo", "vagas", "patas", "velas", "natal", "fugir", "roçar", "campo", "vapor",
  "igual", "tubos", "frase", "temas", "drama", "guiar", "turma", "manhã", "fundo", "sucos", "tábua", "valsa",
  "total", "final", "causa", "calor", "feira", "grade", "joias", "brado", "carga", "curto", "trava", "ordem",
  "parar", "nuvem", "ponto", "impar", "pasta", "palco", "mesmo", "porta", "crise", "temor", "meias", "grave",
  "gente", "rotas", "peito", "irmão", "virar", "plena", "agora", "santo", "galho", "mente", "pausa", "bomba",
  "nadar", "forma", "nobre", "traço", "novos", "sinos", "sonho", "coral", "prazo", "sítio", "roupa", "saldo",
  "festa", "lição", "cobra", "jogos", "ramos", "posto", "fardo", "quina", "ratos", "piano", "tampa", "ideal",
  "resto", "capim", "grato", "luvas", "jogar", "truco", "custo", "texto", "metal", "fluxo", "fibra", "risos",
  "vento",
];
