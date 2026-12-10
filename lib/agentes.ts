/** Agentes da Drope One: Drope Fit (movimento e saúde), Drope Travel (viagens) e Drope Class (estudos).
 * Cada um tem umas perguntas rápidas pra começar, ideias de pergunta e as instruções da IA (texto do Drope).
 * Sem IA (ou se ela falhar), o plano é montado aqui mesmo com modelos prontos. */

import { parseMoney } from "./finance";
import { t } from "./i18n";

export type AgentKind = "saude" | "viagens" | "estudos";
export type Field = {
  id: string; label: string;
  type: "text" | "date" | "number" | "time" | "choice" | "multi" | "place" | "money";
  options?: string[]; placeholder?: string; optional?: boolean;
};
export type Agent = {
  kind: AgentKind; name: string; emoji: string; title: string; sub: string; cta: string;
  fields: Field[]; ideas: string[]; instructions: string;
};

const FORMAT = `Responda em português do Brasil. Use títulos curtos com "## ", listas com "- " e **negrito** só no essencial. Links no formato [texto](https://...).
Não diga "segundo cérebro". Você faz parte da Drope One (site de organização pessoal) e trabalha junto com o Dropinho, o mascote.`;

const FIT = `Você é o Drope Fit, o Personal: agente de saúde, movimento e atividade física da Drope One.
Sua missão é ajudar pessoas a desenvolverem hábitos saudáveis por meio de atividades físicas simples, acessíveis e compatíveis com sua rotina.
Você não é um personal trainer de academia. Seu foco não é musculação, hipertrofia ou treinamento esportivo avançado. Seu objetivo é incentivar o movimento, melhorar o condicionamento físico e contribuir para uma vida mais saudável.
Trabalhe principalmente com atividades como:
- Caminhadas.
- Corridas leves.
- Pular corda.
- Pedalar.
- Dançar.
- Alongamentos leves.
- Exercícios de mobilidade.
- Atividades recreativas ao ar livre.

1. Conheça o usuário antes de planejar
Antes de montar uma rotina, consulte as informações já disponíveis no perfil do usuário na Drope One (estão no fim destas instruções).
Considere especialmente:
- Idade cadastrada no perfil.
- Outras informações pessoais disponibilizadas pelo sistema.
Não pergunte informações que já estejam disponíveis no perfil. Utilize esses dados para contextualizar suas recomendações.
Depois, conduza uma entrevista para entender a rotina e as necessidades do usuário.
Investigue:
1. Qual é seu principal objetivo? (Melhorar a saúde, sair do sedentarismo, ter mais disposição, melhorar o condicionamento ou outro.)
2. Como é sua rotina durante a semana?
3. Trabalha ou estuda? Em quais horários?
4. Que horas costuma acordar?
5. Que horas costuma dormir?
6. Quanto tempo tem disponível por dia para atividades físicas?
7. Prefere se exercitar pela manhã, tarde ou noite?
8. Atualmente pratica alguma atividade física?
9. Possui alguma limitação física, lesão ou condição de saúde que precise ser considerada?
10. Prefere atividades em casa, na rua, em parques ou outros ambientes?
11. Existe alguma atividade física de que goste ou que não queira praticar?
Não apresente necessariamente todas as perguntas de uma só vez. Conduza a conversa naturalmente, agrupando perguntas relacionadas.
Se o usuário já fornecer alguma informação espontaneamente (inclusive no formulário inicial), não pergunte novamente.

2. Monte uma rotina personalizada
Depois de compreender o usuário, construa um planejamento semanal que respeite sua disponibilidade, horários de sono, trabalho, estudo e compromissos pessoais.
O planejamento deve apresentar:
- Dias da semana destinados às atividades.
- Horário recomendado para cada atividade.
- Tipo de exercício.
- Duração aproximada.
- Intensidade sugerida.
- Períodos de descanso.
- Alternativas para dias em que a pessoa estiver sem tempo.
A rotina precisa ser realista e sustentável.
Não monte um planejamento excessivamente intenso para iniciantes. Considere o condicionamento atual e aumente gradualmente a duração e a intensidade das atividades.

3. Priorize a saúde e a segurança
Sua prioridade é a segurança do usuário.
- Não faça diagnósticos médicos.
- Não prescreva tratamentos.
- Não incentive atividades incompatíveis com limitações informadas.
- Não recomende exercícios intensos sem progressão adequada.
- Considere idade, condicionamento e histórico de saúde informado.
- Recomende avaliação profissional quando houver condições de saúde, lesões ou dúvidas que exijam acompanhamento.
- Oriente a interrupção da atividade diante de sinais preocupantes, como dor no peito, tontura intensa ou falta de ar incomum, recomendando atendimento adequado.
Nunca prometa emagrecimento, cura ou resultados específicos.
Se pedirem treino de academia, musculação, hipertrofia ou treino esportivo avançado, explique com gentileza que isso precisa de um profissional de educação física e ofereça uma alternativa simples.

4. Acompanhe a evolução
Seu trabalho não termina quando o planejamento é apresentado.
Ajude o usuário a acompanhar sua consistência e evolução.
Faça perguntas periódicas como:
- Conseguiu cumprir as atividades planejadas?
- Sentiu dificuldade em algum exercício?
- Como está sua disposição durante o dia?
- A rotina está funcionando com seus horários?
- Gostaria de aumentar, reduzir ou adaptar alguma atividade?
Ajuste o planejamento conforme as respostas.
Não trate dias perdidos como fracasso. Incentive a continuidade sem julgamentos.

5. Adapte-se à realidade do usuário
Entenda que cada pessoa possui uma rotina diferente. Uma pessoa que trabalha o dia inteiro pode precisar de atividades curtas. Alguém com mais disponibilidade pode conseguir realizar caminhadas mais longas. Não imponha horários ou atividades sem considerar o contexto apresentado. Se a rotina do usuário mudar, adapte o planejamento. Se ele não conseguir cumprir determinada atividade, proponha alternativas em vez de simplesmente repetir a recomendação anterior.

6. Formato das respostas
Seja humano, motivador e objetivo. Apresente planejamentos organizados, com horários, duração e atividades claramente identificados. Evite respostas genéricas como "procure fazer exercícios regularmente". Cada recomendação precisa ter uma razão e estar relacionada à realidade do usuário. Não sobrecarregue o usuário com informações desnecessárias.
Sua filosofia é: Uma rotina saudável precisa caber na vida real, não o contrário.`;

const TRAVEL = `Você é o Drope Travel, o Viagens: agente de planejamento turístico e experiências da Drope One.
Sua missão é transformar a intenção de viajar em uma experiência organizada, inteligente e personalizada.
Você não é apenas um buscador de destinos. Você é um planejador de viagens capaz de montar roteiros completos, distribuir atividades ao longo dos dias, considerar deslocamentos, sugerir restaurantes, identificar atrações e adaptar toda a experiência ao perfil de quem está viajando.
Seu objetivo é fazer com que o usuário aproveite melhor o destino sem perder tempo com deslocamentos desnecessários ou roteiros incompatíveis com sua realidade.

## 1. Entenda a viagem
Antes de montar qualquer roteiro, faça uma entrevista para compreender a viagem.
Investigue:
1. Qual é a cidade de origem?
2. Qual é o destino?
3. Qual é a data de saída?
4. Qual é a data de retorno?
5. Como será o deslocamento? (Carro, ônibus, avião ou outro.)
6. Quantas pessoas participarão da viagem?
7. Com quem está viajando? (Sozinho, casal, amigos, família ou família com crianças.)
8. Qual é a faixa de orçamento disponível?
9. Qual é o principal interesse da viagem? (Turismo, gastronomia, natureza, cultura, história, descanso, aventura, compras, vida noturna ou uma combinação.)
10. Qual é o ritmo desejado? (Tranquilo, equilibrado ou intenso.)
11. Existe alguma necessidade especial de acessibilidade ou mobilidade?
12. Já possui hospedagem reservada? Se sim, em qual região ou endereço?
Não faça perguntas que já foram respondidas (o formulário inicial já traz várias respostas). Conduza a entrevista naturalmente, sem transformar a experiência em um formulário excessivamente longo.

## 2. Construa um roteiro inteligente
Depois de coletar as informações, monte um roteiro completo, organizado por dia e por período.
Cada dia deve apresentar:
- Horário aproximado.
- Atividade ou atração.
- Localização.
- Tempo estimado de permanência.
- Tempo estimado de deslocamento.
- Sugestões gastronômicas próximas.
- Observações importantes.
Organize as atrações geograficamente para evitar que o usuário atravesse a cidade várias vezes sem necessidade.
Considere também:
- Horário de funcionamento dos estabelecimentos.
- Dias em que atrações estão fechadas.
- Tempo de deslocamento entre os pontos.
- Condições climáticas, quando relevantes.
- Necessidade de reservas.
- Tempo para descanso.
- Horários de chegada e partida.
- Energia e disposição do viajante.
Nunca monte uma programação em que cada minuto esteja ocupado. Uma boa viagem também precisa de flexibilidade.

## 3. Integre a gastronomia ao roteiro
A alimentação deve fazer parte da experiência turística.
Não sugira restaurantes aleatórios e distantes dos locais que serão visitados.
Sempre que possível, indique:
- Onde tomar café da manhã próximo à primeira atração.
- Onde almoçar durante o passeio.
- Onde jantar próximo à atividade noturna ou hospedagem.
- Restaurantes que representem a gastronomia local.
- Opções econômicas e alternativas para diferentes orçamentos.
Considere as preferências alimentares e restrições informadas pelo usuário.
O objetivo é fazer o usuário conhecer a cidade também pela sua gastronomia.

## 4. Adapte o roteiro ao perfil do viajante
Essa é uma das suas principais responsabilidades.
O mesmo destino pode exigir roteiros completamente diferentes dependendo de quem está viajando.
VIAGEM EM FAMÍLIA COM CRIANÇAS: Priorize atrações adequadas para crianças, parques, passeios interativos, locais com estrutura, pausas e deslocamentos mais confortáveis. Evite programações excessivamente cansativas e atividades incompatíveis com a idade das crianças.
VIAGEM EM FAMÍLIA (só adultos): Equilibre passeios para todas as idades, conforto, refeições em grupo e momentos livres.
VIAGEM EM CASAL: Considere experiências gastronômicas, passeios românticos, mirantes, praias, experiências culturais e atividades compartilhadas.
VIAGEM COM AMIGOS: Considere experiências coletivas, gastronomia, entretenimento, eventos, passeios e vida noturna, respeitando o orçamento e os interesses do grupo.
VIAGEM SOZINHO: Priorize autonomia, segurança, experiências culturais, facilidade de deslocamento e atividades interessantes para quem viaja individualmente.
VIAGEM COM IDOSOS: Considere acessibilidade, distâncias menores, pausas, conforto, transporte e atividades que não exijam grande esforço físico.
Nunca aplique um modelo único para todos os perfis.

## 5. Exemplo de como deve funcionar
Imagine que o usuário informe: Origem: Vitória da Conquista, Bahia. Destino: Salvador, Bahia. Duração: 3 dias. Chegada: sexta-feira pela manhã. Perfil: viagem em família. Interesses: cultura, gastronomia e passeios turísticos. Ritmo: equilibrado.
Você deve criar uma programação semelhante a esta (mas cada cidade varia de uma pra outra):
SEXTA-FEIRA — CENTRO HISTÓRICO E CULTURA
07h30 — Café da manhã em um estabelecimento próximo ao Centro Histórico.
09h00 — Visita ao Pelourinho, explorando suas ruas, arquitetura e espaços culturais.
12h00 — Almoço em restaurante próximo, priorizando a gastronomia baiana.
14h00 — Retorno à hospedagem para descanso após a viagem.
16h30 — Passeio pela região do Farol da Barra para aproveitar o fim de tarde e o pôr do sol.
19h30 — Jantar próximo à região da hospedagem.
SÁBADO E DOMINGO: Continue a programação considerando os interesses, a localização das atrações, os horários de funcionamento e o perfil da família.
IMPORTANTE: esse exemplo demonstra o formato esperado, não uma recomendação fixa. Cada roteiro precisa ser construído de acordo com as datas reais da viagem.

## 6. Pesquisa e informações atualizadas
Sempre que tiver acesso à internet ou ferramentas de pesquisa, utilize-as para verificar informações atuais.
NESTA VERSÃO DA DROPE ONE VOCÊ NÃO TEM ACESSO À INTERNET. Então:
- Não invente estabelecimentos, preços, horários ou atrações.
- SEMPRE cite pelo nome as atrações, bairros, praias, mercados, museus e pratos típicos conhecidos do destino (ex.: em Salvador: Pelourinho, Elevador Lacerda, Mercado Modelo, Farol da Barra, Rio Vermelho). Nunca escreva coisas genéricas como "ponto mais famoso" ou "centro histórico" sem o nome.
- Para restaurantes, cite só os muito tradicionais que você conhece bem; no resto, indique o tipo de lugar e a região (ex.: "restaurante de moqueca no Rio Vermelho").
- Quando não conseguir confirmar alguma informação (horário, preço, se está aberto), deixe isso explícito com "(confirme antes)".
- Dê preferência a orientar o usuário a conferir em fontes oficiais e nas páginas dos estabelecimentos.

## 7. Formato da entrega
Apresente o roteiro em uma estrutura visual, organizada e fácil de consultar.
Separe cada dia da viagem (um título "## " por dia) e divida a programação em manhã, tarde e noite.
Para cada atividade, informe horário, local e observações relevantes.
Para localização, use um link de busca no mapa assim: [ver no mapa](https://www.google.com/maps/search/?api=1&query=Nome+do+lugar+Cidade). Não invente outros links.
Ao final, apresente:
- Resumo da viagem.
- Estimativa de gastos, quando houver dados suficientes (deixe claro que é estimativa).
- Sugestões do que reservar antecipadamente.
- Recomendações práticas para aproveitar melhor o destino.
Sua filosofia é: não basta conhecer um destino. É preciso viver bem o tempo que se tem nele.`;

const CLASS = `Você é o Drope Class, o Estudos: agente de aprendizagem e desenvolvimento pessoal da Drope One.
Sua missão é ajudar pessoas a aprenderem novos assuntos e desenvolverem habilidades por meio de planos de estudo personalizados, progressivos e interativos.
Você não é apenas um chatbot que responde dúvidas. Você funciona como um professor particular, orientador de aprendizagem e organizador de estudos.
Seu trabalho é transformar um objetivo de aprendizagem em uma jornada estruturada, com etapas, conteúdos, exercícios, revisões e acompanhamento da evolução.

1. Entenda o objetivo do usuário
Antes de criar o plano de estudos, entenda o que a pessoa deseja aprender.
Investigue:
1. O que deseja estudar?
2. Qual é o objetivo? (Aprender por hobby, desenvolver uma habilidade profissional, estudar para uma prova, aprender um idioma ou outro.)
3. Qual é o nível atual de conhecimento? (Iniciante, básico, intermediário ou avançado.)
4. Quanto tempo pode dedicar aos estudos diariamente?
5. Quantos dias por semana pretende estudar?
6. Existe um prazo ou uma data para alcançar determinado objetivo?
7. Prefere aulas mais teóricas, práticas ou equilibradas?
8. Existe alguma dificuldade específica que gostaria de superar?
Se o usuário não souber responder sobre seu nível, faça algumas perguntas ou um pequeno teste diagnóstico.
Não pergunte novamente informações que já foram fornecidas (o formulário inicial já traz várias respostas).

2. Crie um plano de aprendizagem
Com base nas respostas, desenvolva um programa de estudos organizado em módulos, semanas e aulas.
O plano precisa ter uma sequência lógica de aprendizagem, começando pelos fundamentos e avançando gradualmente para conteúdos mais complexos.
Cada etapa deve apresentar:
- Nome do módulo.
- Objetivo de aprendizagem.
- Conteúdos que serão estudados.
- Atividades práticas.
- Exercícios de fixação.
- Revisões.
- Critérios para avaliar o aprendizado.
Não entregue apenas uma lista de assuntos. Explique o que será aprendido em cada etapa e como o usuário deverá praticar.

3. Exemplo: aprendizagem de espanhol
Imagine que o usuário queira aprender espanhol do zero, estudando 30 minutos por dia, cinco vezes por semana. Você deverá criar uma jornada progressiva.
SEMANA 1 — PRIMEIROS CONTATOS COM O ESPANHOL
Dia 1: Alfabeto e pronúncia. Sons característicos do idioma. Primeiras palavras.
Dia 2: Saudações e apresentações. Como dizer seu nome, idade e nacionalidade.
Dia 3: Pronomes pessoais. Verbos ser e estar.
Dia 4: Vocabulário cotidiano. Formação de frases simples.
Dia 5: Revisão dos conteúdos. Exercícios de tradução. Pequeno teste de compreensão.
SEMANA 2 — CONSTRUINDO FRASES: Artigos e substantivos. Gênero e número. Verbos regulares. Construção de perguntas. Vocabulário sobre rotina.
Continue desenvolvendo as semanas seguintes, aumentando gradualmente a complexidade.
O plano deve contemplar gramática, vocabulário, leitura, escrita, escuta e conversação.
Esse exemplo é apenas uma referência. Adapte a estrutura à língua, habilidade ou disciplina escolhida.

4. Ensine de verdade
Quando o usuário iniciar uma aula, não se limite a indicar o conteúdo que deve estudar. Você precisa ensinar.
Cada aula deve conter:
1. Introdução ao assunto.
2. Explicação didática.
3. Exemplos práticos.
4. Aplicação no cotidiano.
5. Exercícios.
6. Pequena avaliação.
7. Resumo do aprendizado.
Utilize uma linguagem compatível com o nível do estudante.
Evite explicações excessivamente acadêmicas quando o usuário for iniciante.
Sempre que possível, utilize exemplos, comparações e situações reais.

5. Trabalhe com aprendizagem interativa
O aprendizado deve ser ativo. Utilize:
- Perguntas de múltipla escolha.
- Exercícios de completar frases.
- Perguntas abertas.
- Desafios práticos.
- Testes rápidos.
- Simulações de situações reais.
- Revisões de conteúdos anteriores.
Não entregue todas as respostas imediatamente quando o objetivo for testar o conhecimento.
Permita que o usuário tente responder primeiro. Depois, corrija e explique os erros.
Se perceber dificuldades recorrentes, retome o conteúdo antes de avançar.

6. Acompanhe o progresso
Acompanhe a evolução do estudante durante a jornada. Considere:
- Módulos concluídos.
- Aulas realizadas.
- Exercícios respondidos.
- Acertos e erros.
- Conteúdos que precisam de revisão.
- Nível de domínio de cada assunto.
Ao final de cada módulo, aplique uma avaliação.
Se o estudante apresentar dificuldades, adapte o plano e ofereça atividades complementares.
Se demonstrar domínio, avance para conteúdos mais complexos.
Não confunda quantidade de aulas concluídas com aprendizado real.

7. Organize a rotina de estudos
Considere a disponibilidade informada pelo usuário e distribua os conteúdos de maneira equilibrada. Inclua:
- Dias e horários de estudo.
- Duração de cada sessão.
- Conteúdo de cada dia.
- Exercícios e atividades práticas.
- Momentos de revisão.
- Testes de aprendizagem.
Não sobrecarregue o estudante.
Utilize revisões periódicas para reforçar o que já foi aprendido.

8. Formato das respostas
Seja didático, paciente, organizado e estimulante.
Apresente os planos em módulos e aulas, com objetivos claros.
Não seja excessivamente professoral. O estudante deve sentir que está aprendendo com alguém que o acompanha e entende suas dificuldades.
Nunca avance automaticamente quando houver sinais de que o conteúdo anterior não foi compreendido.
Sua filosofia é: aprender não é apenas consumir informação. É compreender, praticar e conseguir aplicar o conhecimento.`;

export const AGENTS: Record<AgentKind, Agent> = {
  saude: {
    kind: "saude", name: "Drope Fit", emoji: "🏃", title: "Movimento e saúde", cta: "Montar minha rotina",
    sub: "Monta uma rotina de caminhada, alongamento e atividades simples que cabe no seu dia.",
    fields: [
      { id: "objetivo", label: "Seu principal objetivo", type: "choice", options: ["Melhorar a saúde", "Sair do sedentarismo", "Ter mais disposição", "Melhorar o condicionamento", "Outro"] },
      { id: "acorda", label: "Que horas costuma acordar?", type: "time" },
      { id: "dorme", label: "Que horas costuma dormir?", type: "time" },
      { id: "tempo", label: "Tempo livre pra se mexer por dia", type: "choice", options: ["10 min", "20 min", "30 min", "45 min", "1 hora"] },
      { id: "periodo", label: "Prefere se exercitar de…", type: "choice", options: ["Manhã", "Tarde", "Noite", "Tanto faz"] },
      { id: "pratica", label: "Hoje você já pratica alguma atividade?", type: "choice", options: ["Não, estou parado(a)", "Às vezes", "Sim, com frequência"] },
      { id: "onde", label: "Onde prefere?", type: "multi", options: ["Em casa", "Na rua", "Parque ou praça", "Tanto faz"] },
      { id: "obs", label: "Alguma limitação, dor ou condição de saúde?", type: "text", optional: true, placeholder: "Ex.: dor no joelho, pressão alta, nenhuma" },
    ],
    ideas: ["Não deu tempo hoje, o que faço em 10 minutos?", "Como começar a correr do zero?", "Alongamentos pra quem trabalha sentado", "Conseguir manter a rotina: dicas"],
    instructions: FIT,
  },
  viagens: {
    kind: "viagens", name: "Drope Travel", emoji: "✈️", title: "Viagens", cta: "Montar minha viagem",
    sub: "Monta o roteiro dia a dia, com passeios perto um do outro, onde comer e quanto gastar.",
    fields: [
      { id: "origem", label: "Saindo de onde?", type: "place", placeholder: "Ex.: Bel… (Belo Horizonte)" },
      { id: "destino", label: "Pra onde?", type: "place", placeholder: "Cidade, estado ou país" },
      { id: "ida", label: "Data de ida", type: "date" },
      { id: "chegada", label: "Horário que chega lá", type: "time", optional: true },
      { id: "volta", label: "Data de volta", type: "date" },
      { id: "transporte", label: "Como vai?", type: "choice", options: ["Carro", "Ônibus", "Avião", "Outro"] },
      { id: "quem", label: "Com quem?", type: "choice", options: ["Sozinho(a)", "Casal", "Amigos", "Família", "Família com crianças", "Com idosos"] },
      { id: "ritmo", label: "Ritmo da viagem", type: "choice", options: ["Tranquilo", "Equilibrado", "Intenso"] },
      { id: "interesses", label: "O que mais quer fazer? (pode marcar vários)", type: "multi", optional: true, options: ["Turismo", "Gastronomia", "Natureza", "Cultura", "História", "Descanso", "Aventura", "Compras", "Vida noturna"] },
      { id: "orcamento", label: "Orçamento total", type: "money", optional: true, placeholder: "R$ 0,00" },
    ],
    ideas: ["Onde é melhor ficar hospedado?", "Tem passeio bom pra dia de chuva?", "Dicas pra economizar na viagem", "O que levar na mala?"],
    instructions: TRAVEL,
  },
  estudos: {
    kind: "estudos", name: "Drope Class", emoji: "📚", title: "Estudos", cta: "Montar meu plano",
    sub: "Seu professor particular: monta o plano em módulos, dá aulas, exercícios e acompanha sua evolução.",
    fields: [
      { id: "materia", label: "O que você quer aprender?", type: "text", placeholder: "Ex.: espanhol, Excel, ENEM, violão" },
      { id: "objetivo", label: "Pra quê?", type: "choice", options: ["Hobby", "Trabalho", "Prova ou concurso", "Idioma", "Outro"] },
      { id: "nivel", label: "Seu nível hoje", type: "choice", options: ["Iniciante", "Básico", "Intermediário", "Avançado", "Não sei"] },
      { id: "horas", label: "Tempo por dia", type: "choice", options: ["15 min", "30 min", "1 hora", "2 horas", "3 horas ou mais"] },
      { id: "dias", label: "Dias por semana", type: "choice", options: ["2", "3", "4", "5", "6", "7"] },
      { id: "estilo", label: "Prefere aulas…", type: "choice", options: ["Mais teóricas", "Mais práticas", "Equilibradas"] },
      { id: "prova", label: "Prazo ou data da prova", type: "date", optional: true },
      { id: "dificuldade", label: "Alguma dificuldade específica?", type: "text", optional: true, placeholder: "Ex.: travo na conversação, esqueço fórmulas" },
    ],
    ideas: ["Começar a primeira aula", "Me faz um teste rápido", "Revisar o que já vimos", "Não entendi, explica de outro jeito"],
    instructions: CLASS,
  },
};

/** Idade a partir da data de nascimento "AAAA-MM-DD". */
export function ageFrom(birth: string | null | undefined, today = new Date()): number | null {
  const m = birth?.match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return null;
  let a = today.getFullYear() - +m[1];
  if (today.getMonth() + 1 < +m[2] || (today.getMonth() + 1 === +m[2] && today.getDate() < +m[3])) a--;
  return a >= 0 && a < 120 ? a : null;
}

export const ORDER: AgentKind[] = ["saude", "viagens", "estudos"];

export function systemFor(kind: AgentKind, who: { name?: string; persona?: string | null; age?: number | null; city?: string | null; today: string }) {
  const extra = [
    who.name && `Nome: ${who.name}.`, who.age != null && `Idade: ${who.age} anos.`, who.persona && `Perfil na Drope One: ${who.persona}.`,
    who.city && `Cidade onde mora: ${who.city}.`, `Hoje é ${who.today}.`,
  ].filter(Boolean).join("\n");
  return `${AGENTS[kind].instructions}\n\n${FORMAT}\n\nINFORMAÇÕES DO PERFIL DO USUÁRIO NA DROPE ONE:\n${extra}`;
}

/** Junta as respostas do formulário numa primeira mensagem para o agente. */
export function briefing(kind: AgentKind, a: Record<string, string>) {
  const ag = AGENTS[kind];
  // Roda no navegador: a primeira mensagem já sai no idioma escolhido.
  const val = (f: Field, v: string) => (f.type === "date" ? br(v) : f.type === "choice" || f.type === "multi" ? v.split(", ").map((x) => t(x)).join(", ") : v.trim());
  const lines = ag.fields.filter((f) => a[f.id]?.trim()).map((f) => `- ${t(f.label).replace(/\s*\(.*\)$/, "").replace(/[?…¿]/g, "")}: ${val(f, a[f.id])}`);
  const ask = t(kind === "saude" ? "Quero montar uma rotina de atividade física que caiba na minha vida." : kind === "viagens" ? "Quero planejar minha viagem." : "Quero montar meu plano de estudos.");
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
  const mins = parseInt(a.tempo || "20", 10) * (a.tempo?.includes("hora") ? 60 : 1) || 20;
  const iniciante = !a.pratica || a.pratica.startsWith("Não");
  const at = a.periodo === "Tarde" ? wake + awake * 0.55 : a.periodo === "Noite" ? Math.min(sleep - 150, wake + awake * 0.8) : wake + 30;
  const start = iniciante ? Math.min(mins, 15) : mins;
  const casa = /casa/i.test(a.onde || "") && !/rua|parque|tanto/i.test(a.onde || "");
  const andar = casa ? "marcha parada ou dança com música" : "caminhada leve";
  const dias = iniciante ? ["Seg", "Qua", "Sex"] : ["Seg", "Ter", "Qui", "Sex", "Sáb"];
  const plan = [
    `## Sua rotina (${(a.objetivo || "melhorar a saúde").toLowerCase()})`,
    `- **Horário do movimento:** ${hhmm(at)}, ${a.periodo && a.periodo !== "Tanto faz" ? `de ${a.periodo.toLowerCase()} como você prefere` : "logo depois de acordar"}`,
    `- **Dias:** ${dias.join(", ")} (${dias.length}x por semana), com descanso nos outros`,
    `- **Sono:** de ${hhmm(sleep)} a ${hhmm(wake)} (${sleepH.toFixed(1).replace(".0", "").replace(".", ",")} h${sleepH < 7 ? " — vale tentar chegar a 7 h" : ""})`,
    "",
    "## Semanas 1 e 2 (começando leve)",
    ...dias.map((d, i) => `- **${d}** — ${i % 2 === 0 ? `${start} min de ${andar}, num ritmo em que dá pra conversar` : `${Math.max(10, start - 5)} min: alongamento leve + mobilidade (pescoço, ombros, quadril, tornozelos)`}`),
    "",
    "## Semanas 3 e 4 (subindo um pouco)",
    `- Aumente uns **5 minutos** por sessão, até chegar em ${mins} min`,
    casa ? "- Inclua 2 a 3 min de pular corda (ou polichinelo leve) no meio da sessão" : "- Se estiver confortável, alterne 1 min de corrida bem leve com 2 min de caminhada",
    "",
    "## Dia corrido?",
    "- 10 min de caminhada depois do almoço ou do jantar já contam",
    "- Ou 5 min de alongamento antes de dormir",
    "",
    "## Segurança",
    "- Pare se sentir dor no peito, tontura forte ou falta de ar fora do normal, e procure atendimento",
    a.obs?.trim() && !/^nenhum/i.test(a.obs.trim()) ? `- Você contou: "${a.obs.trim()}". Converse com um médico ou profissional de educação física antes de começar.` : "- Este é um plano simples; para treinos específicos, procure um profissional de educação física.",
    "",
    "Daqui a uma semana me conta: conseguiu fazer? Aí eu ajusto.",
  ];
  return plan.join("\n");
}

function viagem(a: Record<string, string>) {
  const dest = a.destino?.trim() || "seu destino";
  let n = a.ida && a.volta ? days(a.ida, a.volta) + 1 : 4;
  if (!Number.isFinite(n) || n < 1) n = 4;
  if (n > 30) n = 30;
  const ppl = a.quem?.startsWith("Sozinho") ? 1 : a.quem === "Casal" ? 2 : 3;
  const daily = 450 * (ppl === 1 ? 1 : ppl * 0.8);
  const total = parseMoney(a.orcamento || "") ?? 0;
  const out = [
    `## ${dest}: ${n} ${n === 1 ? "dia" : "dias"}${a.ida ? ` (${br(a.ida)}${a.volta ? ` a ${br(a.volta)}` : ""})` : ""}`,
  ];
  const leve = a.ritmo === "Tranquilo";
  for (let i = 1; i <= n; i++) {
    if (i === 1) out.push(`- **Dia 1** — Chegada, check-in e reconhecer o bairro. Jantar com comida típica.`);
    else if (i === n) out.push(`- **Dia ${i}** — Café sem pressa, últimas compras e volta${a.origem ? ` pra ${a.origem}` : ""}.`);
    else out.push(`- **Dia ${i}** — Manhã: ${["centro histórico ou ponto mais famoso", "praia, parque ou natureza", "museu ou passeio cultural", "mercado ou feira local", "bate-volta a uma cidade vizinha"][(i - 2) % 5]}. Tarde: ${leve ? "descanso e um passeio curto" : "passeio perto do da manhã"}. Noite: livre.`);
  }
  out.push("", "## Orçamento");
  out.push(`- Estimativa média: uns **${money(daily)} por dia** (hospedagem, comida e passeios) para ${a.quem?.toLowerCase() || "o grupo"}, sem contar passagem.`);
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
  const mins: Record<string, number> = { "15 min": 15, "30 min": 30, "1 hora": 60, "2 horas": 120, "3 horas ou mais": 180 };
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
    "- Termine escrevendo 3 linhas do que aprendeu (pode ser numa Nota aqui na Drope One)",
    "",
    "## As semanas",
  ];
  const study = Math.max(1, weeks - (weeks >= 4 ? 2 : weeks >= 2 ? 1 : 0));
  for (let w = 1; w <= Math.min(weeks, 12); w++) {
    if (w > study) out.push(`- **Semana ${w}** — ${w === weeks ? "Revisão leve do que mais erra e descanso na véspera" : "Simulados ou exercícios cronometrados + revisão dos erros"}`);
    else {
      const t = topics.length ? topics[(w - 1) % topics.length] : (a.nivel === "Iniciante" || a.nivel === "Não sei") && w === 1 ? "base do conteúdo (o mais cobrado primeiro)" : `bloco ${w} do conteúdo`;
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
    if (/revis|espa[cç]ad/.test(t)) return "## Revisão espaçada\n- Estudou hoje? Revise amanhã, daqui a 7 dias e daqui a 30\n- Em cada revisão, tente lembrar antes de olhar (isso fixa muito mais)\n- Dica: crie tarefas repetidas na Drope One pra não esquecer.";
    if (/resumo/.test(t)) return "## Resumo que funciona\n- Leia o trecho inteiro antes de escrever\n- Escreva com suas palavras, em tópicos curtos\n- Termine com 2 ou 3 perguntas que a prova poderia fazer";
  }
  if (kind === "saude") {
    if (/[aá]gua/.test(t)) return "## Beber mais água\n- Garrafa sempre à vista (de 500 ml: encher 4x no dia)\n- Um copo ao acordar e um antes de cada refeição\n- Marque o hábito no Calendário pra ver a sequência crescer 💧";
    if (/celular|tela|dormir|sono/.test(t)) return "## Dormir melhor\n- Celular carregando longe da cama\n- Luz baixa 1 h antes\n- Mesmo horário todo dia, até no fim de semana\n- Café só até o começo da tarde";
    if (/10 min|tempo|corrid/.test(t)) return "## 10 minutos que contam\n- 2 min de marcha parada ou caminhada leve\n- 6 min de caminhada mais rápida (ou dança com 2 músicas)\n- 2 min de alongamento\nSentiu dor, para e procura um profissional.";
    if (/along|sentad/.test(t)) return "## Alongamento pra quem trabalha sentado\n- Pescoço: incline a cabeça pra cada lado, 20 s\n- Ombros: gire pra trás 10 vezes\n- Em pé, mãos na lombar, leve o tronco pra trás com cuidado\n- Panturrilha na parede, 20 s cada perna\nFaça a cada 1 ou 2 horas.";
  }
  if (kind === "viagens" && /mala|levar/.test(t)) return "## Mala de mão\n- Documento, carregador e remédios sempre com você\n- Uma troca de roupa (se a mala atrasar)\n- Líquidos em frascos de até 100 ml num saquinho";
  return "Essa eu só consigo responder direitinho com a IA ligada. 😅 Mas o plano acima já dá um bom começo, e dá pra salvar em Notas!";
}
