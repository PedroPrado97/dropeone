import { OWNER, PRICES, ownerAddress, type LegalPack } from "../owner";

const who = () => `${OWNER.name} (empresa brasileña, CNPJ ${OWNER.cnpj}, responsable ${OWNER.person})`;
const contacto = () => `el correo ${OWNER.email} o WhatsApp +55 ${OWNER.whatsapp}`;

const ES: LegalPack = {
  updated: "14 de diciembre de 2026",
  titles: {
    terms: "Términos de Uso", privacy: "Política de Privacidad", refund: "Reembolso y desistimiento",
    updated: "Última actualización", back: "Volver a Drope One", company: "Quiénes somos", askRefund: "Pedir reembolso por WhatsApp",
  },

  terms: () => [
    { h: "1. Qué es Drope One", p: [
      `Drope One es una plataforma en internet (un sitio web) para organizar tu vida: tareas, notas, proyectos, bandeja de entrada, citas, calendario del año, finanzas personales, cuidado de mascotas, agentes de inteligencia artificial (Drope Fit, Drope Travel y Drope Class) y la mascota que conversa contigo. La hace y la vende ${who()}, con domicilio en ${ownerAddress()}, Brasil, aquí llamada "nosotros".`,
      "Al marcar \"He leído y acepto\" aceptas estos Términos y la Política de Privacidad. Si no estás de acuerdo, no uses la plataforma.",
    ]},
    { h: "2. Quién puede usarla", p: [
      "Debes tener 18 años o más, o usarla con la autorización de tu madre, padre o tutor legal.",
      "Tu cuenta es personal. Guarda tu contraseña y no la compartas. Si crees que alguien entró en tu cuenta, avísanos enseguida.",
    ]},
    { h: "3. Planes y precios", p: [
      "El acceso es de pago. Los planes son:",
      [
        `En euros: ${PRICES.eurAnnual} al año o ${PRICES.eurMonthly} al mes, acordados con nosotros por WhatsApp.`,
        `En dólares: ${PRICES.usdAnnual} al año o ${PRICES.usdMonthly} al mes, acordados por WhatsApp.`,
        `En Brasil (reales): ${PRICES.annual} al año (${PRICES.presale} en la preventa, ${PRICES.presaleWhen.es}), en un solo pago por InfinitePay (Pix o tarjeta), o ${PRICES.monthly} al mes como suscripción en tarjeta cobrada el día 1 de cada mes, durante 12 meses. Después del cobro 12 no hay cobros nuevos; para seguir, solo contáctanos.`,
      ],
      "El plan anual es un pago único. Vale el precio que aparece antes de pagar. Si el precio cambia más adelante, el periodo que ya pagaste no cambia.",
      "Compras hechas antes del lanzamiento oficial: el acceso se libera al momento y el periodo pagado (1 año o 1 mes) empieza a contar el 1 de enero de 2027. Hasta entonces, es un regalo.",
      "Los planes incluyen todo lo que existe en la plataforma. Las funciones de inteligencia artificial tienen un límite de uso diario, que puede cambiar para que el servicio funcione bien para todos.",
    ]},
    { h: "4. Renovación y cancelación", p: [
      "Plan anual: se paga una vez y vale 12 meses. No tiene renovación automática; no guardamos tu tarjeta y el plan simplemente vence al final de los 12 meses. Para seguir, solo contáctanos.",
      `Plan mensual (suscripción): InfinitePay cobra en tu tarjeta el día 1 de cada mes, durante 12 meses. Al final del mes 12 la suscripción termina sola y no hay cobro nuevo; solo continúa si nos contactas. También puedes cancelar antes cuando quieras, sin penalización, por WhatsApp +55 ${OWNER.whatsapp} o por correo a ${OWNER.email}; desde entonces no hay cobros nuevos y el acceso dura hasta el final del mes ya pagado.`,
      "En el plan anual, unos 5 días antes del vencimiento te enviamos un aviso por correo. Si no renuevas, el acceso queda en pausa, pero no se borra nada: tus datos siguen guardados y vuelven al instante cuando renuevas. Si renuevas antes del vencimiento, el tiempo nuevo se suma desde la fecha en que vencería el plan.",
    ]},
    { h: "5. Derecho de desistimiento y reembolso", p: [
      "Puedes desistir de la compra en un plazo de 7 días naturales después del pago y recibir el 100% del dinero, sin tener que explicar el motivo (Código de Defensa del Consumidor de Brasil, art. 49). Si vives en la Unión Europea o en el Reino Unido, tienes 14 días.",
      `Para pedirlo, escríbenos a ${contacto()} indicando el correo de tu cuenta. Devolvemos el dinero por el mismo medio de pago en un plazo de 7 días hábiles desde la solicitud. En tarjeta, el reembolso aparece en el extracto según las reglas de tu banco.`,
      "Tras el reembolso, el acceso termina. Antes puedes descargar una copia de tus datos en Ajustes. Pasado el plazo de desistimiento, no devolvemos el periodo ya pagado, pero conservas todos tus demás derechos como consumidor, por ejemplo si la plataforma no funciona como se prometió.",
    ]},
    { h: "6. Lo que guardas es tuyo", p: [
      "Todo lo que escribes o subes (textos, importes, fechas, imágenes y archivos) sigue siendo tuyo. Solo nos autorizas a guardar, procesar y mostrarte ese contenido, que es lo que hace funcionar la plataforma.",
      "Eres responsable de lo que pones aquí. No uses Drope One para nada ilegal, para guardar contenido de otras personas sin permiso ni para intentar invadir, sobrecargar o copiar el sistema.",
    ]},
    { h: "7. La IA y los consejos no son asesoramiento profesional", p: [
      "Los cálculos, planes, entrenamientos, itinerarios, explicaciones y frases de la mascota y de los agentes son una ayuda para organizarte. La inteligencia artificial puede equivocarse o inventar información. Nada de esto sustituye a un médico, nutricionista, entrenador, contador, asesor financiero, agente de viajes, profesor u otro profesional. Revisa lo importante; las decisiones son tuyas.",
    ]},
    { h: "8. Funcionamiento", p: [
      "Hacemos lo posible para que la plataforma esté en línea y funcione bien, pero puede tener fallos, quedar fuera de servicio por mantenimiento y ganar o cambiar pantallas y funciones con el tiempo. Te recomendamos descargar de vez en cuando una copia de tus datos en Ajustes.",
    ]},
    { h: "9. Cerrar la cuenta", p: [
      `Tú mismo puedes borrar tu cuenta cuando quieras, en Ajustes > Cuenta > Borrar mi cuenta. Al instante borramos la cuenta y todo lo que guardaste (tareas, notas, proyectos, citas, calendario, finanzas, mascotas, imágenes y conversaciones), sin pedírselo a nadie. Si prefieres, también puedes pedirlo escribiendo a ${contacto()}.`,
      "Podemos pausar o cerrar una cuenta que incumpla estos Términos. Si Drope One deja de existir, avisaremos con antelación para que descargues tus datos y devolveremos la parte proporcional del periodo pagado que no se haya usado.",
    ]},
    { h: "10. Límite de responsabilidad", p: [
      "En la medida permitida por la ley, no respondemos por daños indirectos causados por fallos, falta de disponibilidad, pérdida de datos o decisiones tomadas a partir de lo que muestra la plataforma. Nada de esto te quita ningún derecho que te garantice la ley de consumo.",
    ]},
    { h: "11. Cambios en estos Términos", p: [
      "Podemos actualizar estos Términos. Cuando el cambio sea importante, te pediremos que los aceptes de nuevo al entrar. Los cambios no alteran el precio ni la duración de un periodo ya pagado.",
    ]},
    { h: "12. Ley aplicable", p: [
      `Estos Términos se rigen por las leyes de Brasil, con los tribunales de ${OWNER.city}, sin perjuicio de tu derecho a acudir a los tribunales de tu domicilio. Si vives fuera de Brasil, conservas las protecciones obligatorias de consumo de tu país.`,
    ]},
    { h: "13. Contacto", p: [
      `${OWNER.name} (${OWNER.legalName}) · CNPJ ${OWNER.cnpj} · ${ownerAddress()}, Brasil · ${OWNER.email} · WhatsApp +55 ${OWNER.whatsapp}.`,
    ]},
  ],

  privacy: () => [
    { h: "1. Quién cuida tus datos", p: [
      `El responsable de tus datos (el "responsable del tratamiento", según la LGPD de Brasil y el RGPD europeo) es ${who()}, con domicilio en ${ownerAddress()}, Brasil. El delegado de protección de datos (DPO) es ${OWNER.person}. Para cualquier asunto de privacidad, escríbenos a ${contacto()}.`,
      "Esta política sigue la Ley General de Protección de Datos de Brasil (LGPD, Ley 13.709/2018) y, para quienes están en la Unión Europea o en el Reino Unido, el Reglamento General de Protección de Datos (RGPD).",
    ]},
    { h: "2. Qué datos guardamos", p: [[
      "Cuenta: correo, contraseña (guardada cifrada, ni nosotros podemos verla), nombre, apellido, fecha de nacimiento, ciudad, idioma, el perfil que elijas (estudiante, autónomo, asalariado...) y el nombre que diste a la mascota.",
      "Compra: plan, importe, fecha, número de pedido y hasta cuándo vale el plan. Los datos de la tarjeta o del Pix quedan solo con InfinitePay; nunca recibimos el número de tu tarjeta.",
      "Lo que registras: tareas, notas, proyectos, bandeja de entrada, citas, calendario del año, finanzas (cuentas, gastos, ingresos, deudas, cajitas de ahorro y metas), mascotas (rutina, salud, vacunas y gastos), las imágenes y PDF que adjuntes y las conversaciones con la mascota y los agentes.",
      "Datos sensibles que decidas anotar, como información de salud en Drope Fit o de la salud de tus mascotas.",
      "Notificaciones: si activas los recordatorios, guardamos la dirección técnica que crea el navegador para recibirlos.",
      "Aceptación: la versión de estos términos que aceptaste, la fecha y el navegador usado, como prueba de tu consentimiento.",
      "Datos técnicos: dirección IP, fecha, hora y navegador, que nosotros y nuestros proveedores registramos por seguridad.",
    ]]},
    { h: "3. Para qué los usamos y con qué base legal", p: [[
      "Para prestar el servicio que compraste (ejecución de contrato; LGPD art. 7, V; RGPD art. 6.1.b): crear y mantener tu cuenta, guardar y mostrar tu información, hacer los cálculos, enviar recordatorios, el código de registro y el aviso de vencimiento del plan.",
      "Para cumplir la ley (obligación legal; LGPD art. 7, II; RGPD art. 6.1.c): conservar registros de compra y los registros de acceso que exige el Marco Civil de Internet de Brasil.",
      "Para seguridad y mejora (interés legítimo; LGPD art. 7, IX; RGPD art. 6.1.f): evitar fraudes e intrusiones, corregir errores y entender fallos.",
      "Datos sensibles (como salud) que elijas anotar y el uso de las funciones de inteligencia artificial: con base en tu consentimiento (LGPD art. 11, I; RGPD art. 9.2.a). Puedes retirarlo cuando quieras borrando ese contenido o dejando de usar la IA.",
    ]]},
    { h: "4. Lo que nunca hacemos", p: [
      "No vendemos tus datos. No mostramos anuncios. No usamos cookies publicitarias ni herramientas de rastreo. No usamos tu contenido para entrenar inteligencia artificial (pero lee en el punto 5 cómo funciona la IA de Google).",
    ]},
    { h: "5. Con quién se comparten", p: [
      "Usamos algunos proveedores para que la plataforma exista. Solo tratan los datos para eso:",
      [
        "Supabase: base de datos, inicio de sesión y archivos. Los datos están en servidores en São Paulo (Brasil).",
        "Vercel: alojamiento del sitio y de las funciones del servidor. Registra datos técnicos de acceso, también fuera de Brasil (EE. UU.).",
        "Hostinger: dominio dropestudio.com.br y envío de correos (código de registro, bienvenida y aviso de vencimiento).",
        "InfinitePay: recibe los pagos (Pix o tarjeta) según su propia política de privacidad.",
        "Google Gemini (inteligencia artificial): cuando conversas con la mascota o con los agentes, tu mensaje y un resumen de tus datos que ayudan a responder (tareas, citas, finanzas, mascotas) se envían a la IA de Google. Usamos el plan gratuito de Gemini, en el que Google puede guardar y usar esas conversaciones para mejorar sus productos, incluso con revisión humana. Por eso, no escribas en el chat con la IA nada que no quieras compartir (como contraseñas o documentos). Si la IA de Google no responde, usamos un modelo gratuito a través de Vercel, en las mismas condiciones.",
        "Servicios de notificación del navegador (Google, Apple, Mozilla o Microsoft): entregan los recordatorios, que van cifrados.",
        "OpenStreetMap/OSRM: cuando planeas un viaje, solo enviamos las coordenadas de las ciudades para calcular la distancia.",
        "Fontshare: entrega la tipografía (recibe solo datos técnicos del navegador).",
        "Micrófono: si usas la voz, tu propio navegador (Google, Apple u otro) convierte el habla en texto. Drope One solo recibe el texto.",
        "WhatsApp (Meta): solo si eliges hablar con soporte por ahí.",
      ],
      "También podemos compartir datos si una autoridad lo exige por ley.",
    ]},
    { h: "6. Datos fuera de tu país", p: [
      "Tus datos se guardan principalmente en Brasil. Algunos proveedores (Vercel, Google y los servicios de notificación) están en otros países, sobre todo en EE. UU. En esos casos usamos proveedores que ofrecen las garantías previstas en la LGPD (art. 33) y en el RGPD (art. 46), como las cláusulas contractuales tipo. Para quienes están en la UE o el Reino Unido, los datos guardados en Brasil cuentan con esas mismas garantías.",
    ]},
    { h: "7. Quién puede verlos", p: [
      "Cada persona ve solo sus propios datos. La base de datos tiene bloqueos que impiden que una cuenta lea la de otra, y los archivos están en una carpeta privada. La pantalla de administración muestra solo datos de la cuenta (correo, nombre, plan, vencimiento), nunca el contenido que guardaste. Quien administra técnicamente la base de datos puede acceder a ella, y solo lo hace cuando pides ayuda, para corregir un error grave o por obligación legal.",
    ]},
    { h: "8. Cookies y lo que queda en tu dispositivo", p: [
      "Solo usamos lo necesario para que funcione: la sesión iniciada, el idioma, preferencias (como el precio del combustible) y tu progreso en el juego Pingo, guardados en tu navegador. No usamos cookies publicitarias, de estadística ni de rastreo, por eso solo mostramos un aviso informativo, sin pedir consentimiento.",
    ]},
    { h: "9. Durante cuánto tiempo", p: [[
      "Tus datos se guardan mientras exista tu cuenta. Si el plan vence, siguen guardados para que vuelvas cuando quieras, hasta que pidas borrarlos.",
      "Cuando borras la cuenta en Ajustes, tus datos y archivos se eliminan al instante. Si lo pides por nuestro contacto, los eliminamos en un plazo de 15 días. Las copias de seguridad automáticas de los proveedores se sustituyen en pocos días.",
      "Los registros de compra se guardan 5 años por las leyes fiscales y de consumo. Los registros de acceso se guardan 6 meses, como exige el Marco Civil de Internet de Brasil.",
    ]]},
    { h: "10. Tus derechos", p: [
      "Según la LGPD (art. 18) y el RGPD (arts. 15 a 22), puedes en cualquier momento:",
      [
        "saber si tratamos tus datos y acceder a ellos (en Ajustes > Tus datos descargas una copia de todo);",
        "corregir datos erróneos (puedes editarlos directamente en la plataforma);",
        "pedir que borremos tu cuenta y tus datos;",
        "llevar tus datos a otro servicio (la copia descargada sirve para eso);",
        "saber con quién los compartimos (punto 5);",
        "pedir que limitemos un uso de tus datos u oponerte a él;",
        "retirar tu consentimiento;",
        "reclamar ante la ANPD de Brasil o, en Europa, ante la autoridad de protección de datos de tu país.",
      ],
      `Para pedirlo, escríbenos a ${contacto()}. Respondemos en un plazo de 15 días.`,
    ]},
    { h: "11. Menores de edad", p: [
      "Drope One está hecho para mayores de 18 años. Los menores solo pueden usarlo con autorización y supervisión de su madre, padre o tutor legal. Si sabemos que una cuenta es de un menor sin esa autorización, podemos borrarla.",
    ]},
    { h: "12. Seguridad", p: [
      "Usamos conexión cifrada (el candado del navegador), contraseñas cifradas, bloqueos de acceso por usuario en la base de datos y carpetas privadas para los archivos, y no guardamos datos de tarjetas. Ningún sistema es 100% seguro: si ocurre un incidente que pueda ponerte en riesgo, te avisaremos a ti y a la autoridad de protección de datos.",
    ]},
    { h: "13. Cambios en esta política", p: [
      "Si cambiamos algo importante aquí, te avisaremos y te pediremos que lo aceptes de nuevo al entrar.",
    ]},
  ],

  refund: () => [
    { h: "Tienes 7 días para desistir", p: [
      "¿Compraste y cambiaste de idea? Puedes desistir en un plazo de 7 días naturales después del pago y recibir el 100% de vuelta, sin explicar el motivo (Código de Defensa del Consumidor de Brasil, art. 49). Si vives en la Unión Europea o en el Reino Unido, tienes 14 días.",
    ]},
    { h: "Cómo pedirlo", p: [[
      `Envía un mensaje por WhatsApp al +55 ${OWNER.whatsapp} o un correo a ${OWNER.email}.`,
      "Indica el correo de tu cuenta de Drope One (y, si lo tienes, el comprobante de pago).",
      "Listo. Confirmamos la solicitud sin hacer preguntas.",
    ]]},
    { h: "Cuándo vuelve el dinero", p: [
      "En un plazo de 7 días hábiles desde la solicitud, por el mismo medio de pago. En tarjeta, el importe aparece en el extracto según las reglas de tu banco (a veces en el siguiente).",
    ]},
    { h: "¿Y mis datos?", p: [
      "Tras el reembolso, el acceso termina. Antes de pedirlo, puedes descargar una copia de todo en Ajustes > Tus datos. Si quieres, también lo borramos todo definitivamente.",
    ]},
    { h: "Después del plazo", p: [
      "El periodo ya pagado no se devuelve, pero conservas todos tus derechos como consumidor, por ejemplo si la plataforma no funciona como se prometió. Recuerda: el plan anual no se renueva solo. El mensual se cobra el día 1 de cada mes durante 12 meses y termina solo después; puedes cancelarlo antes, sin penalización, para que no haya cobros nuevos.",
    ]},
  ],
};
export default ES;
