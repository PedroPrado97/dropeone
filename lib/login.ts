// Login por nome de usuário: quem não tem e-mail ganha um "e-mail interno" que nunca recebe mensagens.
// Ex.: usuário "carla" vira carla@usuarios.droppex.app por baixo dos panos.
export const USER_DOMAIN = "usuarios.droppex.app";

/** Usuário válido: 3 a 30 letras sem acento, números, ponto, traço ou sublinhado. */
export const isUsername = (s: string) => /^[a-z0-9._-]{3,30}$/.test(s);

/** Transforma o que a pessoa digitou (e-mail ou usuário) no e-mail que o login usa. */
export function toLoginEmail(input: string) {
  const s = input.trim().toLowerCase();
  if (s.includes("@")) return s;
  const user = s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, ".");
  return `${user}@${USER_DOMAIN}`;
}

/** Mostra "carla" para e-mail interno e o e-mail de verdade nos outros casos. */
export const loginLabel = (email: string) =>
  email.endsWith("@" + USER_DOMAIN) ? email.slice(0, -USER_DOMAIN.length - 1) : email;
export const isUserLogin = (email: string) => email.endsWith("@" + USER_DOMAIN);
