import { OWNER, PRICES, ownerAddress, type LegalPack } from "../owner";

const who = () => `${OWNER.name} (Brazilian company no. CNPJ ${OWNER.cnpj}, represented by ${OWNER.person})`;
const contact = () => `email ${OWNER.email} or WhatsApp +55 ${OWNER.whatsapp}`;

const EN: LegalPack = {
  updated: "December 14, 2026",
  titles: {
    terms: "Terms of Use", privacy: "Privacy Policy", refund: "Refunds and cancellation",
    updated: "Last updated", back: "Back to Drope One", company: "Who we are", askRefund: "Request a refund on WhatsApp",
  },

  terms: () => [
    { h: "1. What Drope One is", p: [
      `Drope One is an online platform (a website) to organize your life: tasks, notes, projects, inbox, appointments, a yearly calendar, personal finances, pet care, artificial intelligence agents (Drope Fit, Drope Travel and Drope Class) and a mascot that chats with you. It is made and sold by ${who()}, located at ${ownerAddress()}, Brazil, referred to here as "we".`,
      "By ticking \"I have read and agree\" you accept these Terms and the Privacy Policy. If you do not agree, do not use the platform.",
    ]},
    { h: "2. Who can use it", p: [
      "You must be 18 or older, or use it with the permission of a parent or legal guardian.",
      "Your account is personal. Keep your password safe and do not share it. If you think someone got into your account, tell us right away.",
    ]},
    { h: "3. Plans and prices", p: [
      "Access is paid. The plans are:",
      [
        `In US dollars: ${PRICES.usdAnnual} per year or ${PRICES.usdMonthly} per month, arranged with us on WhatsApp.`,
        `In euros: ${PRICES.eurAnnual} per year or ${PRICES.eurMonthly} per month, arranged with us on WhatsApp.`,
        `In Brazil (Brazilian reais): ${PRICES.annual} per year (${PRICES.presale} during the pre-sale, ${PRICES.presaleWhen.en}), paid once through InfinitePay (Pix or card), or ${PRICES.monthly} per month as a card subscription charged on the 1st of each month for 12 months. After the 12th charge nothing more is billed; to continue, just contact us.`,
      ],
      "The annual plan is a single payment. The price shown before you pay is the price that applies. If prices change later, the period you already paid for does not change.",
      "Purchases made before the official launch: access is unlocked right away, and the paid period (1 year or 1 month) only starts counting on January 1, 2027. Until then, it's a bonus.",
      "Plans include everything on the platform. Artificial intelligence features have a daily usage limit, which may change to keep the service running well for everyone.",
    ]},
    { h: "4. Renewal and cancellation", p: [
      "Annual plan: paid once and valid for 12 months. No automatic renewal; we do not store your card and the plan simply ends after the 12 months. To continue, just contact us.",
      `Monthly plan (subscription): InfinitePay charges your card on the 1st of each month for 12 months. At the end of the 12th month the subscription ends on its own with no new charge; it only continues if you contact us. You can also cancel earlier anytime, with no fee, on WhatsApp +55 ${OWNER.whatsapp} or by email at ${OWNER.email}; after that no new charges are made and access lasts until the end of the month already paid.`,
      "For the annual plan, about 5 days before it ends, we send you a reminder by email. If you do not renew, access is paused, but nothing is deleted: your data stays saved and comes back as soon as you renew. If you renew early, the new time is added from the date your plan would end.",
    ]},
    { h: "5. Right to cancel and refunds", p: [
      "You can cancel your purchase within 7 calendar days after paying and get 100% of your money back, no reason needed (Brazilian Consumer Code, art. 49). If you live in the European Union or the United Kingdom, you have 14 days.",
      `To ask, contact us by ${contact()} and tell us your account email. We refund through the same payment method within 7 business days of your request. Card refunds show on your statement according to your bank's rules.`,
      "After a refund, access ends. Before that, you can download a copy of your data in Settings. After the cancellation period, the period already paid is not refunded, but you keep all your other consumer rights, for example if the platform does not work as promised.",
    ]},
    { h: "6. What you store is yours", p: [
      "Everything you write or upload (text, amounts, dates, images and files) remains yours. You only authorize us to store, process and show this content to you, which is what makes the platform work.",
      "You are responsible for what you put here. Do not use Drope One for anything illegal, to store other people's content without permission, or to try to break into, overload or copy the system.",
    ]},
    { h: "7. AI and tips are not professional advice", p: [
      "The calculations, plans, workouts, itineraries, explanations and messages from the mascot and the agents are there to help you get organized. Artificial intelligence can be wrong or make things up. None of it replaces a doctor, nutritionist, trainer, accountant, financial adviser, travel agent, teacher or any other professional. Double-check anything important; the decisions are yours.",
    ]},
    { h: "8. How the service runs", p: [
      "We do our best to keep the platform online and working well, but it may have bugs, go offline for maintenance, and gain or change screens and features over time. We recommend downloading a copy of your data from Settings every now and then.",
    ]},
    { h: "9. Closing your account", p: [
      `You can delete your account yourself at any time, in Settings > Account > Delete my account. Your account and everything you saved (tasks, notes, projects, appointments, calendar, finances, pets, images and conversations) are deleted right away, without asking anyone. If you prefer, you can also ask us by ${contact()}.`,
      "We may pause or close an account that breaks these Terms. If Drope One shuts down, we will warn you in advance so you can download your data, and we will refund the unused part of your paid period.",
    ]},
    { h: "10. Limitation of liability", p: [
      "To the extent allowed by law, we are not liable for indirect losses caused by failures, downtime, data loss or decisions made based on what the platform shows. Nothing here removes any right that consumer law gives you.",
    ]},
    { h: "11. Changes to these Terms", p: [
      "We may update these Terms. When a change is important, we will ask you to accept again when you sign in. Changes do not alter the price or length of a period you already paid for.",
    ]},
    { h: "12. Governing law", p: [
      `These Terms are governed by the laws of Brazil, with the courts of ${OWNER.city} chosen, without prejudice to your right to use the courts where you live. If you live outside Brazil, you keep the mandatory consumer protections of your country.`,
    ]},
    { h: "13. Contact", p: [
      `${OWNER.name} (${OWNER.legalName}) · CNPJ ${OWNER.cnpj} · ${ownerAddress()}, Brazil · ${OWNER.email} · WhatsApp +55 ${OWNER.whatsapp}.`,
    ]},
  ],

  privacy: () => [
    { h: "1. Who takes care of your data", p: [
      `The party responsible for your data (the "controller", under Brazil's LGPD and the EU/UK GDPR) is ${who()}, located at ${ownerAddress()}, Brazil. Our data protection officer (DPO) is ${OWNER.person}. For any privacy matter, contact us by ${contact()}.`,
      "This policy follows Brazil's General Data Protection Law (LGPD, Law 13,709/2018) and, for people in the European Union or the United Kingdom, the General Data Protection Regulation (GDPR).",
    ]},
    { h: "2. What data we keep", p: [[
      "Account: email, password (stored scrambled, not even we can see it), first and last name, date of birth, city, language, the profile you choose (student, freelancer, employee...) and the name you gave the mascot.",
      "Purchase: plan, amount, date, order number and when your plan ends. Card or Pix details stay only with InfinitePay; we never receive your card number.",
      "What you add: tasks, notes, projects, inbox, appointments, yearly calendar, finances (accounts, expenses, income, debts, savings boxes and goals), pets (routine, health, vaccines and expenses), the images and PDFs you attach, and your conversations with the mascot and agents.",
      "Sensitive data you choose to write down, such as health information in Drope Fit or about your pets.",
      "Notifications: if you turn on reminders, we keep the technical address your browser creates to receive them.",
      "Consent: the version of these terms you accepted, the date and the browser used, as proof of your consent.",
      "Technical data: IP address, date, time and browser, which we and our providers log for security.",
    ]]},
    { h: "3. Why we use it and on what legal basis", p: [[
      "To provide the service you bought (performance of a contract; LGPD art. 7, V; GDPR art. 6(1)(b)): creating and keeping your account, storing and showing your information, doing the calculations, sending reminders, the sign-up code and the plan expiry notice.",
      "To comply with the law (legal obligation; LGPD art. 7, II; GDPR art. 6(1)(c)): keeping purchase records and the access logs required by Brazil's Internet Civil Framework.",
      "For security and improvement (legitimate interest; LGPD art. 7, IX; GDPR art. 6(1)(f)): preventing fraud and break-ins, fixing errors and understanding failures.",
      "Sensitive data (such as health) that you choose to write down, and the use of the artificial intelligence features: based on your consent (LGPD art. 11, I; GDPR art. 9(2)(a)). You can withdraw consent at any time by deleting that content or not using the AI.",
    ]]},
    { h: "4. What we never do", p: [
      "We do not sell your data. We do not show ads. We do not use advertising cookies or tracking tools. We do not use your content to train artificial intelligence (but read in section 5 how Google's AI works).",
    ]},
    { h: "5. Who the data goes to", p: [
      "We use a few providers to run the platform. They only process data for that purpose:",
      [
        "Supabase: database, sign-in and files. Data is stored on servers in São Paulo (Brazil).",
        "Vercel: hosting for the website and server functions. It logs technical access data, including outside Brazil (USA).",
        "Hostinger: the dropestudio.com.br domain and sending emails (sign-up code, welcome and plan expiry notice).",
        "InfinitePay: processes payments (Pix or card) under its own privacy policy.",
        "Google Gemini (artificial intelligence): when you chat with the mascot or the agents, your message and a summary of your data that helps answer (tasks, appointments, finances, pets) are sent to Google's AI. We use Gemini's free plan, under which Google may store and use these conversations to improve its products, including human review. So do not write anything in AI chats that you do not want to share (such as passwords or documents). If Google's AI does not answer, we use a free model through Vercel under the same conditions.",
        "Browser notification services (Google, Apple, Mozilla or Microsoft): deliver reminders, which are encrypted.",
        "OpenStreetMap/OSRM: when you plan a trip, we only send the coordinates of the cities to calculate the distance.",
        "Fontshare: serves the typeface (receives only technical browser data).",
        "Microphone: if you use your voice, your own browser (Google, Apple or other) turns speech into text. Drope One only receives the text.",
        "WhatsApp (Meta): only if you choose to contact support there.",
      ],
      "We may also share data when required by law.",
    ]},
    { h: "6. Data outside your country", p: [
      "Your data is mainly stored in Brazil. Some providers (Vercel, Google and the notification services) are located elsewhere, mostly in the USA. In these cases we rely on providers that offer the safeguards required by the LGPD (art. 33) and the GDPR (art. 46), such as standard contractual clauses. For people in the EU/UK, data stored in Brazil is also protected by these same safeguards.",
    ]},
    { h: "7. Who can see it", p: [
      "Each person sees only their own data. The database has locks that stop one account from reading another, and files are kept in a private folder. The admin screen shows only account data (email, name, plan, expiry date), never the content you stored. Whoever technically manages the database can access it, and only does so when you ask for help, to fix a serious error, or when required by law.",
    ]},
    { h: "8. Cookies and what stays on your device", p: [
      "We only use what is needed for the platform to work: your sign-in session, language, preferences (such as the fuel price) and your progress in the Pingo game, stored in your browser. We do not use advertising, analytics or tracking cookies, so we only show an informative notice instead of asking for consent.",
    ]},
    { h: "9. How long we keep it", p: [[
      "Your data is kept for as long as your account exists. If your plan expires, it stays saved so you can come back whenever you want, until you ask us to delete it.",
      "When you delete your account in Settings, your data and files are erased right away. If you ask us through our contact, we erase them within 15 days. Providers' automatic backups are overwritten within a few days.",
      "Purchase records are kept for 5 years because of tax and consumer laws. Access logs are kept for 6 months, as required by Brazil's Internet Civil Framework.",
    ]]},
    { h: "10. Your rights", p: [
      "Under the LGPD (art. 18) and the GDPR (arts. 15 to 22), you can at any time:",
      [
        "find out whether we process your data and access it (in Settings > Your data you can download a copy of everything);",
        "correct wrong data (you can edit it directly on the platform);",
        "ask us to delete your account and data;",
        "take your data to another service (the downloaded copy works for that);",
        "know who we share it with (section 5);",
        "ask us to restrict or object to a use of your data;",
        "withdraw your consent;",
        "complain to Brazil's ANPD or, in Europe, to the data protection authority of your country.",
      ],
      `To make a request, contact us by ${contact()}. We reply within 15 days.`,
    ]},
    { h: "11. Minors", p: [
      "Drope One is made for people aged 18 or over. Minors may only use it with the permission and supervision of a parent or legal guardian. If we learn that an account belongs to a minor without that permission, we may delete it.",
    ]},
    { h: "12. Security", p: [
      "We use encrypted connections (the padlock in your browser), scrambled passwords, per-user locks in the database and private file folders, and we do not store card data. No system is 100% secure: if an incident could put you at risk, we will tell you and the data protection authority.",
    ]},
    { h: "13. Changes to this policy", p: [
      "If we change anything important here, we will let you know and ask you to accept again when you sign in.",
    ]},
  ],

  refund: () => [
    { h: "You have 7 days to change your mind", p: [
      "Bought it and changed your mind? You can cancel within 7 calendar days after paying and get 100% back, no reason needed (Brazilian Consumer Code, art. 49). If you live in the European Union or the United Kingdom, you have 14 days.",
    ]},
    { h: "How to ask", p: [[
      `Send a message on WhatsApp +55 ${OWNER.whatsapp} or an email to ${OWNER.email}.`,
      "Tell us the email of your Drope One account (and, if you have it, the payment receipt).",
      "That's it. We confirm your request, no questions asked.",
    ]]},
    { h: "When you get the money back", p: [
      "Within 7 business days of your request, through the same payment method. Card refunds show on your statement according to your bank's rules (sometimes on the next statement).",
    ]},
    { h: "What about my data?", p: [
      "After the refund, access ends. Before asking, you can download a copy of everything in Settings > Your data. If you want, we also delete everything for good.",
    ]},
    { h: "After the cancellation period", p: [
      "The period already paid is not refunded, but you keep all your consumer rights, for example if the platform does not work as promised. Remember: the annual plan does not renew on its own. The monthly plan is charged on the 1st of each month for 12 months and ends on its own after that; you can cancel earlier, with no fee, so there are no new charges.",
    ]},
  ],
};
export default EN;
