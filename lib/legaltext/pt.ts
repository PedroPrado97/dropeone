import { OWNER, PRICES, ownerAddress, type LegalPack } from "../owner";

const who = () => `${OWNER.name} (CNPJ ${OWNER.cnpj}, responsável ${OWNER.person})`;
const contato = () => `e-mail ${OWNER.email} ou WhatsApp ${OWNER.whatsapp}`;

const PT: LegalPack = {
  updated: "14 de dezembro de 2026",
  titles: {
    terms: "Termos de Uso", privacy: "Política de Privacidade", refund: "Reembolso e arrependimento",
    updated: "Última atualização", back: "Voltar ao Drope One", company: "Quem somos", askRefund: "Pedir reembolso no WhatsApp",
  },

  terms: () => [
    { h: "1. O que é o Drope One", p: [
      `O Drope One é uma plataforma na internet (um site) para organizar a sua vida: tarefas, notas, projetos, caixa de entrada, compromissos, calendário do ano, finanças pessoais, cuidados com pets, agentes de inteligência artificial (Drope Fit, Drope Travel e Drope Class) e o mascote que conversa com você. Ele é feito e vendido por ${who()}, com endereço em ${ownerAddress()}, aqui chamada de "nós".`,
      "Ao marcar \"Li e concordo\" você aceita estes Termos e a Política de Privacidade. Se não concordar, não use a plataforma.",
    ]},
    { h: "2. Quem pode usar", p: [
      "Você precisa ter 18 anos ou mais, ou usar com a autorização de um responsável legal.",
      "Sua conta é pessoal. Guarde sua senha e não a compartilhe. Se achar que alguém entrou na sua conta, fale com a gente na hora.",
    ]},
    { h: "3. Planos e preços", p: [
      "O acesso é pago. Os planos são:",
      [
        `Anual: ${PRICES.annual} por ano. Na pré-venda (${PRICES.presaleWhen.pt}), ${PRICES.presale} por ano.`,
        `Mensal: ${PRICES.monthly} por mês, em forma de assinatura no cartão: cobrada todo dia 1º, por 12 meses. Depois da 12ª parcela não há cobrança nova; para continuar, é só nos procurar.`,
        `Fora do Brasil, em dólar: ${PRICES.usdAnnual} por ano ou ${PRICES.usdMonthly} por mês. Em euro: ${PRICES.eurAnnual} por ano ou ${PRICES.eurMonthly} por mês. Essas compras são combinadas pelo WhatsApp.`,
      ],
      "O pagamento é feito pela InfinitePay. O plano anual é pago de uma vez, no Pix ou no cartão. O preço que aparece na tela antes de pagar é o que vale. Se um dia o preço mudar, o período que você já pagou não muda.",
      "Compras feitas antes do lançamento oficial: o acesso é liberado na hora, e o período pago (1 ano ou 1 mês) só começa a contar em 1º de janeiro de 2027. Até lá, é bônus.",
      "Os planos incluem tudo que existe na plataforma. As funções de inteligência artificial têm um limite de uso por dia, que pode mudar para manter o serviço funcionando para todos.",
    ]},
    { h: "4. Renovação e cancelamento", p: [
      "Plano anual: é pago uma vez e vale por 12 meses. Não tem renovação automática; nós não guardamos seu cartão e o plano simplesmente vence no fim dos 12 meses. Para continuar, é só nos procurar.",
      `Plano mensal (assinatura): a InfinitePay cobra ${PRICES.monthly} no seu cartão todo dia 1º, durante 12 meses. Ao fim do 12º mês a assinatura termina sozinha e não há cobrança nova; ela só continua se você nos procurar. Você também pode cancelar antes quando quiser, sem multa, pelo WhatsApp ${OWNER.whatsapp} ou pelo e-mail ${OWNER.email}; a partir daí nenhuma cobrança nova é feita e o acesso vai até o fim do mês já pago.`,
      "No plano anual, uns 5 dias antes do vencimento mandamos um aviso por e-mail. Se você não renovar, o acesso fica pausado, mas nada é apagado: seus dados continuam guardados e voltam na hora quando você renovar. Renovando antes do vencimento, o tempo novo é somado a partir da data em que o plano venceria.",
    ]},
    { h: "5. Direito de arrependimento e reembolso", p: [
      "Você pode desistir da compra em até 7 dias corridos depois do pagamento e recebe 100% do valor de volta, sem precisar explicar o motivo (Código de Defesa do Consumidor, art. 49). Quem mora na União Europeia ou no Reino Unido tem 14 dias.",
      `Para pedir, fale com a gente pelo ${contato()}, informando o e-mail da conta. A devolução é feita pelo mesmo meio de pagamento (Pix de volta ou estorno no cartão) em até 7 dias úteis depois do pedido. No cartão, o estorno aparece na fatura conforme as regras do banco.`,
      "Depois do reembolso o acesso é encerrado. Antes disso você pode baixar uma cópia dos seus dados em Ajustes. Passados os 7 dias, não devolvemos o período já pago, mas você continua com todos os outros direitos de consumidor, por exemplo se a plataforma não funcionar como prometido.",
    ]},
    { h: "6. O que você guarda é seu", p: [
      "Tudo que você escreve ou envia (textos, valores, datas, imagens e arquivos) continua sendo seu. Você nos autoriza apenas a guardar, processar e mostrar esse conteúdo para você, que é o que faz a plataforma funcionar.",
      "Você é responsável pelo que coloca aqui. Não use o Drope One para nada ilegal, para guardar conteúdo de outras pessoas sem permissão, nem para tentar invadir, sobrecarregar ou copiar o sistema.",
    ]},
    { h: "7. Inteligência artificial e dicas não são conselho profissional", p: [
      "Os cálculos, planos, treinos, roteiros, explicações e frases do mascote e dos agentes são uma ajuda para organizar. A inteligência artificial pode errar ou inventar informações. Nada disso substitui médico, nutricionista, educador físico, contador, consultor financeiro, agente de viagens, professor ou outro profissional. Confira o que for importante; as decisões são suas.",
    ]},
    { h: "8. Funcionamento", p: [
      "Fazemos o possível para a plataforma ficar no ar e funcionar bem, mas ela pode ter falhas, ficar fora do ar para manutenção e ganhar ou mudar telas e funções com o tempo. Recomendamos baixar de vez em quando uma cópia dos seus dados em Ajustes.",
    ]},
    { h: "9. Encerrar a conta", p: [
      `Você mesmo pode apagar sua conta quando quiser, em Ajustes > Conta > Apagar minha conta. Na hora, apagamos a conta e tudo o que você guardou (tarefas, notas, projetos, agenda, calendário, finanças, pets, imagens e conversas), sem precisar pedir para ninguém. Se preferir, também pode pedir pelo ${contato()}.`,
      "Podemos pausar ou encerrar uma conta que descumpra estes Termos. Se o Drope One for encerrado, avisaremos com antecedência para você baixar seus dados e devolveremos a parte proporcional do período pago que ainda não foi usada.",
    ]},
    { h: "10. Limite de responsabilidade", p: [
      "Na medida permitida pela lei, não respondemos por prejuízos indiretos causados por falhas, indisponibilidade, perda de dados ou decisões tomadas com base no que a plataforma mostra. Nada aqui tira qualquer direito que a lei do consumidor garante a você.",
    ]},
    { h: "11. Mudanças nestes Termos", p: [
      "Podemos atualizar estes Termos. Quando a mudança for importante, vamos pedir que você aceite de novo ao entrar. Mudanças não alteram o preço nem o prazo de um período já pago.",
    ]},
    { h: "12. Lei e foro", p: [
      `Estes Termos seguem as leis do Brasil. Fica escolhido o foro de ${OWNER.city}, mas você sempre pode usar o foro da sua cidade. Quem mora fora do Brasil mantém as proteções de consumidor que a lei do seu país garante.`,
    ]},
    { h: "13. Contato", p: [
      `${OWNER.name} (${OWNER.legalName}) · CNPJ ${OWNER.cnpj} · ${ownerAddress()} · ${OWNER.email} · WhatsApp ${OWNER.whatsapp}.`,
    ]},
  ],

  privacy: () => [
    { h: "1. Quem cuida dos seus dados", p: [
      `O responsável pelos seus dados (o "controlador", na LGPD e no GDPR) é ${who()}, com endereço em ${ownerAddress()}. O encarregado de dados (DPO) é ${OWNER.person}. Para qualquer assunto de privacidade, fale pelo ${contato()}.`,
      "Esta política segue a Lei Geral de Proteção de Dados do Brasil (LGPD, Lei 13.709/2018) e, para quem está na União Europeia ou no Reino Unido, o Regulamento Geral de Proteção de Dados (GDPR).",
    ]},
    { h: "2. Quais dados guardamos", p: [[
      "Conta: e-mail, senha (guardada embaralhada, nem nós conseguimos ver), nome, sobrenome, data de nascimento, cidade, idioma, o perfil que você escolher (estudante, autônomo, CLT...) e o nome que você deu ao mascote.",
      "Compra: plano, valor, data, número do pedido e até quando o plano vale. Os dados do cartão ou do Pix ficam só com a InfinitePay; nós nunca recebemos o número do seu cartão.",
      "O que você cadastra: tarefas, notas, projetos, caixa de entrada, compromissos, calendário do ano, finanças (contas, gastos, rendas, dívidas, caixinhas e metas), pets (rotina, saúde, vacinas e gastos), as imagens e PDFs que você anexar e as conversas com o mascote e os agentes.",
      "Dados sensíveis que você decidir anotar, como informações de saúde no Drope Fit ou de saúde dos pets.",
      "Notificações: se você ligar os lembretes, guardamos o endereço técnico que o navegador cria para receber avisos.",
      "Aceite: a versão destes termos que você aceitou, a data e o navegador usado, como prova do seu consentimento.",
      "Dados técnicos: endereço IP, data, hora e navegador, que nós e os nossos fornecedores registramos por segurança.",
    ]]},
    { h: "3. Para que usamos e com qual base legal", p: [[
      "Para prestar o serviço que você comprou (execução de contrato; LGPD art. 7º, V; GDPR art. 6(1)(b)): criar e manter sua conta, guardar e mostrar suas informações, fazer os cálculos, mandar lembretes, o código de cadastro e o aviso de vencimento do plano.",
      "Para cumprir a lei (obrigação legal; LGPD art. 7º, II; GDPR art. 6(1)(c)): guardar registros de compra e os registros de acesso exigidos pelo Marco Civil da Internet.",
      "Para segurança e melhoria (legítimo interesse; LGPD art. 7º, IX; GDPR art. 6(1)(f)): evitar fraudes e invasões, corrigir erros e entender falhas.",
      "Dados sensíveis (como saúde) que você escolher anotar e o uso das funções de inteligência artificial: com base no seu consentimento (LGPD art. 11, I; GDPR art. 9(2)(a)). Você retira o consentimento quando quiser, apagando esse conteúdo ou deixando de usar a IA.",
    ]]},
    { h: "4. O que nunca fazemos", p: [
      "Não vendemos seus dados. Não mostramos anúncios. Não usamos cookies de propaganda nem ferramentas de rastreamento. Nós não usamos seu conteúdo para treinar inteligência artificial (mas leia no item 5 como funciona a IA do Google).",
    ]},
    { h: "5. Com quem os dados passam", p: [
      "Usamos alguns fornecedores para a plataforma existir. Eles só tratam os dados para isso:",
      [
        "Supabase: banco de dados, login e arquivos. Os dados ficam em servidores em São Paulo (Brasil).",
        "Vercel: hospedagem do site e das funções do servidor. Registra dados técnicos de acesso, inclusive fora do Brasil (EUA).",
        "Hostinger: domínio dropestudio.com.br e envio dos e-mails (código de cadastro, boas-vindas e aviso de vencimento).",
        "InfinitePay: recebe o pagamento (Pix ou cartão). Ela trata os dados de pagamento conforme a política de privacidade dela.",
        "Google Gemini (inteligência artificial): quando você conversa com o mascote ou com os agentes, a sua mensagem e um resumo dos seus dados que ajudam a responder (tarefas, compromissos, finanças, pets) vão para a IA do Google. Usamos o plano gratuito do Gemini, no qual o Google pode guardar e usar essas conversas para melhorar os produtos dele, inclusive com leitura por pessoas. Por isso, não escreva na conversa com a IA nada que você não queira compartilhar (como senhas ou documentos). Se a IA do Google não responder, usamos um modelo gratuito pela Vercel, nas mesmas condições.",
        "Serviços de notificação do navegador (Google, Apple, Mozilla ou Microsoft): entregam os lembretes, que vão criptografados.",
        "OpenStreetMap/OSRM: quando você planeja uma viagem, mandamos só as coordenadas das cidades para calcular a distância.",
        "Fontshare: entrega a fonte das letras (recebe só dados técnicos do navegador).",
        "Microfone: se você usar a voz, o próprio navegador (Google, Apple ou outro) transforma a fala em texto. O Drope One recebe só o texto.",
        "WhatsApp (Meta): só se você escolher falar com o suporte por lá.",
      ],
      "Também podemos compartilhar dados se uma autoridade exigir por lei.",
    ]},
    { h: "6. Dados fora do Brasil", p: [
      "Alguns fornecedores (Vercel, Google e os serviços de notificação) ficam fora do Brasil e da União Europeia, principalmente nos EUA. Nesses casos usamos fornecedores que oferecem as garantias previstas na LGPD (art. 33) e no GDPR (art. 46), como cláusulas contratuais padrão.",
    ]},
    { h: "7. Quem consegue ver", p: [
      "Cada pessoa vê só os próprios dados. O banco tem travas que impedem uma conta de ler a de outra, e os arquivos ficam em pasta privada. A tela de administração mostra só dados da conta (e-mail, nome, plano, vencimento), nunca o conteúdo que você guardou. Quem administra o banco tecnicamente consegue acessá-lo, e só faz isso quando você pede ajuda, para corrigir um erro grave ou por obrigação legal.",
    ]},
    { h: "8. Cookies e o que fica no seu aparelho", p: [
      "Usamos só o que é necessário para funcionar: a sessão de login, o idioma, preferências (como o preço do litro da gasolina) e o progresso do jogo Pingo, guardados no seu navegador. Não usamos cookies de propaganda, de estatística nem de rastreamento. Por isso só mostramos um aviso informativo, sem pedir permissão.",
    ]},
    { h: "9. Por quanto tempo", p: [[
      "Seus dados ficam guardados enquanto sua conta existir. Se o plano vencer, eles continuam guardados para você voltar quando quiser, até você pedir para apagar.",
      "Quando você apaga a conta em Ajustes, seus dados e arquivos são apagados na hora. Se pedir pelo nosso contato, apagamos em até 15 dias. Cópias de segurança automáticas dos fornecedores são substituídas em poucos dias.",
      "Registros de compra ficam guardados por 5 anos, por causa das leis fiscais e do consumidor. Registros de acesso ficam por 6 meses, como pede o Marco Civil da Internet.",
    ]]},
    { h: "10. Seus direitos", p: [
      "Pela LGPD (art. 18) e pelo GDPR (arts. 15 a 22), você pode, a qualquer momento:",
      [
        "saber se tratamos seus dados e ter acesso a eles (em Ajustes > Seus dados você baixa uma cópia de tudo);",
        "corrigir dados errados (dá para editar direto na plataforma);",
        "pedir para apagar sua conta e seus dados;",
        "levar seus dados para outro serviço (a cópia baixada serve para isso);",
        "saber com quem compartilhamos (item 5);",
        "pedir para limitar ou se opor a um uso dos seus dados;",
        "retirar o consentimento;",
        "reclamar na ANPD (Autoridade Nacional de Proteção de Dados) ou, na Europa, na autoridade de proteção de dados do seu país.",
      ],
      `Para pedir, fale pelo ${contato()}. Respondemos em até 15 dias.`,
    ]},
    { h: "11. Menores de idade", p: [
      "O Drope One é feito para maiores de 18 anos. Menores só podem usar com autorização e acompanhamento de um responsável legal. Se soubermos que uma conta é de menor sem essa autorização, podemos apagá-la.",
    ]},
    { h: "12. Segurança", p: [
      "Usamos conexão criptografada (o cadeado do navegador), senha embaralhada, travas de acesso por usuário no banco, arquivos em pasta privada, e não guardamos dados de cartão. Nenhum sistema é 100% seguro: se acontecer um incidente que possa trazer risco a você, avisaremos você e a autoridade de proteção de dados.",
    ]},
    { h: "13. Mudanças nesta política", p: [
      "Se mudarmos algo importante aqui, vamos avisar e pedir seu aceite de novo ao entrar.",
    ]},
  ],

  refund: () => [
    { h: "Você tem 7 dias para desistir", p: [
      "Comprou e mudou de ideia? Você pode desistir em até 7 dias corridos depois do pagamento e recebe 100% de volta, sem precisar explicar o motivo. É o direito de arrependimento do Código de Defesa do Consumidor (art. 49). Quem mora na União Europeia ou no Reino Unido tem 14 dias.",
    ]},
    { h: "Como pedir", p: [[
      `Mande uma mensagem no WhatsApp ${OWNER.whatsapp} ou um e-mail para ${OWNER.email}.`,
      "Informe o e-mail da sua conta no Drope One (e, se tiver, o comprovante do pagamento).",
      "Pronto. A gente confirma o pedido e não faz perguntas.",
    ]]},
    { h: "Quando o dinheiro volta", p: [
      "Em até 7 dias úteis depois do pedido, pelo mesmo meio do pagamento: Pix de volta para quem pagou, ou estorno no cartão. No cartão, o valor aparece na fatura conforme as regras do seu banco (às vezes na fatura seguinte).",
    ]},
    { h: "E os meus dados?", p: [
      "Depois do reembolso o acesso é encerrado. Antes de pedir, você pode baixar uma cópia de tudo em Ajustes > Seus dados. Se quiser, também apagamos tudo de vez.",
    ]},
    { h: "Depois dos 7 dias", p: [
      "O período já pago não é devolvido, mas você continua com todos os seus direitos de consumidor, por exemplo se a plataforma não funcionar como prometido. Lembre: o plano anual não renova sozinho. O mensal é cobrado todo dia 1º por 12 meses e termina sozinho depois disso; você pode cancelar antes, sem multa, para que não haja novas cobranças.",
    ]},
  ],
};
export default PT;
