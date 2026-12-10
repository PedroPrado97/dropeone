/**
 * Termos de Uso e Política de Privacidade do Drope One (LGPD, Lei 13.709/2018).
 * Para atualizar o texto: edite aqui e suba TERMS_VERSION. Quem já aceitou
 * a versão antiga vai ver o pedido de aceite de novo no próximo acesso.
 */
export const TERMS_VERSION = "2026-12-10";
export const UPDATED = "9 de dezembro de 2026";

/** Quem responde pelos dados (o "controlador"). */
export const OWNER = {
  name: "Drope Studio",
  doc: "CNPJ 65.176.384/0001-43, responsável Pedro Henrique Prado Oliveira",
  email: "dropestudio.agencia@gmail.com",
  city: "Vitória da Conquista/BA",
};

export type Section = { h: string; p: (string | string[])[] };

const who = () => `${OWNER.name}${OWNER.doc ? ` (${OWNER.doc})` : ""}`;

export const terms = (): Section[] => [
  { h: "1. O que é o Drope One", p: [
    `O Drope One é um site para organizar a sua vida: tarefas, notas, projetos, agenda, calendário do ano e finanças pessoais, com a ajuda do mascote Dropinho. Ele é mantido por ${who()}, aqui chamado de "nós".`,
    "Ao entrar no Drope One e marcar que concorda, você aceita estes Termos e a Política de Privacidade. Se não concordar, não use o serviço.",
  ]},
  { h: "2. Quem pode usar", p: [
    "Por enquanto o Drope One está em fase de testes e só para convidados. As contas são criadas por nós. Você precisa ter 18 anos ou mais, ou usar com a autorização de um responsável.",
    "Seu acesso é pessoal. Guarde sua senha e não a compartilhe. Se achar que alguém entrou na sua conta, fale com a gente.",
  ]},
  { h: "3. Fase de testes", p: [
    "O Drope One é oferecido de graça e \"do jeito que está\". Como está em testes, pode ter erros, ficar fora do ar, mudar telas ou funções e até perder informações. Recomendamos baixar de vez em quando a cópia dos seus dados em Ajustes.",
  ]},
  { h: "4. O que você guarda é seu", p: [
    "Tudo que você escreve ou envia (textos, valores, datas, imagens) continua sendo seu. Você nos autoriza apenas a guardar e mostrar esse conteúdo para você, que é o que faz o site funcionar.",
    "Você é responsável pelo que coloca aqui. Não use o Drope One para nada ilegal, para guardar conteúdo de outras pessoas sem permissão, nem para tentar invadir, sobrecarregar ou copiar o sistema.",
  ]},
  { h: "5. Finanças e dicas não são conselho profissional", p: [
    "Os cálculos, planos e frases do Dropinho sobre dinheiro, rotina ou qualquer assunto são só uma ajuda para organizar. Eles podem conter erros e não substituem um contador, consultor financeiro, médico ou outro profissional. As decisões são suas.",
  ]},
  { h: "6. Pausar ou encerrar a conta", p: [
    "Você pode parar de usar quando quiser e pedir que a gente apague sua conta e seus dados (veja a Política de Privacidade).",
    "Podemos pausar ou encerrar uma conta que descumpra estes Termos, ou encerrar o serviço. Se o Drope One for encerrado, avisaremos antes, sempre que possível, para você baixar seus dados.",
  ]},
  { h: "7. Limite de responsabilidade", p: [
    "Na medida permitida pela lei, não respondemos por prejuízos causados por falhas, indisponibilidade, perda de dados ou decisões tomadas com base no que o site mostra. Isso não tira nenhum direito que a lei garante a você.",
  ]},
  { h: "8. Mudanças nestes Termos", p: [
    "Podemos atualizar estes Termos. Quando a mudança for importante, vamos pedir que você aceite de novo ao entrar.",
  ]},
  { h: "9. Lei e foro", p: [
    `Estes Termos seguem as leis do Brasil. Fica escolhido o foro de ${OWNER.city}, sem prejuízo do seu direito de usar o foro da sua cidade quando a lei permitir.`,
    `Dúvidas: ${OWNER.email}.`,
  ]},
];

export const privacy = (): Section[] => [
  { h: "1. Quem cuida dos seus dados", p: [
    `O responsável pelos seus dados (o "controlador", como diz a LGPD) é ${who()}. Para qualquer assunto de privacidade, inclusive falar com o encarregado, escreva para ${OWNER.email}.`,
  ]},
  { h: "2. Quais dados guardamos", p: [[
    "Dados da conta: e-mail ou nome de usuário, senha (guardada de forma embaralhada, nem nós conseguimos ver) e data do aceite destes termos.",
    "Perfil: seu nome, o perfil que você escolher (estudante, autônomo, CLT...), sua cidade (para mostrar os feriados dela no calendário) e o tema claro/escuro.",
    "O que você cadastra: tarefas, notas, projetos, caixa de entrada, compromissos, calendário do ano, contas, gastos, rendas, dívidas, metas e as imagens que você anexar.",
    "Dados técnicos básicos de acesso, como endereço IP, data e hora, que os nossos fornecedores registram por segurança.",
  ]]},
  { h: "3. Para que usamos", p: [
    "Só para fazer o Drope One funcionar para você: guardar suas informações, mostrar seus resumos, fazer os cálculos de finanças e as falas do Dropinho, manter sua conta segura e corrigir erros.",
    "Não vendemos seus dados e não mostramos anúncios. Nós não usamos seu conteúdo para treinar inteligência artificial; mas leia no item 4 como funciona a IA do mascote e dos agentes.",
    "Base legal (art. 7º da LGPD): execução do serviço que você pediu (contrato), cumprimento de obrigação legal e legítimo interesse para segurança. Dados de saúde ou outros dados sensíveis que você decidir anotar ficam guardados só para você, com base no seu consentimento, que você pode retirar apagando esse conteúdo.",
  ]},
  { h: "4. Com quem os dados passam", p: [
    "Usamos alguns serviços para o site existir. Eles só tratam os dados para isso:",
    [
      "Supabase: banco de dados, login e imagens. Os dados ficam em servidores em São Paulo (Brasil).",
      "Vercel: hospedagem do site. Pode registrar dados técnicos de acesso em servidores fora do Brasil (por exemplo, EUA), com as garantias de proteção previstas na LGPD.",
      "Fontshare: entrega a fonte das letras do site (recebe só dados técnicos do navegador).",
      "OpenStreetMap/OSRM: quando você planeja uma viagem, mandamos só as coordenadas das cidades de origem e destino para calcular a distância.",
      "Google Gemini (inteligência artificial): quando você conversa com o mascote ou com os agentes (Drope Fit, Drope Travel, Drope Class), a sua mensagem e um resumo dos seus dados que ajudam a responder (tarefas, compromissos, finanças, pets) vão para a IA do Google. Usamos o plano gratuito do Gemini, no qual o Google pode guardar e usar essas conversas para melhorar os produtos dele, inclusive com leitura por pessoas. Por isso, não escreva na conversa com a IA nada que você não queira compartilhar (como senhas ou documentos). Se a IA do Google não responder, usamos um modelo gratuito pela Vercel, nas mesmas condições.",
      "Microfone: se você usar a voz, o próprio navegador (Google, Apple ou outro) transforma a fala em texto. O Drope One recebe só o texto.",
    ],
    "Também podemos compartilhar dados se uma autoridade exigir por lei.",
  ]},
  { h: "5. Quem consegue ver", p: [
    "Cada pessoa vê só os próprios dados. O banco tem travas que impedem uma conta de ler a de outra. O administrador consegue criar, pausar e apagar contas de testadores, mas a tela de Admin não mostra o conteúdo que você guardou. Quem administra o banco de dados tecnicamente consegue acessá-lo, e só faz isso quando você pede ajuda, para corrigir um erro grave ou por obrigação legal.",
  ]},
  { h: "6. No seu aparelho", p: [
    "O Drope One guarda algumas coisas no próprio navegador para funcionar: a sessão de login, preferências (como o preço do litro da gasolina e sua cidade), o progresso do jogo Pingo e cópias temporárias enquanto algo é salvo. Não usamos cookies de propaganda nem de rastreamento.",
  ]},
  { h: "7. Por quanto tempo", p: [
    "Guardamos seus dados enquanto sua conta existir. Se você pedir para apagar a conta, ou se ela for apagada, seus dados e imagens são excluídos. Registros técnicos dos fornecedores são apagados por eles em prazos próprios, e alguns dados podem ser mantidos se a lei mandar.",
  ]},
  { h: "8. Seus direitos (art. 18 da LGPD)", p: [
    "Você pode, a qualquer momento:",
    [
      "saber se tratamos seus dados e ter acesso a eles (em Ajustes > Seus dados você baixa uma cópia de tudo);",
      "corrigir dados errados ou desatualizados (dá para editar direto no site);",
      "pedir para apagar sua conta e seus dados;",
      "levar seus dados para outro serviço (a cópia baixada serve para isso);",
      "saber com quem compartilhamos (item 4);",
      "retirar o consentimento e reclamar na ANPD (Autoridade Nacional de Proteção de Dados).",
    ],
    `Para pedir, escreva para ${OWNER.email}. Respondemos em até 15 dias.`,
  ]},
  { h: "9. Segurança", p: [
    "Usamos conexão criptografada (o cadeado do navegador), senha embaralhada, travas de acesso por usuário e imagens em pasta privada. Nenhum sistema é 100% seguro: se acontecer um incidente que possa trazer risco a você, avisaremos você e a ANPD.",
  ]},
  { h: "10. Mudanças nesta política", p: [
    "Se mudarmos algo importante aqui, vamos avisar e pedir seu aceite de novo ao entrar.",
  ]},
];
