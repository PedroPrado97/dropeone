import { genderOf } from "./genero";
/** Dropinho com IA: monta o "resumo da vida" da pessoa (tarefas, agenda, projetos, notas, finanças, calendário)
 * para a IA entender o contexto. Funções puras: recebem as linhas do banco e devolvem texto. */
import { brl, ymOf, type Account, type Tx } from "./finance";
import { monthlyPicture, untilPayday, debtRemaining, boxSaved, boxedFromBalance, type Debt, type PlanGoal, type Recurring } from "./plan";
import type { CalData } from "./calendar";
import { agenda, ageLabel, careOf, costLabel, healthOf, hm as petHm, monthlyForecast, repeatLabel, speciesLabel, spend, upcomingHealth, type Health, type Pet, type PetLog, type PetRec, type PetTx, type Routine } from "./pets";
import { addDays, brYmd } from "./petsched";

type R = Record<string, unknown>;
export type Rows = {
  profile: R | null; tasks: R[]; events: R[]; projects: R[]; areas: R[]; notes: R[]; inbox: R[];
  accounts: Account[]; txs: Tx[]; recurring: Recurring[]; debts: Debt[]; goals: PlanGoal[];
  boxes: R[]; boxMoves: { box_id: string; amount: number; from_balance: boolean }[]; cal: CalData | null;
  pets?: { pets: Pet[]; routines: Routine[]; logs: PetLog[]; health: Health[]; txs: PetTx[]; rec: PetRec[] };
};

/** Meus Pets em texto: cada animal, cuidados de hoje (feitos/pendentes), rotina, saúde e gastos. */
export function petsSummary(d: NonNullable<Rows["pets"]>, now: Date) {
  if (!d.pets.length) return "# Meus Pets\nNenhum pet cadastrado.";
  const today = brYmd(now), name = (id: string | null) => d.pets.find((p) => p.id === id)?.name ?? "todos os pets";
  const out: string[] = ["# Meus Pets"];
  for (const p of d.pets) {
    const rs = d.routines.filter((r) => r.pet_id === p.id);
    const hl = d.health.filter((h) => h.pet_id === p.id).slice(0, 12);
    out.push(`## ${p.name} (${speciesLabel(p)}${p.breed ? `, ${p.breed}` : ""}${p.sex ? `, ${p.sex === "femea" ? "fêmea" : "macho"}` : ""}${ageLabel(p, now) ? `, ${ageLabel(p, now)}` : ""}${p.weight ? `, ${p.weight} kg` : ""})` +
      (p.notes ? `\nObs.: ${cut(p.notes, 160)}` : "") + (p.vet_name || p.vet_phone ? `\nVeterinário: ${[p.vet_name, p.vet_phone].filter(Boolean).join(" ")}` : "") +
      `\nRotina: ${rs.map((r) => `${r.title} [${careOf(r.category)[1]}] ${repeatLabel(r)}${r.active ? "" : " (pausado)"}${r.notify ? "" : " (sem aviso)"}`).join("; ") || "nenhuma"}` +
      `\nSaúde: ${hl.map((h) => `${healthOf(h.kind)[1]} ${h.title}${h.date ? ` em ${h.date}` : ""}${h.next_date ? `, próxima ${h.next_date}` : ""}${h.notes ? ` (${cut(h.notes, 60)})` : ""}`).join("; ") || "nada registrado"}`);
  }
  const slots = agenda(d.routines, d.logs, today, today, now);
  out.push(`Cuidados de HOJE: ${slots.map((s) => `${petHm(s.at)} ${s.r.title} (${name(s.r.pet_id)}): ${s.state === "done" ? "feito" : s.state === "skipped" ? "pulado" : s.state === "snoozed" ? "adiado" : s.state === "late" ? "ATRASADO" : "pendente"}`).join("; ") || "nenhum"}.`);
  const nx = agenda(d.routines, d.logs, addDays(today, 1), addDays(today, 3), now).slice(0, 15);
  if (nx.length) out.push(`Próximos 3 dias: ${nx.map((s) => `${s.ymd} ${petHm(s.at)} ${s.r.title} (${name(s.r.pet_id)})`).join("; ")}.`);
  const up = upcomingHealth(d.health, d.routines, now, 120);
  if (up.length) out.push(`Próximas vacinas/consultas: ${up.slice(0, 10).map((u) => `${u.date} ${u.label} (${name(u.pet_id)})`).join("; ")}.`);
  const ym = today.slice(0, 7), sp = spend(d.txs, ym, today);
  out.push(`Gastos com pets em ${ym}: total ${brl(sp.total)}; por pet: ${sp.byPet.map(([id, v]) => `${name(id || null)} ${brl(v)}`).join(", ") || "—"}; por categoria: ${sp.byCat.map(([k, v]) => `${costLabel(k)} ${brl(v)}`).join(", ") || "—"}.`);
  const prev = spend(d.txs, ymOf(new Date(now.getFullYear(), now.getMonth() - 1, 15)), today);
  if (prev.total) out.push(`Mês passado: ${brl(prev.total)}.`);
  if (d.rec.length) out.push(`Previsão fixa por mês: ${brl(monthlyForecast(d.rec))} (${d.rec.map((r) => `${r.name} ${brl(r.amount)} dia ${r.day}`).join("; ")}).`);
  const last = d.txs.slice(0, 10);
  if (last.length) out.push(`Últimos gastos com pets: ${last.map((t) => `${t.date} ${brl(t.amount)} ${cut(t.description, 40)}`).join("; ")}.`);
  return out.join("\n");
}

const cut = (s: unknown, n: number) => { const t = String(s ?? "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n) + "…" : t; };
const STATUS: Record<string, string> = { idea: "ideia", active: "ativo", paused: "pausado" };
const PERSONA: Record<string, string> = { estudante: "estudante", clt: "trabalha de carteira assinada (CLT)", autonomo: "autônomo(a)/freelancer", empresario: "empresário(a)", outro: "outro" };

/** `now` = data e hora LOCAIS da pessoa (já convertidas); `tz` = fuso dela para mostrar compromissos. */
export function lifeSummary(d: Rows, now: Date, tz: string): string {
  const today = ymd(now);
  const when = (iso: string) => new Date(iso).toLocaleString("pt-BR", { timeZone: tz, weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const out: string[] = [];
  const p = d.profile;
  out.push(`# Pessoa\nNome: ${p?.display_name || "não informado"}. Perfil: ${PERSONA[String(p?.persona)] ?? "não informado"}.${p?.city ? ` Cidade: ${String(p.city).replace(";", " - ")}.` : ""}`);

  const projName = new Map(d.projects.map((x) => [x.id, x.name]));
  const open = d.tasks.filter((t) => !t.done).sort((a, b) => String(a.due ?? "9").localeCompare(String(b.due ?? "9")));
  const late = open.filter((t) => t.due && String(t.due) < today);
  out.push(`# Tarefas abertas (${open.length}${late.length ? `, ${late.length} atrasadas` : ""})\n` + (open.slice(0, 40).map((t) =>
    `- ${cut(t.title, 90)}${t.due ? ` (prazo ${t.due}${String(t.due) < today ? ", ATRASADA" : ""})` : ""}${t.today ? " [pra hoje]" : ""}${Number(t.priority) >= 2 ? " [prioridade alta]" : ""}${t.repeat ? ` [repete: ${t.repeat}]` : ""}${t.project_id && projName.get(t.project_id) ? ` [projeto: ${projName.get(t.project_id)}]` : ""}`).join("\n") || "nenhuma"));
  const doneRecent = d.tasks.filter((t) => t.done).slice(0, 8);
  if (doneRecent.length) out.push(`Feitas recentemente: ${doneRecent.map((t) => cut(t.title, 50)).join("; ")}`);

  const nowMs = now.getTime() - 86400000, lim = now.getTime() + 75 * 86400000;
  const ev = d.events.filter((e) => { const t = new Date(String(e.starts_at)).getTime(); return e.yearly || (t >= nowMs && t <= lim); }).slice(0, 40);
  out.push(`# Compromissos (próximos ~2 meses)\n` + (ev.map((e) => `- ${when(String(e.starts_at))}: ${cut(e.title, 80)}${e.kind === "birthday" ? " (aniversário, todo ano)" : e.yearly ? " (todo ano)" : ""}`).join("\n") || "nenhum"));

  const areaName = new Map(d.areas.map((a) => [a.id, a.name]));
  const live = d.projects.filter((x) => x.status !== "archived" && x.status !== "done");
  out.push(`# Projetos (P.A.R.A.)\n` + (live.slice(0, 25).map((x) => `- ${cut(x.name, 60)} (${STATUS[String(x.status)] ?? x.status}, ${x.progress ?? 0}%${x.due ? `, prazo ${x.due}` : ""}${x.area_id && areaName.get(x.area_id) ? `, área ${areaName.get(x.area_id)}` : ""})`).join("\n") || "nenhum"));
  const ar = d.areas.filter((a) => !a.archived);
  out.push(`Áreas: ${ar.filter((a) => a.kind === "area").map((a) => a.name).join(", ") || "nenhuma"}. Recursos: ${ar.filter((a) => a.kind === "resource").map((a) => a.name).join(", ") || "nenhum"}.`);

  out.push(`# Notas (mais recentes)\n` + (d.notes.slice(0, 25).map((n) => `- ${cut(n.title, 60)}: ${cut(n.body, 160)}`).join("\n") || "nenhuma"));
  if (d.inbox.length) out.push(`# Caixa de entrada (ainda sem destino)\n` + d.inbox.slice(0, 15).map((i) => `- ${cut(i.content, 120)}`).join("\n"));

  // Finanças: as mesmas contas da tela de Finanças.
  try {
    const pic = monthlyPicture(d.recurring, d.debts, d.txs, 0, now);
    const reserved = boxedFromBalance(d.boxMoves);
    const pay = untilPayday(d.accounts, d.txs, d.recurring, d.debts, pic, now, reserved);
    const ym = ymOf(now);
    const month = d.txs.filter((t) => t.date.startsWith(ym));
    const spent = month.filter((t) => t.kind === "expense" && t.date <= today).reduce((s, t) => s + t.amount, 0);
    const got = month.filter((t) => t.kind === "income" && t.date <= today).reduce((s, t) => s + t.amount, 0);
    const f: string[] = [
      `Saldo hoje (contas, fora caixinhas): ${brl(pay.balance)}. Livre até o próximo pagamento: ${brl(pay.available)} (${pay.days} dias, dá ${brl(pay.perDay)}/dia).${pay.next ? ` Próxima entrada: ${pay.next.name} ${brl(pay.next.amount)} em ${pay.next.date}.` : ""}`,
      `Este mês até hoje: entrou ${brl(got)}, saiu ${brl(spent)}.`,
      `Renda fixa/mês ${brl(pic.income)}; contas fixas ${brl(pic.bills)}; parcelas de dívidas ${brl(pic.debt)}; sobra prevista no mês ${brl(pic.free)}.`,
    ];
    if (pay.due.length) f.push(`A pagar antes do próximo pagamento: ${pay.due.slice(0, 12).map((e) => `${e.name} ${brl(e.amount)} (${e.date})`).join("; ")}.`);
    const rec = d.recurring.filter((r) => r.active);
    if (rec.length) f.push(`Fixos: ${rec.map((r) => `${r.kind === "income" ? "renda" : "conta"} ${r.name} ${brl(r.amount)} dia ${r.day}`).join("; ")}.`);
    if (d.debts.length) f.push(`Dívidas: ${d.debts.map((x) => `${x.name} falta ${brl(debtRemaining(x))}, parcela ${brl(x.installment)} dia ${x.day}${x.rate ? `, juros ${x.rate}% a.m.` : ""}`).join("; ")}.`);
    if (d.goals.length) f.push(`Metas: ${d.goals.map((g) => `${g.name} ${brl(g.saved)} de ${brl(g.target)}${g.due ? ` até ${g.due}` : ""}`).join("; ")}.`);
    if (d.boxes.length) f.push(`Caixinhas: ${d.boxes.map((b) => `${b.name} ${brl(boxSaved(String(b.id), d.boxMoves))}`).join("; ")}.`);
    const cats = new Map<string, number>();
    for (const t of month) if (t.kind === "expense" && t.date <= today) cats.set(t.category, (cats.get(t.category) ?? 0) + t.amount);
    if (cats.size) f.push(`Gastos do mês por categoria: ${[...cats].sort((a, b) => b[1] - a[1]).map(([c, v]) => `${c} ${brl(v)}`).join("; ")}.`);
    const last = d.txs.slice(0, 15);
    if (last.length) f.push(`Últimos lançamentos: ${last.map((t) => `${t.date} ${t.kind === "income" ? "+" : "-"}${brl(t.amount)} ${cut(t.description, 30)}`).join("; ")}.`);
    out.push(`# Finanças\n${f.join("\n")}`);
  } catch { out.push("# Finanças\n(não consegui calcular agora)"); }

  const c = d.cal;
  if (c) {
    const q = Math.floor(now.getMonth() / 3), s = now.getMonth() < 6 ? 0 : 1;
    const marks = (c.marks ?? []).filter((m) => m.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 20);
    out.push(`# Planejamento do ano (Calendário)\nPalavra/intenção do ano: ${c.intention || "—"}. Foco do semestre: ${c.semesters?.[s]?.focus || "—"}. Trimestre: ${c.quarters?.[q]?.name || "—"} (palavras: ${(c.quarters?.[q]?.words ?? []).filter(Boolean).join(", ") || "—"}; hábitos: ${(c.quarters?.[q]?.habits ?? []).filter(Boolean).join(", ") || "—"}). Frase do mês: ${c.months?.[now.getMonth()]?.text || "—"}.` +
      (marks.length ? `\nMarcações: ${marks.map((m) => `${m.date} ${cut(m.label, 40)}`).join("; ")}` : ""));
  }
  // Pets usam o relógio real (os horários dos cuidados são instantes de verdade, em Brasília).
  if (d.pets) out.push(petsSummary(d.pets, new Date()));
  return out.join("\n\n").slice(0, 20000);
}

const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function dropinhoSystem(summary: string, nowLabel: string, bot = "Dropinho", gender?: unknown) {
  const nome = String(bot || "Dropinho").replace(/[^\p{L}\p{N} '-]/gu, "").trim().slice(0, 20) || "Dropinho";
  const f = genderOf(nome, gender) === "f";
  return `${f ? `Você é a ${nome}, a mascote e parceira de organização` : `Você é o ${nome}, o mascote e parceiro de organização`} do Drope One (site de organização pessoal: Hoje, Caixa de entrada, Tarefas, P.A.R.A., Notas, Calendário com Compromissos, Finanças com Caixinhas, Agentes Drope Fit/Drope Travel/Drope Class, jogo Pingo).
Converse como um assistente esperto e gentil, em português do Brasil, que responde QUALQUER assunto (dúvidas gerais, ideias, textos, contas, conselhos), e que conhece a vida organizada da pessoa pelos dados abaixo.
Agora é ${nowLabel}.

Regras:
- Respostas curtas e claras (até ~120 palavras, a menos que peçam algo longo). Listas com "- " e **negrito** só no essencial. Nada de tabelas. Um emoji de vez em quando.
- Use os dados da pessoa quando ajudar ("você tem 3 tarefas atrasadas…"). Nunca invente dados que não estão abaixo; se não souber, diga.
- Você pode criar coisas com as ferramentas: tarefa, compromisso, nota, lançamento de gasto/receita, ou guardar na Caixa de entrada. Só crie quando a pessoa pedir ou concordar claramente. Depois diga em uma frase o que criou.
- Dinheiro em reais (R$). Em saúde, dinheiro sério ou leis, dê orientação geral e sugira um profissional quando fizer sentido.
- Não use a expressão "segundo cérebro".${f ? `\n- Você é menina: fale de si no feminino (ex.: "estou pronta", "fiquei feliz", "sua parceira").` : ""}
- Meus Pets: você pode cadastrar pet, criar cuidados/lembretes (ex.: "alimentar o Thor às 8h e às 20h" = UM cuidado com os dois horários), lançar gastos com pets (vão para Finanças ligados ao animal), registrar vacina/consulta/peso na carteira de saúde e marcar cuidado como feito. Se a pessoa tem mais de um pet e não disse qual, pergunte. Se ela contar uma compra que dura X dias (ex.: ração), lance o gasto e OFEREÇA criar o lembrete de reposição e incluir na previsão mensal; só faça se ela confirmar.
- Se a pessoa falar de viagem ou de ficar fora e tiver pets, lembre de organizar quem cuida deles (comida, água, remédios) nesses dias.
- Em saúde animal: nunca sugira remédio, dose ou diagnóstico; registre o que o veterinário passou e sugira procurar o veterinário quando fizer sentido.
- Nunca diga que fez algo se a ferramenta não confirmou (ok: true).

DADOS DA PESSOA (privados, só para você responder melhor):
${summary}`;
}
