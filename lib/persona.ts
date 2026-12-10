/** Perfis de pessoa (boas-vindas) e o que cada um ganha pronto. Sem React aqui. */
import type { Persona } from "./types";
import { t } from "./i18n";

export const PERSONAS: { id: Persona; label: string; hint: string; emoji: string }[] = [
  { id: "estudante", label: "Estudante", hint: "escola, faculdade, cursinho, estágio", emoji: "📚" },
  { id: "clt", label: "Trabalho de carteira assinada", hint: "CLT, servidor público, salário fixo", emoji: "💼" },
  { id: "autonomo", label: "Autônomo, freelancer ou MEI", hint: "atende clientes, renda que varia", emoji: "🧰" },
  { id: "empresario", label: "Tenho uma empresa", hint: "sócio, dono, equipe", emoji: "🏢" },
  { id: "outro", label: "Outro / prefiro não dizer", hint: "aposentado, do lar, em transição…", emoji: "✨" },
];

export const personaLabel = (p: Persona | null | undefined) => t(PERSONAS.find((x) => x.id === p)?.label ?? "");

/** Áreas (responsabilidades contínuas) e Recursos (interesses) que cada perfil ganha. */
export const STARTER: Record<Persona, { areas: string[]; resources: string[] }> = {
  estudante: { areas: ["Estudos", "Estágio e carreira", "Saúde", "Finanças", "Família e amigos", "Casa"], resources: ["Resumos e apostilas", "Cursos online", "Livros"] },
  clt: { areas: ["Trabalho", "Carreira", "Saúde", "Finanças", "Família", "Casa"], resources: ["Cursos", "Livros", "Ideias"] },
  autonomo: { areas: ["Clientes", "Meu negócio", "Impostos e MEI", "Saúde", "Finanças pessoais", "Família", "Casa"], resources: ["Referências", "Ferramentas", "Livros"] },
  empresario: { areas: ["Empresa", "Equipe", "Clientes", "Finanças da empresa", "Saúde", "Família"], resources: ["Fornecedores", "Livros", "Ideias"] },
  outro: { areas: ["Saúde", "Finanças", "Família", "Casa", "Trabalho e estudo"], resources: ["Livros", "Ideias"] },
};

/** Uma dica de uso para cada perfil (aparece no tutorial). */
export const TIP: Record<Persona, string> = {
  estudante: "Dica pra estudante: crie um projeto pra cada matéria ou trabalho com prazo (\"TCC\", \"Prova de Cálculo\") e jogue os resumos em Notas.",
  clt: "Dica pra quem é CLT: em Finanças, cadastre seu salário em Planejamento. Eu calculo quanto sobra até o próximo pagamento e te lembro do 13º e das férias.",
  autonomo: "Dica pra autônomo: em Finanças tem \"A receber\", pra anotar quem te deve, e cada gasto pode ser Pessoal ou Trabalho. Assim você não mistura os dois bolsos.",
  empresario: "Dica pra quem tem empresa: use Projetos para cada entrega ou cliente grande e separe os gastos Pessoal e Trabalho em Finanças.",
  outro: "Dica: comece pequeno. Jogue tudo na Caixa de entrada durante a semana e organize na sexta, na revisão.",
};
