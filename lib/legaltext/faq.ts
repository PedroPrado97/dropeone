import { OWNER, PRICES, type LegalLang, type Section } from "../owner";

/** Perguntas e respostas (compra, planos, reembolso, conta e dados) em PT/EN/ES. Cada seção = uma pergunta. */
const W = () => OWNER.whatsapp, E = () => OWNER.email;

const PT = (): Section[] => [
  { h: "Quais são os planos e quanto custam?", p: [
    `Anual: ${PRICES.annual} por ano, pago uma vez (Pix ou cartão). Na pré-venda (${PRICES.presaleWhen.pt}), sai por ${PRICES.presale}.`,
    `Mensal: a partir de ${PRICES.monthly} por mês, pago um mês de cada vez, só no cartão. Esse é o valor em 1x; parcelando em mais vezes, há juros e o total aumenta.`,
    "Os dois planos têm tudo que existe na plataforma. A única diferença é o jeito de pagar." ]},
  { h: "Como funciona a cobrança do plano mensal?", p: [
    "Você paga um mês de cada vez, só no cartão de crédito. Não tem cobrança automática nem fidelidade.",
    "Uns 5 dias antes de vencer, mandamos um e-mail. Para continuar, é só pagar o mês seguinte pelo link desse e-mail. Se não pagar, o acesso pausa e nada é apagado." ]},
  { h: "E o plano anual renova sozinho?", p: [
    "Não. Ele é pago uma vez e vale por 12 meses. Não guardamos seu cartão.",
    "Uns 5 dias antes de vencer, mandamos um e-mail avisando. Se quiser continuar, é só renovar ou falar com a gente." ]},
  { h: "Comprei antes do lançamento. Quando começa a contar?", p: [
    "O acesso é liberado na hora, mas o período pago só começa a contar em 1º de janeiro de 2027. Até lá, é bônus." ]},
  { h: "Posso desistir e pedir meu dinheiro de volta?", p: [
    "Sim. Você tem 7 dias corridos depois do pagamento para desistir e receber 100% de volta, sem precisar explicar o motivo. É o direito de arrependimento do Código de Defesa do Consumidor (art. 49).",
    "Quem mora na União Europeia ou no Reino Unido tem 14 dias." ]},
  { h: "Como peço o reembolso?", p: [
    [`Mande mensagem no WhatsApp ${W()} ou e-mail para ${E()}.`, "Informe o e-mail da sua conta (e o comprovante, se tiver).", "Pronto. A gente confirma e não faz perguntas."] ]},
  { h: "Em quanto tempo o dinheiro volta?", p: [
    "Em até 7 dias úteis depois do pedido, pelo mesmo meio do pagamento: Pix de volta para quem pagou no Pix, ou estorno no cartão.",
    "No cartão, o valor aparece na fatura conforme as regras do seu banco (às vezes só na fatura seguinte)." ]},
  { h: "E depois dos 7 dias?", p: [
    "O período já pago não é devolvido. Mas você continua com todos os seus direitos de consumidor, por exemplo se a plataforma não funcionar como prometido." ]},
  { h: "Como cancelo o plano mensal?", p: [
    "É só não renovar: o mensal não cobra sozinho.",
    `Se você assinou o mensal antigo no cartão (cobrança todo dia 1º), pode cancelar quando quiser e sem multa. Fale com a gente no WhatsApp ${W()} ou no e-mail ${E()}. Depois disso não há nenhuma cobrança nova, e o acesso continua até o fim do mês que você já pagou.` ]},
  { h: "Apagar minha conta cancela a assinatura?", p: [
    "O mensal e o anual não cobram sozinhos, então não sobra nada para cancelar. Só quem assinou o mensal antigo no cartão precisa avisar a gente pelo WhatsApp para parar as cobranças." ]},
  { h: "O que acontece com meus dados quando o plano vence?", p: [
    "Nada é apagado. O acesso fica pausado e tudo continua guardado. Quando você renovar, volta na hora, do jeito que estava." ]},
  { h: "Como apago minha conta e todos os meus dados?", p: [
    "Você mesmo faz isso em Ajustes > Conta > Apagar minha conta. É só digitar APAGAR para confirmar.",
    "Na hora, apagamos sua conta e tudo que você guardou: tarefas, notas, projetos, agenda, calendário, finanças, pets, imagens e conversas. Não dá para desfazer, então baixe uma cópia antes em Ajustes > Seus dados, se quiser.",
    "Só fica guardado o registro do pagamento, que a lei obriga a manter (sem nenhum dado da plataforma)." ]},
  { h: "Moro fora do Brasil. Como compro?", p: [
    `Em dólar: ${PRICES.usdAnnual} por ano ou ${PRICES.usdMonthly} por mês. Em euro: ${PRICES.eurAnnual} por ano ou ${PRICES.eurMonthly} por mês.`,
    `Essas compras são combinadas pelo WhatsApp +55 ${W()}.` ]},
  { h: "Meus dados estão seguros?", p: [
    "Sim. Cada pessoa só enxerga os próprios dados, tudo viaja criptografado e os servidores ficam em São Paulo. Não vendemos seus dados, não mostramos anúncios e não usamos rastreadores.",
    "Detalhes completos estão na Política de Privacidade." ]},
  { h: "O site usa cookies?", p: [
    "Só os necessários para funcionar: manter você conectado e lembrar o idioma e algumas preferências. Não usamos cookies de propaganda, de estatística nem de rastreamento." ]},
  { h: "Ainda tenho dúvida. Com quem falo?", p: [
    `Com a gente mesmo: WhatsApp ${W()} ou e-mail ${E()}.` ]},
];

const EN = (): Section[] => [
  { h: "What plans are there and how much do they cost?", p: [
    `Annual: ${PRICES.annual} per year, paid once (Pix or card). During the pre-sale (${PRICES.presaleWhen.en}), it is ${PRICES.presale}.`,
    `Monthly: from ${PRICES.monthly} per month, paid one month at a time, by card only. That is the single-payment price; installments add interest.`,
    "Both plans include everything on the platform. The only difference is how you pay." ]},
  { h: "How is the monthly plan charged?", p: [
    "You pay one month at a time, by credit card only. There is no automatic charge and no commitment.",
    "About 5 days before it ends, we email you. To continue, just pay for the next month through the link in that email. If you do not, access is paused and nothing is deleted." ]},
  { h: "Does the annual plan renew automatically?", p: [
    "No. It is paid once and lasts 12 months. We do not store your card.",
    "About 5 days before it ends, we email you. If you want to continue, just renew or contact us." ]},
  { h: "I bought before launch. When does my time start?", p: [
    "Access is unlocked right away, but your paid period only starts counting on January 1, 2027. Until then, it is a bonus." ]},
  { h: "Can I change my mind and get my money back?", p: [
    "Yes. You have 7 calendar days after payment to cancel and get 100% back, without giving a reason (Brazilian Consumer Code, art. 49).",
    "If you live in the European Union or the United Kingdom, you have 14 days." ]},
  { h: "How do I ask for a refund?", p: [
    [`Message us on WhatsApp +55 ${W()} or email ${E()}.`, "Tell us your account email (and the receipt, if you have it).", "That's it. We confirm it and ask no questions."] ]},
  { h: "How long does the refund take?", p: [
    "Up to 7 business days after your request, through the same payment method: Pix back, or a reversal on your card.",
    "On cards, the amount shows on your statement according to your bank's rules (sometimes only on the next one)." ]},
  { h: "And after 7 days?", p: [
    "The period already paid is not refunded. But you keep all your consumer rights, for example if the platform does not work as promised." ]},
  { h: "How do I cancel the monthly plan?", p: [
    "Just do not renew: the monthly plan never charges on its own.",
    `If you signed up for the old monthly card subscription (charged on the 1st), you can cancel anytime with no fee. Message us on WhatsApp +55 ${W()} or email ${E()}. After that there are no new charges, and access lasts until the end of the month you already paid.` ]},
  { h: "Does deleting my account cancel the subscription?", p: [
    "Neither plan charges on its own, so there is nothing to cancel. Only people on the old monthly card subscription need to tell us on WhatsApp to stop the charges." ]},
  { h: "What happens to my data when my plan expires?", p: [
    "Nothing is deleted. Access is paused and everything stays saved. When you renew, it comes back right away, just as it was." ]},
  { h: "How do I delete my account and all my data?", p: [
    "You do it yourself in Settings > Account > Delete my account. Just type APAGAR to confirm.",
    "We immediately delete your account and everything you saved: tasks, notes, projects, appointments, calendar, finances, pets, images and conversations. It cannot be undone, so download a copy first in Settings > Your data if you want.",
    "We only keep the payment record, which the law requires (with no platform data)." ]},
  { h: "I live outside Brazil. How do I buy?", p: [
    `In dollars: ${PRICES.usdAnnual} per year or ${PRICES.usdMonthly} per month. In euros: ${PRICES.eurAnnual} per year or ${PRICES.eurMonthly} per month.`,
    `These purchases are arranged on WhatsApp +55 ${W()}.` ]},
  { h: "Is my data safe?", p: [
    "Yes. Each person only sees their own data, everything travels encrypted and the servers are in São Paulo. We do not sell your data, show ads or use trackers.",
    "Full details are in the Privacy Policy." ]},
  { h: "Does the site use cookies?", p: [
    "Only the ones needed to work: keeping you signed in and remembering your language and a few preferences. No advertising, analytics or tracking cookies." ]},
  { h: "Still have a question?", p: [
    `Talk to us directly: WhatsApp +55 ${W()} or email ${E()}.` ]},
];

const ES = (): Section[] => [
  { h: "¿Qué planes hay y cuánto cuestan?", p: [
    `Anual: ${PRICES.annual} al año, en un solo pago (Pix o tarjeta). En la preventa (${PRICES.presaleWhen.es}), cuesta ${PRICES.presale}.`,
    `Mensual: desde ${PRICES.monthly} al mes, pagado un mes a la vez, solo con tarjeta. Es el precio en un solo pago; en cuotas se suman intereses.`,
    "Los dos planes incluyen todo lo que hay en la plataforma. Solo cambia la forma de pago." ]},
  { h: "¿Cómo se cobra el plan mensual?", p: [
    "Pagas un mes a la vez, solo con tarjeta de crédito. No hay cobro automático ni permanencia.",
    "Unos 5 días antes del vencimiento te avisamos por correo. Para seguir, solo paga el mes siguiente con el enlace de ese correo. Si no, el acceso queda en pausa y no se borra nada." ]},
  { h: "¿El plan anual se renueva solo?", p: [
    "No. Se paga una vez y vale 12 meses. No guardamos tu tarjeta.",
    "Unos 5 días antes del vencimiento te avisamos por correo. Si quieres seguir, solo renueva o contáctanos." ]},
  { h: "Compré antes del lanzamiento. ¿Cuándo empieza a contar?", p: [
    "El acceso se libera al instante, pero el periodo pagado solo empieza a contar el 1 de enero de 2027. Hasta entonces, es bonificación." ]},
  { h: "¿Puedo arrepentirme y pedir mi dinero?", p: [
    "Sí. Tienes 7 días corridos después del pago para desistir y recibir el 100%, sin dar explicaciones (Código de Defensa del Consumidor de Brasil, art. 49).",
    "Si vives en la Unión Europea o el Reino Unido, tienes 14 días." ]},
  { h: "¿Cómo pido el reembolso?", p: [
    [`Escríbenos por WhatsApp al +55 ${W()} o a ${E()}.`, "Indica el correo de tu cuenta (y el comprobante, si lo tienes).", "Listo. Lo confirmamos sin hacer preguntas."] ]},
  { h: "¿En cuánto tiempo vuelve el dinero?", p: [
    "En hasta 7 días hábiles después del pedido, por el mismo medio de pago: devolución por Pix o anulación en la tarjeta.",
    "En la tarjeta, el importe aparece según las reglas de tu banco (a veces en el siguiente extracto)." ]},
  { h: "¿Y después de los 7 días?", p: [
    "El periodo ya pagado no se devuelve. Pero conservas todos tus derechos como consumidor, por ejemplo si la plataforma no funciona como se prometió." ]},
  { h: "¿Cómo cancelo el plan mensual?", p: [
    "Solo no lo renueves: el mensual nunca cobra solo.",
    `Si contrataste la antigua suscripción mensual en tarjeta (cobro el día 1), puedes cancelar cuando quieras y sin penalización. Escríbenos por WhatsApp al +55 ${W()} o a ${E()}. Desde entonces no hay cobros nuevos y el acceso dura hasta el final del mes ya pagado.` ]},
  { h: "¿Borrar mi cuenta cancela la suscripción?", p: [
    "Ningún plan cobra solo, así que no hay nada que cancelar. Solo quien tiene la antigua suscripción mensual en tarjeta debe avisarnos por WhatsApp para detener los cobros." ]},
  { h: "¿Qué pasa con mis datos cuando vence el plan?", p: [
    "No se borra nada. El acceso queda en pausa y todo sigue guardado. Cuando renuevas, vuelve al instante, tal como estaba." ]},
  { h: "¿Cómo borro mi cuenta y todos mis datos?", p: [
    "Lo haces tú mismo en Ajustes > Cuenta > Borrar mi cuenta. Solo escribe APAGAR para confirmar.",
    "Al instante borramos tu cuenta y todo lo que guardaste: tareas, notas, proyectos, citas, calendario, finanzas, mascotas, imágenes y conversaciones. No se puede deshacer, así que descarga antes una copia en Ajustes > Tus datos si quieres.",
    "Solo guardamos el registro del pago, que la ley exige (sin datos de la plataforma)." ]},
  { h: "Vivo fuera de Brasil. ¿Cómo compro?", p: [
    `En dólares: ${PRICES.usdAnnual} al año o ${PRICES.usdMonthly} al mes. En euros: ${PRICES.eurAnnual} al año o ${PRICES.eurMonthly} al mes.`,
    `Estas compras se acuerdan por WhatsApp al +55 ${W()}.` ]},
  { h: "¿Mis datos están seguros?", p: [
    "Sí. Cada persona solo ve sus propios datos, todo viaja cifrado y los servidores están en São Paulo. No vendemos tus datos, no mostramos anuncios y no usamos rastreadores.",
    "Todos los detalles están en la Política de Privacidad." ]},
  { h: "¿El sitio usa cookies?", p: [
    "Solo las necesarias para funcionar: mantener tu sesión y recordar el idioma y algunas preferencias. No usamos cookies publicitarias, de estadística ni de rastreo." ]},
  { h: "¿Todavía tienes dudas?", p: [
    `Habla con nosotros: WhatsApp +55 ${W()} o ${E()}.` ]},
];

export const faq = (l: LegalLang): Section[] => (l === "en" ? EN() : l === "es" ? ES() : PT());
export const FAQ_TITLE: Record<LegalLang, string> = { pt: "Perguntas e respostas", en: "Questions and answers", es: "Preguntas y respuestas" };
