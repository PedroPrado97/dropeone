import { lang } from "./i18n";

/** Página de vendas do Drope One (landing). */
export const LANDING_URL = "https://dropeone.dropestudio.com.br";

/** Link da landing no idioma escolhido na tela (português não leva nada; inglês/espanhol levam ?lang=en / ?lang=es). */
export function landingUrl() {
  const l = lang();
  return l === "pt" ? LANDING_URL : `${LANDING_URL}/?lang=${l}`;
}
