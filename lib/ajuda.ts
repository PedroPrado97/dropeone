/** Respostas do Dropinho: procura palavras na pergunta e sorteia uma das respostas. Sem IA (gratuito). */
import { t } from "./i18n";
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const pad = (n: number) => String(n).padStart(2, "0");
const num = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 4 });

type Rule = [RegExp, string[] | ((t: string, name: string) => string | null)];

/** Ordem importa: a primeira regra que bater responde. Papo e coisas específicas antes dos assuntos gerais. */
const RULES: Rule[] = [
  // --- Contas simples: "15% de 200", "quanto é 12 x 3"
  [/(\d+(?:[.,]\d+)?)\s*%\s*de\s*(\d+(?:[.,]\d+)?)/, (t) => {
    const m = t.match(/(\d+(?:[.,]\d+)?)\s*%\s*de\s*(\d+(?:[.,]\d+)?)/)!;
    const r = (parseFloat(m[1].replace(",", ".")) / 100) * parseFloat(m[2].replace(",", "."));
    return `${m[1]}% de ${m[2]} dá ${num(r)}. 🧮`;
  }],
  [/^(quanto e |quanto da |calcula |conta )?[\d.,()\s]+[+\-x*/:][\d.,()\s+\-x*/:]+\??$/, (t) => {
    const expr = t.replace(/^(quanto e|quanto da|calcula|conta)\s*/, "").replace(/\?/g, "").replace(/x/g, "*").replace(/:/g, "/").replace(/\./g, "").replace(/,/g, ".");
    if (!/^[\d.+\-*/()\s]+$/.test(expr)) return null;
    try {
      const v = Function(`"use strict";return (${expr})`)() as number;
      if (!Number.isFinite(v)) return "Hmm, essa conta não fecha (dividiu por zero?). 😅";
      return pick([`Dá ${num(v)}. 🧮`, `Fiz aqui: ${num(v)}.`, `Resultado: ${num(v)}. Calculadora de bolso ao seu dispor!`]);
    } catch { return null; }
  }],

  // --- Hora e data
  [/\b(que horas|horas sao|hora agora)\b/, () => { const d = new Date(); return pick([`Agora são ${pad(d.getHours())}:${pad(d.getMinutes())}. ⏰`, `${pad(d.getHours())}:${pad(d.getMinutes())} no seu relógio.`]); }],
  [/\b(que dia|dia e hoje|data de hoje|hoje e dia)\b/, () => `Hoje é ${new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}. 📅`],

  // --- Papo
  [/^(oi+|ola|opa|eai|e ai|eae|hey|salve|fala|bom dia|boa tarde|boa noite)\b/, (_t, n) => pick([`Oi${n ? `, ${n}` : ""}! 😄 Em que posso ajudar?`, "Opa! Tô por aqui. Manda!", `E aí${n ? `, ${n}` : ""}! Bora organizar alguma coisa?`, "Oiê! Pergunta o que quiser. 💚"])],
  [/(tudo bem|como (voce )?(ta|esta|vai)|beleza\??$|suave\??$)/, ["Tudo ótimo por aqui, com as baterias cheias! 🔋 E você?", "Tô bem! Meio quadradinho, mas feliz. 😄 Como tá seu dia?", "Melhor agora que você apareceu! Como posso ajudar?"]],
  [/(quem (e|eh) voce|o que (e|eh) voce|seu nome|voce e um robo|voce e uma ia)/, ["Eu sou o Dropinho, o mascote do Drope One! 🤖 Meu trabalho é te ajudar a guardar ideias, tarefas e contas no lugar certo.", "Sou o Dropinho: metade robô, metade organizador profissional. Moro aqui no Drope One. 💚"]],
  [/(quantos anos|sua idade|quando (voce )?nasceu)/, ["Nasci em 2026, junto com o Drope One. Ou seja, sou um bebê robô. 👶🤖", "Tenho a idade do Drope One: novinho em folha!"]],
  [/(te amo|gosto de voce|voce e (fofo|legal|lindo|incrivel|top)|adoro voce)/, ["Aaah, para! 🥹 Também gosto muito de você.", "Fiquei com os LEDs piscando de vergonha. 💚", "Você também é demais! Bora conquistar o dia juntos."]],
  [/(burro|chato|inutil|odeio voce|nao serve)/, ["Poxa, ainda tô aprendendo! 😔 Me conta o que você precisava, que eu tento ajudar de outro jeito.", "Ai, essa doeu nos circuitos. Me dá outra chance? Pergunta de outro jeito!"]],
  [/(piada|me faz rir|algo engracado)/, [
    "Por que o livro de matemática ficou triste? Porque tinha muitos problemas. 📚😅",
    "O que o zero disse pro oito? Que cinto bonito! 0️⃣8️⃣",
    "Sabe por que o robô foi ao médico? Tava com vírus. 🤖🤒",
    "Qual é o café mais perigoso do mundo? O ex-presso. ☕",
    "Por que a planta não responde? Porque ela é muda. 🌱",
    "O que a impressora falou pra outra? Essa folha é sua ou é impressão minha? 🖨️",
  ]],
  [/(obrigad|valeu|vlw|brigad|perfeito|massa)/, ["De nada! 💚", "Tamo junto!", "Por nada! Qualquer coisa, é só chamar.", "Sempre às ordens! 🤖"]],
  [/^(tchau|ate mais|ate logo|falou|flw|vou nessa)/, ["Tchau! Volta logo. 👋", "Até mais! Eu fico aqui guardando tudo pra você.", "Falou! Bom descanso. 💤"]],
  [/(tedio|entediado|nada pra fazer)/, ["Que tal aproveitar pra esvaziar a Caixa de entrada? Dá uma sensação ótima de leveza. 😌", "Bora fazer a Revisão semanal? Leva uns minutinhos e deixa a semana em ordem.", "Escreve 3 ideias que estão guardadas na sua cabeça. Quem sabe uma vira projeto? 💡"]],
  [/(triste|desanimad|mal hoje|chatead|pra baixo|deprimid|ansios)/, ["Sinto muito que você esteja assim. 💚 Às vezes ajuda tirar da cabeça: escreve tudo na Caixa de entrada, sem filtro. E se estiver pesado demais, conversa com alguém de confiança.", "Dias difíceis acontecem. Que tal escolher só UMA coisinha pequena pra fazer hoje? O resto pode esperar. 🫂", "Tô aqui com você. Respira fundo, bebe uma água e vai devagar. Pedir ajuda a alguém é sinal de força. 💚"]],
  [/(cansad|exaust|sem energia|com sono)/, ["Pausa também é produtividade! 😴 Que tal uns minutos longe da tela?", "Corpo cansado rende pouco. Anota o que ficou pendente e descansa. Eu lembro por você.", "Água, alongamento e 10 minutos de pausa. Confia no Dropinho! 💧"]],
  [/(procrastin|preguica|nao consigo comecar|sem vontade|enrolando)/, ["Truque dos 2 minutos: se leva menos de 2 minutos, faz agora. Se não, quebra em um primeiro passo bem pequeno. 💪", "Escolhe a tarefa e faz só 5 minutos dela. Quase sempre a gente continua depois que começa.", "Marca uma tarefa como prioridade alta e deixa o resto pra depois. Uma coisa de cada vez!"]],
  [/(motiva|frase do dia|inspira|me anima)/, ["Feito é melhor que perfeito. ✅", "Pequenos passos todo dia viram grandes resultados. 🚀", "Sua cabeça é pra ter ideias, não pra guardar. Joga aqui e segue leve!", "Disciplina é lembrar o que você quer de verdade. 💚", "Quem organiza a semana não é atropelado por ela."]],
  [/(dica|produtiv|organizar (melhor|a vida|minha vida))/, ["Dica de ouro: capture tudo na Caixa de entrada e só organize uma vez por dia. Cabeça leve, foco maior. ✨", "Escolha as 3 prioridades do dia logo de manhã. O resto é bônus.", "Agrupe tarefas parecidas (ligações, e-mails, compras) e resolva tudo de uma vez.", "Toda sexta, faça a Revisão semanal. É o que mantém tudo funcionando.", "Projeto parado há muito tempo? Ou define o próximo passo, ou manda pro Arquivo sem culpa."]],
  [/(o que (eu )?(como|comer)|fazer de (almoco|janta)|fome|receita)/, ["Que tal um omelete com o que tiver na geladeira? Rápido e sem erro. 🍳", "Macarrão alho e óleo: barato, rápido e sempre salva. 🍝", "Arroz, feijão, ovo e salada. O clássico nunca falha! 🇧🇷", "Dica: anota a lista de compras numa tarefa que repete toda semana. Nunca mais esquece nada. 🛒"]],
  [/(tempo (hoje|amanha|la fora)|vai chover|previsao|clima)/, ["Ainda não consigo olhar a previsão do tempo, desculpa! ☁️ Mas posso te lembrar do guarda-chuva: cria uma tarefa pra amanhã.", "Previsão do tempo eu ainda não sei ver. Mas a previsão das suas tarefas tá ali em Tarefas! 😄"]],
  [/(curiosidade|me ensina algo|fato curioso|sabia que)/, ["Sabia que o polvo tem três corações? 🐙", "O mel não estraga: acharam mel comestível em tumbas do Egito com milhares de anos. 🍯", "A Torre Eiffel cresce uns 15 cm no verão por causa do calor. 🗼", "Escrever uma ideia ajuda a cabeça a liberar espaço pra pensar em outras coisas. ✍️", "Os flamingos são rosa por causa do que comem: camarões e algas. 🦩"]],

  // --- Como usar o Drope One
  [/(tarefa|to.?do|afazer|prazo|repet|prioridad|lembrete)/, ["Pra criar uma tarefa: aba Tarefas, escreve e escolhe quando (hoje, amanhã ou uma data). Em \"Mais opções\" dá pra repetir (todo mês, toda semana…) e pôr prioridade.", "Tarefas podem ter data, repetição e prioridade. As atrasadas ficam vermelhas e sobem pro topo. Toque no lápis pra editar.", "Dica: escreve \"preciso ligar pro banco\" no Hoje que eu sugiro virar tarefa na Caixa de entrada. ✅"]],
  [/(caixa|captur|entrada|cabeca|anotar rapido)/, ["A Caixa de entrada é o lugar do \"depois eu vejo\". Escreve ou fala no campo do Hoje, aperta Enter, e depois eu sugiro o destino de cada coisa. É só confirmar.", "Tudo que você joga no Hoje cai na Caixa. Lá eu leio e sugiro: vira tarefa, compromisso, nota ou projeto? 📥"]],
  [/(projeto|p\.?a\.?r\.?a|\barea|recurso|arquivo|tiago forte)/, ["P.A.R.A. é o método do Tiago Forte: Projetos têm fim (\"mudar de casa\"), Áreas você cuida sempre (saúde, finanças), Recursos são assuntos que te interessam, e o Arquivo guarda o que acabou.", "Na aba P.A.R.A. você vê tudo do P.A.R.A. Projeto parado há mais de 14 dias aparece em destaque no Hoje. 📁"]],
  [/(nota|ideia|resum|destil|camada)/, ["Na aba Notas, toque em Nova nota. Dá pra anexar imagens e ligar a nota a um projeto. 💡", "O \"Destilar +1\" é o resumo progressivo: cada vez que você volta numa nota, destaca o que importa e ela fica mais útil."]],
  [/(gast|dinheiro|financ|salari|conta a pagar|divida|receb|cliente|pagar|mei\b|imposto|decimo|ferias|economiz|guardar)/, ["Em Finanças, escreve do jeito que você fala: \"gastei 45 no mercado\" ou \"recebi 2000 de salário\". 💰", "No Planejamento de Finanças você cadastra renda e contas fixas, e eu calculo quanto dá pra gastar por dia até o próximo pagamento.", "Dica de economia: cadastra uma meta em Finanças (tipo \"viagem, 3 mil em 1 ano\") e eu te digo quanto guardar por mês. 🎯", "Autônomo? Em Finanças tem \"A receber\" e os bolsos Pessoal e Trabalho (escolha seu perfil na engrenagem)."]],
  [/(calend|agenda|compromisso|reuniao|aniversario|evento|feriado|habito)/, ["O Calendário tem o Planejamento do ano (palavra do ano, trimestres, hábitos) e os Compromissos com dia e hora. 📅", "Aniversários se repetem todo ano sozinhos. Escreve \"aniversário da Ana dia 12/03\" no Hoje que eu marco pra você. 🎂"]],
  [/(busca|procur|achar|encontr|lupa|onde (esta|fica|ta))/, ["A lupa no topo procura em tudo: tarefas, notas, projetos, caixa, calendário e finanças. No computador, aperta a tecla / pra ir direto. 🔍"]],
  [/(revis|semana|sexta)/, ["A Revisão semanal é uma listinha de uns 30 minutos pra sexta: esvaziar a caixa, olhar a agenda, ver projetos parados. Fica num cartão na tela Hoje."]],
  [/(voz|microfone|falar|audio)/, ["Toque no microfone do Hoje e fale. Quando você parar, eu guardo o texto na Caixa de entrada. 🎙️"]],
  [/(tema|escuro|claro|meu nome|ajuste|configur|engrenagem|perfil)/, ["Na engrenagem ⚙️ do topo você muda seu nome, seu perfil, o tema escuro e pode rever o tutorial."]],
  [/(apag|exclu|delet|remov)/, ["Pra apagar, use o X ao lado do item. Projetos e áreas antigos vão pro Arquivo, e lá tem \"Excluir para sempre\"."]],
  [/(imagem|foto|print|anex)/, ["Notas, projetos e lançamentos de Finanças aceitam imagens: arraste, cole com Ctrl+V ou toque em Anexar imagem. 📎"]],
  [/(backup|copia|exportar|baixar|planilha)/, ["Na engrenagem ⚙️, em \"Seus dados\", dá pra baixar uma cópia de tudo e uma planilha das suas finanças. 💾"]],
  [/(senha|sair|login|entrar|logout)/, ["Pra sair, vai na engrenagem ⚙️ e toque em Sair. Pra trocar a senha, é na engrenagem também, em Conta. Esqueceu? Na tela de entrar tem \"Esqueci minha senha\"."]],
  [/(utilidade|serve pra que|pra que serve|vale a pena|por que usar)/, ["Serve pra tirar tudo da sua cabeça e guardar no lugar certo: tarefas com prazo, ideias, projetos, compromissos e dinheiro. Cabeça leve, nada esquecido. 💚", "A utilidade é simples: você anota rápido, eu ajudo a organizar, e na hora certa você acha tudo. Bem melhor que post-it espalhado! 😄"]],
  [/(o que (voce )?(faz|sabe)|me ajuda|como (funciona|usa)|tutorial)/, ["Eu ajudo com: tarefas, caixa de entrada, projetos, notas, calendário, finanças, busca e revisão. Também conto piada, faço conta e dou dica de produtividade. 😄", "Pergunta como fazer qualquer coisa no Drope One, ou pede uma dica, uma piada, as horas, uma conta… Pra ver o tour de novo: engrenagem ⚙️ > Ver o tutorial."]],
];

const FALLBACK = [
  "Hmm, essa eu ainda não sei responder. 🤔 Tenta me perguntar sobre tarefas, finanças, notas, ou pede uma dica!",
  "Ainda tô aprendendo essa! Mas sei explicar o Drope One, contar piada, fazer conta e dar dica de produtividade. 😄",
  "Boa pergunta! Não sei a resposta, mas que tal anotar na Caixa de entrada pra pesquisar depois? 📥",
  "Meus circuitos não acharam essa. 🤖 Pergunta de outro jeito, ou me pede uma piada!",
];

export function answer(q: string, name = ""): string {
  const tx = norm(q);
  for (const [re, r] of RULES) {
    if (!re.test(tx)) continue;
    const out = typeof r === "function" ? r(tx, name) : pick(r);
    if (out) return out;
  }
  return t(pick(FALLBACK));
}
