/**
 * Termos de Uso, Política de Privacidade e Reembolso do Drope One (LGPD, GDPR, Código de Defesa do Consumidor).
 * Os textos ficam em lib/legaltext/pt.ts, en.ts e es.ts (um arquivo por idioma).
 * Para atualizar: edite os três textos e suba TERMS_VERSION. Quem já aceitou a versão antiga
 * vai ver o pedido de aceite de novo no próximo acesso.
 */
import PT from "./legaltext/pt";
import EN from "./legaltext/en";
import ES from "./legaltext/es";
import { type LegalPack, type LegalLang } from "./owner";
export * from "./owner";

const PACKS: Record<LegalLang, LegalPack> = { pt: PT, en: EN, es: ES };
export const legalLang = (v: unknown): LegalLang => (v === "en" || v === "es" ? v : "pt");
export const legal = (l: unknown) => PACKS[legalLang(l)];
