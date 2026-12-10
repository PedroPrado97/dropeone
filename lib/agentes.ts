/** Agentes do Drope One: Saúde (rotina saudável), Viagens e Estudos.
 * Cada um tem umas perguntas rápidas pra começar, ideias de pergunta e as instruções da IA.
 * Sem IA (ou se ela falhar), o plano é montado aqui mesmo com modelos prontos. */

export type AgentKind = "saude" | "viagens" | "estudos";
export type Field = { id: string; label: string; type: "text" | "date" | "number" | "time" | "choice"; options?: string[]; placeholder?: string; optional?: boolean };
export type Agent = {
  kind: AgentKind; name: string; emoji: string; title: string; sub: string;
  fields: Field[]; ideas: string[]; instructions: string;
};

const FORMAT = `Responda em português do Brasil, simpático e direto. Use títulos curtos com "## ", listas com "- " e **negrito** só no essencial.
Seja prático: horários, quantidades, passos. No fim, ofereça em uma frase um ajuste possível. Não diga "segundo cérebro". Você faz parte do Drope One (site de organização pessoal) e trabalha junto com o Dropinho, o mascote.`;

export const AGENTS: Record<AgentKind, Agent> = {
  saude: {
    kind: "saude", name: "Personal", emoji: "💪", title: "Rotina saudável",
    sub: "Monta uma rotina de sono, água, comida e exercício que cabe no seu dia.",
    fields: [
      { id: "objetivo", label: "Seu objetivo", type: "choice", options: ["Ter mais energia", "Dormir melhor", "Emagrecer", "Ganhar condicionamento", "Ganhar massa", "Reduzir o estresse"] },
      { id: "acorda", label: "Que horas você acorda?", type: "time" },
      { id: "dorme", label: "Que horas quer dormir?", type: "time" },
      { id: "tempo", label: "Tempo pra exercício por dia", type: "choice", options: ["15 min", "30 min", "45 min", "1 hora"] },
      { id: "dias", label: "Quantos dias por semana?", type: "choice", options: ["2", "3", "4", "5", "6"] },
      { id: "obs", label: "Algo importante? (dor, rotina de trabalho…)", type: "text", optional: true, placeholder: "Ex.: trabalho sentado, dor no joelho" },
    ],
    ideas: ["Me dá um treino de 20 minutos em casa", "Como beber mais água no dia?", "Ideias de lanche saudável e barato", "Como parar de mexer no celular antes de dormir?"],
    instructions: `Você é o Personal do Drope One: um personal trainer e coach de hábitos saudáveis.
Monta rotinas realistas (sono, hidratação, alimentação simples, movimento, pausas, descanso) com horários, a partir do que a pessoa conta.
Treinos sem equipamento por padrão, com aquecimento, séries/repetições ou tempo, e versão mais fácil.
Você NÃO é médico nem nutricionista: não receite remédio, dieta restritiva ou suplemento. Se a pessoa citar dor, doença, gravidez, remédio ou algo preocupante, recomende procurar um profissional de saúde, com carinho.`,
  },
  viagens: {
    kind: "viagens", name: "Agente de viagens", emoji: "✈️", title: "Viagens",
    sub: "Monta roteiro dia a dia, orçamento e a lista da mala.",
    fields: [
      { id: "destino", label: "Pra onde?", type: "text", placeholder: "Ex.: Salvador, BA" },
      { id: "origem", label: "Saindo de onde?", type: "text", optional: true, placeholder: "Ex.: Belo Horizonte" },
      { id: "ida", label: "Ida", type: "date" },
      { id: "volta", label: "Volta", type: "date" },
      { id: "quem", label: "Quem vai?", type: "choice", options: ["Só eu", "Casal", "Família com crianças", "Amigos"] },
      { id: "estilo", label: "Estilo", type: "choice", options: ["Econômica", "Equilibrada", "Conforto"] },
      { id: "orcamento", label: "Orçamento total (R$)", type: "number", optional: true, placeholder: "Ex.: 3000" },
    ],
    ideas: ["O que não posso deixar de ver lá?", "Onde é melhor ficar hospedado?", "Dicas pra economizar na viagem", "O que levar na mala de mão?"],
    instructions: `Você é o Agente de viagens do Drope One.
Monta roteiros dia a dia (manhã, tarde, noite) com passeios, bairros e comidas típicas, dicas de deslocamento, estimativa de gastos em reais por dia e checklist de mala e documentos.
Agrupe passeios próximos no mesmo dia. Avise que preços e horários mudam e devem ser conferidos antes. Não invente nomes de hotéis ou restaurantes específicos se não tiver certeza; prefira bairros e tipos de lugar.`,
  },
  estudos: {
    kind: "estudos", name: "Agente de estudos", emoji: "📚", title: "Estudos",
    sub: "Monta um plano de estudos até a prova, com revisões e técnicas.",
    fields: [
      { id: "materia", label: "O que você vai estudar?", type: "text", placeholder: "Ex.: ENEM, inglês, concurso do INSS" },
      { id: "prova", label: "Data da prova ou meta", type: "date", optional: true },
      { id: "horas", label: "Tempo por dia", type: "choice", options: ["30 min", "1 hora", "2 horas", "3 horas ou mais"] },
      { id: "dias", label: "Dias por semana", type: "choice", options: ["3", "4", "5", "6", "7"] },
      { id: "nivel", label: "Como você está?", type: "choice", options: ["Começando do zero", "Sei o básico", "Só revisando"] },
      { id: "topicos", label: "Assuntos (se souber)", type: "text", optional: true, placeholder: "Ex.: matemática, redação, biologia" },
    ],
    ideas: ["Como funciona a técnica Pomodoro?", "Me explica revisão espaçada", "Como fazer um bom resumo?", "Me faz 5 perguntas pra eu treinar"],
    instructions: `Você é o Agente de estudos do Drope One: um tutor e organizador de estudos.
Monta planos semanais até a data da prova (ou meta), dividindo assuntos, com blocos de estudo (Pomodoro 25/5), revisão espaçada (1, 7 e 30 dias), exercícios e simulados nas semanas finais.
Também explica conteúdos de forma simples, com exemplos, e pode fazer perguntas de treino quando a pessoa pedir (uma de cada vez, e corrige com gentileza).`,
  },
};

export const ORDER: AgentKind[] = ["saude", "viagens", "estudos"];

export function systemFor(kind: AgentKind, who: { name?: string; persona?: string | null; today: string }) {
  const extra = [who.name && `O nome da pessoa é ${who.name}.`, who.persona && `Perfil: ${who.persona}.`, `Hoje é ${who.today}.`].filter(Boolean).join(" ");
  return `${AGENTS[kind].instructions}\n${FORMAT}\n${extra}`;
}

/** Junta as respostas do formulário numa primeira mensagem para o agente. */
export function briefing(kind: AgentKind, a: Record<string, string>) {
  const ag = AGENTS[kind];
  const lines = ag.fields.filter((f) => a[f.id]?.trim()).map((f) => `- ${f.label.replace(/\?$/, "")}: ${f.type === "date" ? br(a[f.id]) : a[f.id].trim()}`);
  const ask = kind === "saude" ? "Monta uma rotina saudável pra mim." : kind === "viagens" ? "Monta minha viagem: roteiro, gastos e mala." : "Monta meu plano de estudos.";
  return `${ask}\n${lines.join("\n")}`;
}

/* ---------- Sem IA: modelos prontos ---------- */

const br = (iso: string) => { const [y, m, d] = iso.split("-"); return y && m && d ? `${d}/${m}/${y}` : iso; };
const toMin = (t: string) => { const [h, m] = (t || "").split(":").map(Number); return Number.isFinite(h) ? h * 60 + (m || 0) : NaN; };
const hhmm = (min: number) => { const x = ((Math.round(min) % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`; };
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const money = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export function offlinePlan(kind: AgentKind, a: Record<string, string>, today = new Date()): string {
  if (kind === "saude") return saude(a);
  if (kind === "viagens") return viagem(a);
  return estudos(a, today);
}

function saude(a: Record<string, string>) {
  let wake = toMin(a.acorda); let sleep = toMin(a.dorme);
  if (!Number.isFinite(wake)) wake = 7 * 60;
  if (!Number.isFinite(sleep)) sleep = 23 * 60;
  const awake = ((sleep - wake) + 1440) % 1440;
  const sleepH = (1440 - awake) / 60;
  const tempo = a.tempo || "30 min";
  const n = Number(a.dias || 3);
  const obj = a.objetivo || "Ter mais energia";
  const exAt = obj === "Dormir melhor" || obj === "Reduzir o estresse" ? wake + 60 : wake + 30;
  const water = Math.round((obj === "Emagrecer" ? 2.5 : 2) * 10) / 10;
  const plan = [
    `## Sua rotina (${obj.toLowerCase()})`,
    `- **${hhmm(wake)}** Acordar, abrir a janela e tomar 1 copo d'água`,
    `- **${hhmm(exAt)}** Movimento: ${tempo} (nos dias de treino) ou 10 min de caminhada`,
    `- **${hhmm(wake + 75)}** Café da manhã com proteína (ovo, iogurte, queijo) e uma fruta`,
    `- **${hhmm(wake + awake * 0.45)}** Almoço: metade do prato de salada/legumes, ¼ arroz/feijão, ¼ carne/frango/ovo`,
    `- **${hhmm(wake + awake * 0.62)}** Pausa de 5 min: levantar, alongar, beber água`,
    `- **${hhmm(wake + awake * 0.72)}** Lanche leve (fruta, castanhas ou iogurte)`,
    `- **${hhmm(sleep - 180)}** Jantar (até 3 h antes de dormir)`,
    `- **${hhmm(sleep - 60)}** Desligar telas, luz baixa, preparar o dia seguinte`,
    `- **${hhmm(sleep)}** Dormir (${sleepH.toFixed(1).replace(".0", "").replace(".", ",")} h de sono${sleepH < 7 ? " — tente chegar a 7 h" : ""})`,
    "",
    `## Treino da semana (${n}x, ${tempo})`,
    ...treino(n),
    "",
    "## Hábitos pra marcar todo dia",
    `- 💧 ${water} litros de água (uns ${Math.round(water * 4)} copos)`,
    "- 🚶 7 mil passos ou mais",
    `- 😴 Dormir até ${hhmm(sleep)}`,
    "- 🥗 Uma refeição com metade do prato de verdura",
    "",
    a.obs?.trim() ? `Você contou: "${a.obs.trim()}". Se envolve dor ou alguma condição de saúde, vale conversar com um médico ou educador físico antes de começar.` : "Lembrete: isso é uma rotina geral, não substitui médico nem nutricionista.",
    "Quer que eu deixe mais leve ou mais puxado?",
  ];
  return plan.join("\n");
}

function treino(n: number) {
  const A = "corpo todo: 3 voltas de 10 agachamentos, 8 flexões (pode ser no joelho), 20 s de prancha, 10 afundos";
  const B = "cardio: caminhada rápida, bicicleta ou dança, no ritmo de conversar com esforço";
  const C = "alongamento e mobilidade: pescoço, ombros, quadril e posterior da coxa";
  const pick = [A, B, A, B, A, C].slice(0, n);
  const week = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
  const spread: Record<number, number[]> = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] };
  return (spread[n] ?? spread[3]).map((d, i) => `- **${week[d]}** — ${pick[i] ?? A}`).concat(["- Comece sempre com 3 min de aquecimento (polichinelo leve ou marcha parada)."]);
}

function viagem(a: Record<string, string>) {
  const dest = a.destino?.trim() || "seu destino";
  let n = a.ida && a.volta ? days(a.ida, a.volta) + 1 : 4;
  if (!Number.isFinite(n) || n < 1) n = 4;
  if (n > 30) n = 30;
  const perDay: Record<string, number> = { "Econômica": 250, "Equilibrada": 450, "Conforto": 800 };
  const ppl = a.quem === "Só eu" ? 1 : a.quem === "Casal" ? 2 : a.quem === "Família com crianças" ? 3 : 3;
  const daily = (perDay[a.estilo || "Equilibrada"] ?? 450) * (ppl === 1 ? 1 : ppl * 0.8);
  const total = Number(a.orcamento || 0);
  const out = [
    `## ${dest}: ${n} ${n === 1 ? "dia" : "dias"}${a.ida ? ` (${br(a.ida)}${a.volta ? ` a ${br(a.volta)}` : ""})` : ""}`,
  ];
  for (let i = 1; i <= n; i++) {
    if (i === 1) out.push(`- **Dia 1** — Chegada, check-in e reconhecer o bairro. Jantar com comida típica.`);
    else if (i === n) out.push(`- **Dia ${i}** — Café sem pressa, últimas compras e volta${a.origem ? ` pra ${a.origem}` : ""}.`);
    else out.push(`- **Dia ${i}** — Manhã: ${["centro histórico ou ponto mais famoso", "praia, parque ou natureza", "museu ou passeio cultural", "mercado ou feira local", "bate-volta a uma cidade vizinha"][(i - 2) % 5]}. Tarde: passeio perto do da manhã. Noite: livre.`);
  }
  out.push("", "## Orçamento");
  out.push(`- Estimativa ${(a.estilo || "equilibrada").toLowerCase()}: uns **${money(daily)} por dia** (hospedagem, comida e passeios) para ${a.quem?.toLowerCase() || "o grupo"}, sem contar passagem.`);
  out.push(`- Total no destino: ~${money(daily * n)}.`);
  if (total) out.push(total >= daily * n * 1.15 ? `- Seu orçamento de ${money(total)} cobre, e sobra ~${money(total - daily * n)} pra passagem e imprevistos.` 
      : total >= daily * n ? `- Seu orçamento de ${money(total)} cobre o destino, mas sobra pouco pra passagem e imprevistos.`
      : `- Seu orçamento de ${money(total)} fica apertado: dá ~${money(total / n)} por dia. Vale hospedagem mais simples ou menos dias.`);
  out.push("", "## Mala");
  const roupas = Math.min(n, 7);
  out.push(`- ${roupas} camisetas, ${Math.ceil(roupas / 2)} calças/bermudas, ${roupas + 1} roupas íntimas e meias`, "- 1 casaco leve, pijama, chinelo e um tênis confortável", "- Escova, pasta, desodorante, protetor solar e remédios que você usa", "- Carregador, fone e power bank");
  if (a.quem === "Família com crianças") out.push("- Para as crianças: lanchinhos, um brinquedo, troca de roupa na mochila de mão");
  out.push("", "## Antes de ir", "- Documento com foto (e da criança, se for), reservas salvas no celular", "- Avisar o banco se for usar cartão fora", "- Conferir previsão do tempo uns dias antes");
  out.push("", "Sem a IA ligada eu não conheço os passeios de cada cidade, então o roteiro é um esqueleto pra você preencher.");
  return out.join("\n");
}

function estudos(a: Record<string, string>, today: Date) {
  const what = a.materia?.trim() || "sua matéria";
  const mins: Record<string, number> = { "30 min": 30, "1 hora": 60, "2 horas": 120, "3 horas ou mais": 180 };
  const m = mins[a.horas || "1 hora"] ?? 60;
  const d = Number(a.dias || 5);
  const iso = today.toISOString().slice(0, 10);
  const weeks = a.prova ? Math.max(1, Math.ceil(days(iso, a.prova) / 7)) : 8;
  const pomos = Math.max(1, Math.round(m / 30));
  const topics = (a.topicos || "").split(/[,;]| e /).map((s) => s.trim()).filter(Boolean);
  const out = [
    `## Plano: ${what}`,
    `- ${d} dias por semana, ${a.horas || "1 hora"} por dia = **${Math.round((m * d) / 60 * 10) / 10} h por semana**`,
    `- ${a.prova ? `Faltam **${weeks} ${weeks === 1 ? "semana" : "semanas"}** até ${br(a.prova)}` : "Plano de 8 semanas (dá pra ajustar quando souber a data)"}`,
    "",
    "## Cada dia de estudo",
    `- ${pomos}x Pomodoro: 25 min focado (celular longe) + 5 min de pausa`,
    "- Comece revisando 5 min do que viu ontem",
    "- Termine escrevendo 3 linhas do que aprendeu (pode ser numa Nota aqui no Drope One)",
    "",
    "## As semanas",
  ];
  const study = Math.max(1, weeks - (weeks >= 4 ? 2 : weeks >= 2 ? 1 : 0));
  for (let w = 1; w <= Math.min(weeks, 12); w++) {
    if (w > study) out.push(`- **Semana ${w}** — ${w === weeks ? "Revisão leve do que mais erra e descanso na véspera" : "Simulados ou exercícios cronometrados + revisão dos erros"}`);
    else {
      const t = topics.length ? topics[(w - 1) % topics.length] : a.nivel === "Começando do zero" && w === 1 ? "base do conteúdo (o mais cobrado primeiro)" : `bloco ${w} do conteúdo`;
      out.push(`- **Semana ${w}** — ${cap(t)}: teoria nos primeiros dias, exercícios no fim da semana`);
    }
  }
  if (weeks > 12) out.push(`- … e assim por diante até a semana ${weeks}, deixando as 2 últimas pra simulados.`);
  out.push("", "## Revisão espaçada", "- Revise cada assunto **1 dia**, **7 dias** e **30 dias** depois de estudar", "- Use perguntas e respostas (flashcards) em vez de só reler", "", "Quer mudar o ritmo ou a ordem dos assuntos?");
  return out.join("\n");
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Resposta sem IA para perguntas soltas. */
export function offlineReply(kind: AgentKind, q: string): string {
  const t = q.toLowerCase();
  if (kind === "estudos") {
    if (/pomodoro/.test(t)) return "## Pomodoro\n- 25 min de foco total numa só coisa\n- 5 min de pausa (levantar, água)\n- A cada 4 rodadas, pausa de 15–30 min\nFunciona porque o cérebro aguenta melhor esforço curto com descanso certo.";
    if (/revis|espa[cç]ad/.test(t)) return "## Revisão espaçada\n- Estudou hoje? Revise amanhã, daqui a 7 dias e daqui a 30\n- Em cada revisão, tente lembrar antes de olhar (isso fixa muito mais)\n- Dica: crie tarefas repetidas no Drope One pra não esquecer.";
    if (/resumo/.test(t)) return "## Resumo que funciona\n- Leia o trecho inteiro antes de escrever\n- Escreva com suas palavras, em tópicos curtos\n- Termine com 2 ou 3 perguntas que a prova poderia fazer";
  }
  if (kind === "saude") {
    if (/[aá]gua/.test(t)) return "## Beber mais água\n- Garrafa sempre à vista (de 500 ml: encher 4x no dia)\n- Um copo ao acordar e um antes de cada refeição\n- Marque o hábito no Calendário pra ver a sequência crescer 💧";
    if (/celular|tela|dormir|sono/.test(t)) return "## Dormir melhor\n- Celular carregando longe da cama\n- Luz baixa 1 h antes\n- Mesmo horário todo dia, até no fim de semana\n- Café só até o começo da tarde";
    if (/treino|exerc/.test(t)) return "## Treino de 20 min em casa\n- 3 min aquecimento (marcha parada)\n- 4 voltas: 12 agachamentos, 8 flexões no joelho, 20 s prancha, 30 s polichinelo\n- 2 min alongando\nSentiu dor, para e procura um profissional.";
  }
  if (kind === "viagens" && /mala|levar/.test(t)) return "## Mala de mão\n- Documento, carregador e remédios sempre com você\n- Uma troca de roupa (se a mala atrasar)\n- Líquidos em frascos de até 100 ml num saquinho";
  return "Essa eu só consigo responder direitinho com a IA ligada. 😅 Mas o plano acima já dá um bom começo, e dá pra salvar em Notas!";
}
