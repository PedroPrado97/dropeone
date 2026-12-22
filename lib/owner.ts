/** Dados da empresa, preços e tipos dos textos legais (usado por lib/legal.ts e lib/legaltext/*). */
import { SUPORTE_TEL, SUPORTE_NUM } from "./suporte";

/** Versão dos Termos/Privacidade. Subir pede o aceite de novo a todo mundo. */
export const TERMS_VERSION = "2026-12-22";

/** Quem responde pelos dados e pelas vendas (o "controlador" / fornecedor). Aparece nos rodapés e nos textos legais. */
export const OWNER = {
  name: "Drope Studio",
  /** Razão social (como está no cartão do CNPJ). */
  legalName: "65.176.384 PEDRO HENRIQUE PRADO OLIVEIRA",
  cnpj: "65.176.384/0001-43",
  person: "Pedro Henrique Prado Oliveira",
  email: "dropestudio.agencia@gmail.com",
  whatsapp: SUPORTE_TEL,
  whatsappUrl: `https://wa.me/${SUPORTE_NUM}`,
  /** Endereço completo (rua, número, bairro, cidade/UF, CEP). Vazio = mostra só a cidade. */
  address: "Av. Alagoas, 1422, Bateias, Vitória da Conquista/BA, CEP 45052-270",
  city: "Vitória da Conquista/BA",
};
export const ownerAddress = () => OWNER.address || OWNER.city;

/** Preços (iguais aos da compra em supabase/functions/compra e da landing).
 *  monthly = o que a pessoa paga em 1x no cartão: R$ 24,90 + a taxa que a InfinitePay soma. Sempre mostrar com "a partir de". */
export const PRICES = {
  annual: "R$ 179,90", presale: "R$ 119,90", presaleWhen: { pt: "14 a 30 de dezembro de 2026", en: "December 14 to 30, 2026", es: "del 14 al 30 de diciembre de 2026" },
  monthly: "R$ 26,35", usdAnnual: "US$ 150", usdMonthly: "US$ 20", eurAnnual: "€ 150", eurMonthly: "€ 20",
};

export type Section = { h: string; p: (string | string[])[] };
export type LegalLang = "pt" | "en" | "es";
export type LegalPack = {
  updated: string;
  titles: { terms: string; privacy: string; refund: string; updated: string; back: string; company: string; askRefund: string };
  terms: () => Section[];
  privacy: () => Section[];
  refund: () => Section[];
};

/** Linha da empresa para rodapés: "Drope Studio · CNPJ … · endereço · e-mail · WhatsApp". */
export const companyLine = () =>
  `${OWNER.name} (${OWNER.legalName}) · CNPJ ${OWNER.cnpj} · ${ownerAddress()} · ${OWNER.email} · WhatsApp ${OWNER.whatsapp}`;
