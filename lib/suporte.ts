/**
 * Suporte pelo WhatsApp do Drope One.
 * Para trocar o número, mude só SUPORTE_NUM (55 + DDD + número, sem espaços).
 */
export const SUPORTE_NUM = "5577992123818";
export const SUPORTE_TEL = "(77) 99212-3818";
export const SUPORTE_MSG = "Olá! Preciso de ajuda com o Drope One.";
export const SUPORTE_URL = `https://wa.me/${SUPORTE_NUM}?text=${encodeURIComponent(SUPORTE_MSG)}`;
