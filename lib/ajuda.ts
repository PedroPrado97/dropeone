/** Respostas do Dropinho no tutorial: procura palavras na pergunta. Sem IA de verdade (por enquanto). */
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

const FAQ: [RegExp, string][] = [
  [/tarefa|fazer|prazo|repet|prioridad|lembr/, "Pra criar uma tarefa: aba Tarefas, escreve e escolhe quando (hoje, amanhã ou uma data). Em \"Mais opções\" dá pra repetir (todo mês, toda semana…) e pôr prioridade. Também pode escrever \"preciso ligar pro banco\" no Hoje que eu sugiro virar tarefa."],
  [/caixa|captur|entrada|cabeca|anotar rapido/, "A Caixa de entrada é o lugar do \"depois eu vejo\". Escreve ou fala no campo do Hoje, aperta Enter, e depois, na aba Caixa, eu sugiro o destino de cada coisa. É só confirmar."],
  [/projeto|para\b|p\.a\.r\.a|area|recurso|arquivo/, "P.A.R.A. é o método do Tiago Forte: Projetos têm fim (ex.: \"mudar de casa\"), Áreas você cuida sempre (saúde, finanças), Recursos são assuntos que te interessam, e o Arquivo guarda o que acabou. Tudo isso fica na aba Projetos."],
  [/nota|ideia|resum|destil|camada/, "Na aba Notas, toque em Nova nota. Dá pra anexar imagens e ligar a nota a um projeto. O \"Destilar +1\" é pra quando você volta e destaca o que importa: a nota vai ficando mais curta e útil."],
  [/gast|dinheiro|financ|salari|conta|divida|receb|cliente|pagar|mei|imposto/, "Em Finanças, escreve do jeito que você fala: \"gastei 45 no mercado\" ou \"recebi 2000 de salário\". No Planejamento você cadastra renda e contas fixas, e eu calculo quanto dá pra gastar por dia."],
  [/calend|agenda|compromisso|reuniao|aniversario|data|evento|feriado/, "O Calendário tem duas partes: Planejamento do ano (palavra do ano, trimestres, hábitos, marcações) e Compromissos (coisas com dia e hora, tipo reunião e aniversário)."],
  [/busca|procur|achar|encontr|lupa/, "A lupa no topo procura em tudo: tarefas, notas, projetos, caixa, calendário e finanças. No computador, aperta a tecla / pra ir direto."],
  [/revis|semana|sexta/, "A Revisão semanal é uma listinha de uns 30 minutos pra sexta: esvaziar a caixa, olhar a agenda, ver projetos parados. Fica num cartão na tela Hoje."],
  [/voz|microfone|falar|audio/, "Toque no microfone do Hoje e fale. Quando você parar de falar, eu guardo o texto na Caixa de entrada."],
  [/tema|escuro|claro|cor|nome|ajuste|configur|engrenagem/, "Na engrenagem ⚙️ do topo você muda seu nome, troca para o tema escuro e pode rever este tutorial."],
  [/apag|exclu|delet|remov/, "Pra apagar, use o X ao lado do item. Projetos e áreas antigos vão pro Arquivo, e lá tem \"Excluir para sempre\"."],
  [/imagem|foto|print|anex/, "Notas, projetos e lançamentos de Finanças aceitam imagens: arraste, cole com Ctrl+V ou toque em Anexar imagem."],
  [/senha|sair|login|entrar|conta/, "Pra sair, vai na engrenagem ⚙️ e toque em Sair. Esqueceu a senha? Fala com quem te convidou pro DROPPEX."],
  [/oi|ola|bom dia|boa tarde|boa noite|tudo bem/, "Oi! Tô aqui. Pode perguntar como fazer qualquer coisa no DROPPEX. 😊"],
  [/obrigad|valeu|show|legal|top/, "De nada! Qualquer coisa, é só chamar. 💚"],
];

export function answer(q: string): string {
  const t = norm(q);
  const hit = FAQ.find(([re]) => re.test(t));
  return hit ? hit[1] : "Ainda tô aprendendo a conversar 😅. Por enquanto eu sei explicar: tarefas, caixa de entrada, projetos, notas, calendário, finanças, busca, revisão e ajustes. Tenta perguntar sobre um desses!";
}

/** Pergunta pra IA (rota /api/dropinho). Se der problema, cai nas respostas prontas. */
export async function askDropinho(history: { from: "bot" | "me"; text: string }[], who: { name?: string; persona?: string | null }): Promise<string> {
  try {
    const { supabase } = await import("./supabase");
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return answer(history[history.length - 1]?.text ?? "");
    const r = await fetch("/api/dropinho", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ name: who.name, persona: who.persona, messages: history.slice(-12).map((m) => ({ role: m.from === "me" ? "user" : "assistant", content: m.text })) }),
    });
    const j = await r.json().catch(() => ({}));
    if (j.text) return j.text as string;
    return j.error || answer(history[history.length - 1]?.text ?? "");
  } catch {
    return answer(history[history.length - 1]?.text ?? "");
  }
}
