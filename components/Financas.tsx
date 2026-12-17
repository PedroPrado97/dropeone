"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useBot } from "@/lib/mascote";
import { useFinance, type FinStore } from "@/lib/useFinance";
import {
  ACCOUNT_KIND, accountBalance, avgSurplus, brl, brlShort, budgetStatus, byCategory, catColor, catsFor, categoryIn, dateLabel,
  FIXED_CATS, goalPlan, inMonth, isQuestion, monthStats, norm, parseMoney, parseTx, periodFrom, shiftYm, sum, ymLabel, ymOf, ymdOf,
  type Account, type AccountKind, type Tx, type TxKind,
} from "@/lib/finance";
import { useVoice } from "@/lib/useVoice";
import { CapText } from "./CapText";
import Icon from "./Icon";
import Dropinho, { type Mood } from "./Dropinho";
import Anexos, { Clip } from "./Anexos";
import { useAttachmentCounts } from "@/lib/attachments";
import type { Persona } from "@/lib/types";
import { AReceber, Bolsos, DecimoFerias, DicaEstudante, ImpostoMei, worksForSelf } from "./FinPerfil";
import Caixinhas from "./Caixinhas";
import { boxedFromBalance } from "@/lib/plan";
import { Agenda, AtePagamento, Dividas, Fixos, MetasPlan, Saude, computePlan, planAnswer, type Reply } from "./FinPlan";
import { DateWheel } from "./Roda";
import Dinheiro from "./Dinheiro";

const TABS = [["geral", "Visão geral"], ["plano", "Planejamento"], ["caixinhas", "Caixinhas"], ["receber", "A receber"], ["lanc", "Lançamentos"], ["contas", "Contas"]] as const;
type Tab = (typeof TABS)[number][0];

type Say = (m: string) => void;

export default function Financas({ say, q, name, persona }: { say: Say; q: string; name: string; persona: Persona | null }) {
  const { name: bot, fx } = useBot();
  const self = worksForSelf(persona);
  const fin = useFinance(say);
  const [ym, setYm] = useState(ymOf(new Date()));
  const [editing, setEditing] = useState<Tx | null>(null);
  const [tab, setTab] = useState<Tab>(q ? "lanc" : "geral");
  useEffect(() => { if (q) setTab("lanc"); }, [q]);
  if (fin.loading) return <div className="loading">Abrindo suas finanças…</div>;
  const { accounts, txs } = fin.data;
  const live = accounts.filter((a) => !a.archived);
  // Só conta o que já aconteceu (até hoje). Lançamentos com data futura aparecem como "previsto".
  const today = ymdOf(new Date());
  const done = txs.filter((t) => t.date <= today);
  const st = monthStats(done, ym);
  const stAll = monthStats(txs, ym);
  // Money moved into caixinhas is set aside: it leaves the free balance.
  const boxed = boxedFromBalance(fin.data.boxMoves);
  const total = live.reduce((s, a) => s + accountBalance(a, txs, today), 0) - boxed;
  const totalAll = live.reduce((s, a) => s + accountBalance(a, txs), 0) - boxed;
  const fut = inMonth(txs, ym).filter((t) => t.date > today);
  const futIn = sum(fut, "income"), futOut = sum(fut, "expense");
  const over = fin.data.budgets.some((b) => budgetStatus(b, txs, ym).state === "over");
  const plan = computePlan(fin);
  // Emotions: angry when installments/commitments are bigger than the income, sad when the money is short this month.
  const angry = plan.pic.income > 0 && (plan.pic.debt > plan.pic.income || plan.pic.free < 0);
  const mood: Mood = angry ? "angry" : over || st.result < 0 || plan.pay.available < 0 ? "sad" : st.savingsRate != null && st.savingsRate >= 0.2 ? "happy" : "ok";

  return (
    <section className="fin">
      <div className="top">
        <div><h2>Finanças</h2><p>{fx(`O ${bot} Financeiro`)} te mostra quanto você já tem comprometido antes de receber, monta um plano para quitar dívidas e diz quanto guardar para cada meta.</p></div>
        <div className="month" role="group" aria-label="Mês">
          <button className="ghost ico" onClick={() => setYm(shiftYm(ym, -1))} aria-label="Mês anterior"><Icon n="left" /></button>
          <strong>{ymLabel(ym)}</strong>
          <button className="ghost ico" onClick={() => setYm(shiftYm(ym, 1))} aria-label="Próximo mês"><Icon n="right" /></button>
        </div>
      </div>

      <div className="kpis">
        <Kpi ic="wallet" label="Saldo hoje" value={brl(total)} sub={totalAll !== total ? `previsto com agendados: ${brl(totalAll)}` : boxed > 0 ? `fora ${brl(boxed)} nas caixinhas` : `${live.length} ${live.length === 1 ? "conta" : "contas"}`} dark />
        <Kpi ic="up" label="Receitas do mês" value={brl(st.income)} sub={futIn ? `+ ${brl(futIn)} ainda vai entrar` : `${inMonth(done, ym).filter((t) => t.kind === "income").length} entradas`} tone="pos" />
        <Kpi ic="down" label="Despesas do mês" value={brl(st.expense)}
          sub={futOut ? `+ ${brl(futOut)} ainda vai sair` : st.vsPrev == null ? "sem mês anterior pra comparar" : `${st.vsPrev > 0 ? "+" : ""}${Math.round(st.vsPrev * 100)}% vs ${ymLabel(shiftYm(ym, -1), true).toLowerCase()}`} tone="neg" />
        <Kpi ic="pie" label="Sobra do mês" value={brl(st.result)}
          sub={fut.length ? `previsto no fim do mês: ${brl(stAll.result)}` : st.savingsRate == null ? "lance uma receita pra calcular" : `você guardou ${Math.round(st.savingsRate * 100)}% do que entrou`} tone={st.result >= 0 ? "pos" : "neg"} />
      </div>

      <div className="tabs" role="tablist">
        {TABS.filter(([k]) => k !== "receber" || self).map(([k, n]) => <button key={k} role="tab" aria-selected={tab === k} className={`chip ${tab === k ? "on" : ""}`} onClick={() => setTab(k)}>{n}</button>)}
      </div>

      <div className="fin-cols">
        <div className="fin-main">
          {tab === "geral" && <><AtePagamento fin={fin} go={() => setTab("plano")} />{self && <Bolsos txs={txs} ym={ym} />}<Ranking txs={txs} ym={ym} /><Evolucao txs={txs} ym={ym} /><Plano fin={fin} ym={ym} go={() => setTab("plano")} /></>}
          {tab === "plano" && <><Saude fin={fin} />{persona === "clt" && <DecimoFerias fin={fin} />}{persona === "estudante" && <DicaEstudante />}<Fixos fin={fin} />{persona === "autonomo" && <ImpostoMei fin={fin} say={say} />}<Dividas fin={fin} /><MetasPlan fin={fin} /><Orcamentos fin={fin} ym={ym} /></>}
          {tab === "caixinhas" && <Caixinhas fin={fin} say={say} />}
          {tab === "receber" && self && <AReceber fin={fin} say={say} />}
          {tab === "lanc" && <Lancamentos fin={fin} ym={ym} q={q} onEdit={setEditing} self={self} />}
          {tab === "contas" && <Contas fin={fin} ym={ym} />}
        </div>
        <aside className="fin-side">
          <Assistente fin={fin} say={say} name={name} mood={mood} />
          <Agenda fin={fin} say={say} />
        </aside>
      </div>
      {editing && <TxEditor key={editing.id} tx={editing} fin={fin} say={say} close={() => setEditing(null)} self={self} />}
    </section>
  );
}

function Kpi({ ic, label, value, sub, tone, dark }: { ic: string; label: string; value: string; sub: string; tone?: "pos" | "neg"; dark?: boolean }) {
  return (
    <div className={`kpi ${dark ? "dark" : ""}`}>
      <span className={`ic ${tone ?? ""}`}><Icon n={ic} /></span>
      <div><small>{label}</small><strong className={tone ?? ""}>{value}</strong><em>{sub}</em></div>
    </div>
  );
}

/* ---------------- Assistant (voice + chat) ---------------- */
type Msg = { from: "me" | "bot"; text: string; txId?: string; undone?: boolean; action?: Reply["action"]; acted?: boolean };
function Assistente({ fin, say, name, mood }: { fin: FinStore; say: Say; name: string; mood: Mood }) {
  const { name: bot, fx } = useBot();
  const [msgs, setMsgs] = useState<Msg[]>([{ from: "bot", text: `Oi${name ? `, ${name}` : ""}! ${fx(`Eu sou o ${bot} Financeiro.`)} Me conta um gasto do jeito que você falaria, tipo "gastei hoje 8,97 numa corrida de Uber". Também pergunte "quanto sobra até o salário?", "quanto guardar pra um carro de 60 mil em 2 anos?" ou "quanto falta pra quitar minhas dívidas?"` }]);
  const [v, setV] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const voice = useVoice((text) => send(text), say);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" }); }, [msgs]);

  async function send(raw: string) {
    const text = raw.trim(); if (!text) return;
    setV(""); setMsgs((m) => [...m, { from: "me", text }]);
    const bot = (t: string, txId?: string) => setMsgs((m) => [...m, { from: "bot", text: t, txId }]);
    const planned = planAnswer(text, fin);
    if (planned) { setMsgs((m) => [...m, { from: "bot", text: planned.text, action: planned.action }]); return; }
    if (isQuestion(text)) { bot(answer(text, fin)); return; }
    const p = parseTx(text, fin.data.accounts.filter((a) => !a.archived));
    if (!p) { bot(`Não achei o valor nessa frase. Tenta assim: "gastei 25 no almoço" ou "recebi 1.500 do cliente".`); return; }
    const acc = p.accountId ?? defaultAccount(fin.data.accounts)?.id ?? null;
    const tx = await fin.create("fin_transactions", { kind: p.kind, amount: p.amount, description: p.description, category: p.category, date: p.date, account_id: acc });
    if (!tx) { bot("Não consegui salvar agora. Tenta de novo em instantes?"); return; }
    const accName = fin.data.accounts.find((a) => a.id === acc)?.name;
    let extra = "";
    const b = fin.data.budgets.find((x) => x.category === p.category);
    if (b && p.kind === "expense") {
      const s = budgetStatus(b, [...fin.data.txs, tx as Tx], ymOf(new Date()));
      extra = s.state === "over" ? ` Opa: ${p.category} passou do orçamento em ${brl(-s.left)}.` : s.state === "near" ? ` Atenção: já usou ${Math.round(s.pct * 100)}% do orçamento de ${p.category}.` : ` Ainda cabem ${brl(s.left)} em ${p.category} este mês.`;
    }
    bot(`Anotado! ${p.kind === "income" ? "Receita" : "Despesa"} de ${brl(p.amount)} em ${p.category} (${p.description}), ${dateLabel(p.date).toLowerCase()}${accName ? `, na ${accName}` : ""}.${extra}`, tx.id);
  }
  async function undo(i: number) {
    const m = msgs[i]; if (!m.txId) return;
    await fin.remove("fin_transactions", m.txId);
    setMsgs((all) => all.map((x, k) => (k === i ? { ...x, undone: true } : x)));
    say("Lançamento desfeito");
  }

  return (
    <div className="box asst">
      <div className="asst-h">
        <div className="asst-bot"><Dropinho mood={voice.listening ? "listening" : mood} lookAt={null} /></div>
        <div><h3>{fx(`${bot} Financeiro`)}</h3><p>{voice.listening ? "Ouvindo… pode falar." : "Fale ou escreva um gasto, receita ou pergunta."}</p></div>
      </div>
      <div className="chat" ref={list} aria-live="polite">
        {msgs.map((m, i) => (
          <div key={i} className={`msg ${m.from}`}>
            <span>{m.text}</span>
            {m.action && (m.acted ? <small>Feito.</small> : <button className="link" onClick={async () => { const a = m.action!; setMsgs((all) => all.map((x, k) => (k === i ? { ...x, acted: true } : x))); const r = await a.run(); setMsgs((all) => [...all, { from: "bot", text: r }]); }}>{m.action.label}</button>)}
            {m.txId && (m.undone ? <small>Desfeito.</small> : <button className="link" onClick={() => undo(i)}>Desfazer</button>)}
          </div>
        ))}
      </div>
      <div className="sugs">
        {["quanto sobra até o salário?", "quanto guardar pra um carro de 60 mil em 2 anos?", "quanto falta pra quitar minhas dívidas?", "posso gastar 300?", "gastei 32 no mercado", "quanto gastei este mês?"].map((s) => <button key={s} className="chip" onClick={() => send(s)}>{s}</button>)}
      </div>
      <form className="cap" onSubmit={(e) => { e.preventDefault(); send(v); }}>
        <CapText value={voice.listening ? voice.partial : v} onChange={setV} readOnly={voice.listening} placeholder={voice.listening ? "Ouvindo… pode falar" : "Ex.: gastei 8,97 numa corrida de uber"} aria-label={fx(`Fale com o ${bot}`)} />
        {v.trim() && <button className="mic send" aria-label="Enviar"><Icon n="send" color="#fff" /></button>}
        <button type="button" className={`mic ${voice.listening ? "on" : ""}`} onClick={voice.toggle} aria-label="Falar" aria-pressed={voice.listening}><Icon n="mic" color="#fff" /></button>
      </form>
    </div>
  );
}
const defaultAccount = (a: Account[]) => a.find((x) => !x.archived && x.kind === "corrente") ?? a.find((x) => !x.archived);

/** Answers simple questions with the user's own numbers. */
function answer(text: string, fin: FinStore): string {
  const t = norm(text);
  const { txs, accounts, budgets, goals } = fin.data;
  const ym = ymOf(new Date());
  if (/saldo|quanto (eu )?tenho|dinheiro (eu )?tenho/.test(t)) {
    const live = accounts.filter((a) => !a.archived);
    const td = ymdOf(new Date()); const total = live.reduce((s, a) => s + accountBalance(a, txs, td), 0);
    return `Hoje, somando suas contas, você tem ${brl(total)}. ${live.map((a) => `${a.name}: ${brl(accountBalance(a, txs, td))}`).join(" · ")}.`;
  }
  if (/orcamento|posso gastar|limite/.test(t)) {
    if (!budgets.length) return "Você ainda não tem orçamentos. Crie um na caixa Orçamentos, por exemplo R$ 800 por mês para Alimentação.";
    return budgets.map((b) => { const s = budgetStatus(b, txs, ym); return `${b.category}: usou ${brl(s.spent)} de ${brl(s.limit)}${s.left >= 0 ? `, sobram ${brl(s.left)}${s.perDay ? ` (${brl(s.perDay)}/dia)` : ""}` : `, passou ${brl(-s.left)}`}`; }).join(". ") + ".";
  }
  if (/meta/.test(t)) {
    if (!goals.length) return "Nenhuma meta ainda. Crie uma na caixa Metas, tipo \"Reserva de emergência, R$ 10.000 até dezembro\".";
    const sur = avgSurplus(txs);
    return goals.map((g) => { const p = goalPlan(g, sur); return `${g.name}: ${Math.round(p.pct * 100)}% (faltam ${brl(p.left)}${p.perMonth ? `, guarde ${brl(p.perMonth)}/mês` : ""})`; }).join(". ") + ".";
  }
  const per = periodFrom(t);
  const inP = txs.filter((x) => x.date >= per.from && x.date <= per.to);
  const cat = categoryIn(t.replace(/\b(gastei|gasto|recebi|ganhei)\b/g, ""));
  if (/recebi|ganhei|entrou|receita/.test(t)) {
    const list = inP.filter((x) => x.kind === "income" && (!cat || x.category === cat));
    return `Você recebeu ${brl(list.reduce((s, x) => s + x.amount, 0))} ${per.label}${cat ? ` em ${cat}` : ""}.`;
  }
  if (/gastei|gasto|despesa|gastando/.test(t)) {
    const list = inP.filter((x) => x.kind === "expense" && (!cat || x.category === cat));
    const v = list.reduce((s, x) => s + x.amount, 0);
    if (cat) return `Você gastou ${brl(v)} com ${cat} ${per.label}, em ${list.length} ${list.length === 1 ? "lançamento" : "lançamentos"}.`;
    const top = byCategory(inP)[0];
    return `Você gastou ${brl(v)} ${per.label}.${top ? ` O que mais pesou foi ${top.name} (${brl(top.value)}).` : ""}`;
  }
  const st = monthStats(txs, ym);
  return `Neste mês: entrou ${brl(st.income)}, saiu ${brl(st.expense)}, sobra de ${brl(st.result)}.${st.current && st.enough ? ` No ritmo atual você fecha o mês gastando uns ${brl(st.projected)}.` : ""}`;
}

/* ---------------- Ranking & evolution ---------------- */
function Ranking({ txs, ym }: { txs: Tx[]; ym: string }) {
  const [kind, setKind] = useState<TxKind>("expense");
  const rows = byCategory(inMonth(txs, ym), kind);
  const max = rows[0]?.value ?? 0;
  const total = sum(inMonth(txs, ym), kind);
  return (
    <div className="box">
      <div className="bh"><h3>Ranking de categorias</h3>
        <div className="pal">{(["expense", "income"] as const).map((k) => <button key={k} className={`chip ${kind === k ? "on" : ""}`} onClick={() => setKind(k)}>{k === "expense" ? "Despesas" : "Receitas"}</button>)}</div>
      </div>
      {rows.length === 0 ? <p className="empty">Nada lançado em {ymLabel(ym).toLowerCase()} ainda.</p> : (
        <div className="rank">
          {rows.map((r) => (
            <div key={r.name} className="rk">
              <span className="nm"><i style={{ background: catColor(r.name) }} />{r.name}</span>
              <span className="track"><b style={{ width: `${(r.value / max) * 100}%`, background: catColor(r.name) }} /></span>
              <span className="vl">{brl(r.value)}<small>{Math.round(r.pct * 100)}%</small></span>
            </div>
          ))}
          <p className="foot">Total: <strong>{brl(total)}</strong>{rows[0] && kind === "expense" ? `. ${rows[0].name} é ${Math.round(rows[0].pct * 100)}% dos seus gastos.` : ""}</p>
        </div>
      )}
    </div>
  );
}

function Evolucao({ txs, ym }: { txs: Tx[]; ym: string }) {
  const months = [-5, -4, -3, -2, -1, 0].map((i) => shiftYm(ym, i));
  const rows = months.map((m) => ({ m, inc: sum(inMonth(txs, m), "income"), exp: sum(inMonth(txs, m), "expense") }));
  const max = Math.max(1, ...rows.flatMap((r) => [r.inc, r.exp]));
  return (
    <div className="box">
      <div className="bh"><h3>Últimos 6 meses</h3><div className="legend"><span><i className="inc" />Receitas</span><span><i className="exp" />Despesas</span></div></div>
      <div className="evo">
        {rows.map((r) => (
          <div key={r.m} className={`col ${r.m === ym ? "cur" : ""}`} title={`${ymLabel(r.m)}: receitas ${brl(r.inc)}, despesas ${brl(r.exp)}`}>
            <div className="bars"><b className="inc" style={{ height: `${(r.inc / max) * 100}%` }} /><b className="exp" style={{ height: `${(r.exp / max) * 100}%` }} /></div>
            <small>{ymLabel(r.m, true)}</small>
            <em className={r.inc - r.exp >= 0 ? "pos" : "neg"}>{r.inc || r.exp ? brlShort(r.inc - r.exp) : "–"}</em>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Transactions ---------------- */
function Lancamentos({ fin, ym, q, onEdit, self }: { fin: FinStore; ym: string; q: string; onEdit: (t: Tx) => void; self: boolean }) {
  const [bolso, setBolso] = useState<"" | "pessoal" | "trabalho">("");
  const { accounts, txs } = fin.data;
  const clips = useAttachmentCounts("fin_transactions");
  const [f, setF] = useState<"all" | TxKind>("all");
  const [cat, setCat] = useState("");
  const [form, setForm] = useState({ kind: "expense" as TxKind, amount: "", description: "", category: "Outros", account_id: defaultAccount(accounts)?.id ?? "", date: ymdOf(new Date()), scope: "pessoal" as "pessoal" | "trabalho" });
  const list = inMonth(txs, ym).filter((t) => (f === "all" || t.kind === f) && (!cat || t.category === cat) && (!bolso || (t.scope ?? "pessoal") === bolso) && (!q || norm(t.description + " " + t.category).includes(norm(q))));
  const cats = [...new Set(inMonth(txs, ym).map((t) => t.category))].sort();
  const acc = (id: string | null) => accounts.find((a) => a.id === id)?.name ?? "Sem conta";
  const groups = list.reduce<Record<string, Tx[]>>((g, t) => { (g[t.date] ??= []).push(t); return g; }, {});
  async function add(e: React.FormEvent) {
    e.preventDefault();
    const amount = parseMoney(form.amount); if (!amount) return;
    const ok = await fin.create("fin_transactions", { kind: form.kind, amount, description: form.description.trim() || form.category, category: form.category, account_id: form.account_id || null, date: form.date, ...(self ? { scope: form.scope } : {}) });
    if (ok) setForm({ ...form, amount: "", description: "" });
  }
  return (
    <div className="box">
      <div className="bh"><h3>Lançamentos</h3><span className="tag">{list.length}</span></div>
      <form className="add txf" onSubmit={add}>
        <select value={form.kind} onChange={(e) => { const k = e.target.value as TxKind; setForm({ ...form, kind: k, category: catsFor(k).at(-1)! }); }} aria-label="Tipo">
          <option value="expense">Despesa</option><option value="income">Receita</option>
        </select>
        <Dinheiro value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="Valor (ex.: 8,97)" aria-label="Valor" required />
        <input name="t" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Descrição" aria-label="Descrição" />
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} aria-label="Categoria">{catsFor(form.kind).map((c) => <option key={c}>{c}</option>)}</select>
        <select value={form.account_id} onChange={(e) => setForm({ ...form, account_id: e.target.value })} aria-label="Conta">
          <option value="">Sem conta</option>{accounts.filter((a) => !a.archived).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <DateWheel value={form.date} onChange={(v) => setForm({ ...form, date: v })} label="Data" required />
        {self && <select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value as "pessoal" | "trabalho" })} aria-label="Bolso"><option value="pessoal">Pessoal</option><option value="trabalho">Trabalho</option></select>}
        <button className="btn">Lançar</button>
      </form>
      <div className="pal" style={{ marginBottom: 10 }}>
        {(["all", "expense", "income"] as const).map((k) => <button key={k} className={`chip ${f === k ? "on" : ""}`} onClick={() => setF(k)}>{k === "all" ? "Tudo" : k === "expense" ? "Despesas" : "Receitas"}</button>)}
        {self && (["", "pessoal", "trabalho"] as const).map((k) => <button key={k || "x"} className={`chip ${bolso === k ? "on" : ""}`} onClick={() => setBolso(k)}>{k === "" ? "Os dois bolsos" : k === "pessoal" ? "Pessoal" : "Trabalho"}</button>)}
        {cats.length > 1 && <select className="field" style={{ width: "auto", height: 36 }} value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filtrar categoria"><option value="">Todas as categorias</option>{cats.map((c) => <option key={c}>{c}</option>)}</select>}
      </div>
      {list.length === 0 && <p className="empty">Nenhum lançamento{q ? " com essa busca" : ""} em {ymLabel(ym).toLowerCase()}.</p>}
      {Object.entries(groups).map(([d, items]) => (
        <div key={d} className="txg">
          <div className="txd"><span>{dateLabel(d)}</span><span>{brl(items.reduce((s, t) => s + (t.kind === "income" ? t.amount : -t.amount), 0))}</span></div>
          {items.map((t) => (
            <div key={t.id} className="tx">
              <i style={{ background: catColor(t.category) }} />
              <div className="grow"><span>{t.description}<Clip n={clips[t.id]} /></span><small>{t.date > ymdOf(new Date()) ? "Previsto · " : ""}{t.category} · {acc(t.account_id)}{self && t.scope === "trabalho" ? " · Trabalho" : ""}</small></div>
              <strong className={t.kind === "income" ? "pos" : "neg"}>{t.kind === "income" ? "+" : "−"} {brl(t.amount)}</strong>
              <button className="x" onClick={() => onEdit(t)} aria-label="Anexar comprovante" title="Anexar comprovante"><Icon n="clip" /></button>
              <button className="x" onClick={() => onEdit(t)} aria-label="Editar"><Icon n="edit" /></button>
              <button className="x" onClick={() => fin.remove("fin_transactions", t.id)} aria-label="Apagar"><Icon n="x" /></button>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function TxEditor({ tx, fin, say, close, self }: { tx: Tx; fin: FinStore; say: Say; close: () => void; self: boolean }) {
  const [f, setF] = useState({ ...tx, amount: String(tx.amount).replace(".", ","), account_id: tx.account_id ?? "", scope: tx.scope ?? "pessoal" });
  const cats = catsFor(f.kind).includes(f.category) ? catsFor(f.kind) : [f.category, ...catsFor(f.kind)];
  function save() {
    const amount = parseMoney(f.amount); if (!amount) return;
    fin.update("fin_transactions", tx.id, { kind: f.kind, amount, description: f.description.trim() || f.category, category: f.category, account_id: f.account_id || null, date: f.date, ...(self ? { scope: f.scope } : {}) });
    close();
  }
  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && close()}>
      <div role="dialog" aria-label="Editar lançamento">
        <h3 style={{ margin: 0 }}>Editar lançamento</h3>
        <div className="form2">
          <label>Tipo<select className="field" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as TxKind })}><option value="expense">Despesa</option><option value="income">Receita</option></select></label>
          <label>Valor<Dinheiro className="field" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></label>
          <label>Descrição<input className="field" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
          <label>Categoria<select className="field" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{cats.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Conta<select className="field" value={f.account_id} onChange={(e) => setF({ ...f, account_id: e.target.value })}><option value="">Sem conta</option>{fin.data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
          <label>Data<DateWheel value={f.date} onChange={(v) => setF({ ...f, date: v })} label="Data" /></label>
          {self && <label>Bolso<select className="field" value={f.scope} onChange={(e) => setF({ ...f, scope: e.target.value as "pessoal" | "trabalho" })}><option value="pessoal">Pessoal</option><option value="trabalho">Trabalho</option></select></label>}
        </div>
        <Anexos table="fin_transactions" id={tx.id} say={say} label="Comprovantes" hint="Foto da nota fiscal, recibo ou print do Pix. Arraste aqui, cole com Ctrl+V ou toque em Anexar imagem." />
        <div className="pal" style={{ justifyContent: "space-between" }}>
          <button className="ghost" onClick={() => { fin.remove("fin_transactions", tx.id); close(); }}>Apagar</button>
          <div className="pal"><button className="ghost" onClick={close}>Cancelar</button><button className="btn" onClick={save}>Salvar</button></div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Plan of the month ---------------- */
/**
 * Mês atual: renda (Planejamento > Renda e contas fixas) − contas fixas e parcelas − o que já gastou no dia a dia = quanto ainda sobra.
 * Um gasto avulso não vira previsão: o ritmo diário só entra quando há gastos em pelo menos MIN_DAYS dias diferentes.
 */
function Plano({ fin, ym, go }: { fin: FinStore; ym: string; go: () => void }) {
  const { txs, budgets } = fin.data;
  const st = monthStats(txs, ym);
  const { pic } = computePlan(fin);
  const planned = budgets.reduce((s, b) => s + b.monthly_limit, 0);
  if (!st.current) {
    const forecast = st.income - st.expense;
    return (
      <div className="box plan">
        <h3>Plano do mês</h3>
        <p>{ymLabel(ym)}</p>
        <dl>
          <dt>Entrou</dt><dd>{brl(st.income)}</dd>
          <dt>Saiu</dt><dd>{brl(st.expense)}</dd>
          <dt>Sobra</dt><dd className={forecast >= 0 ? "pos" : "neg"}>{brl(forecast)}</dd>
        </dl>
      </div>
    );
  }
  const list = inMonth(txs, ym);
  // Entradas fora do plano (um freela, um Pix recebido) somam à renda fixa.
  const extraIn = list.filter((t) => t.kind === "income" && !t.source?.startsWith("rec:")).reduce((s, t) => s + t.amount, 0);
  const income = pic.income + extraIn;
  const fixed = pic.committed;
  // Gastos do dia a dia: tudo que saiu e não foi uma conta fixa/parcela do plano.
  const daily = list.filter((t) => t.kind === "expense" && !t.source && !(pic.bills > 0 && FIXED_CATS.includes(t.category))).reduce((s, t) => s + t.amount, 0);
  const left = income - fixed - daily;
  const perDay = st.daysLeft > 0 ? left / (st.daysLeft + 1) : left;
  const today = new Date().getDate();
  const rhythmEnd = st.enough ? income - fixed - (daily / today) * (today + st.daysLeft) : null;
  return (
    <div className="box plan">
      <h3>Plano do mês</h3>
      <p>Faltam {st.daysLeft} {st.daysLeft === 1 ? "dia" : "dias"} para o mês acabar.</p>
      <dl>
        <dt>Renda do mês</dt><dd>{income ? brl(income) : "–"}</dd>
        <dt>Contas fixas e parcelas</dt><dd>{fixed ? `− ${brl(fixed)}` : "–"}</dd>
        <dt>Gastos do dia a dia até agora</dt><dd>{daily ? `− ${brl(daily)}` : "–"}</dd>
        <dt><b>Ainda sobra</b></dt>{income ? <dd className={left >= 0 ? "pos" : "neg"}><b>{brl(left)}</b></dd> : <dd>–</dd>}
        {income > 0 && left > 0 && <><dt>Dá pra gastar por dia</dt><dd>{brl(perDay)}</dd></>}
        {rhythmEnd != null && income > 0 && <><dt title="Contando o seu ritmo de gastos do dia a dia até o fim do mês">No seu ritmo, o mês fecha com</dt><dd className={rhythmEnd >= 0 ? "pos" : "neg"}>{brl(rhythmEnd)}</dd></>}
        {planned > 0 && <><dt>Orçamento planejado</dt><dd>{brl(planned)}</dd></>}
      </dl>
      {!income && <p className="hint">Pra fazer a conta, cadastre sua renda (salário) e suas contas fixas (internet, Netflix, Spotify…) uma vez só. <button className="link" onClick={go}>Abrir Planejamento</button></p>}
      {income > 0 && !fixed && <p className="hint">Tem conta fixa todo mês (internet, streaming, aluguel)? <button className="link" onClick={go}>Cadastre em Planejamento</button> que ela já sai da conta.</p>}
      {income > 0 && left < 0 && <p className="warn">As contas e gastos já passaram da renda do mês em {brl(-left)}.</p>}
    </div>
  );
}

/* ---------------- Budgets ---------------- */
function Orcamentos({ fin, ym }: { fin: FinStore; ym: string }) {
  const { budgets, txs } = fin.data;
  const free = catsFor("expense").filter((c) => !budgets.some((b) => b.category === c));
  const [f, setF] = useState({ category: "", limit: "" });
  async function add(e: React.FormEvent) {
    e.preventDefault(); const lim = parseMoney(f.limit); const category = f.category || free[0];
    if (!lim || !category) return;
    if (await fin.create("fin_budgets", { category, monthly_limit: lim })) setF({ category: "", limit: "" });
  }
  return (
    <div className="box">
      <h3>Orçamento de despesas</h3>
      <p>Quanto você se permite gastar por mês em cada categoria.</p>
      {budgets.map((b) => {
        const s = budgetStatus(b, txs, ym);
        return (
          <div key={b.id} className={`bud ${s.state}`}>
            <div className="bl"><span><i style={{ background: catColor(b.category) }} />{b.category}</span>
              <span>{brl(s.spent)} <small>de</small> <LimitInput value={b.monthly_limit} onSave={(v) => fin.update("fin_budgets", b.id, { monthly_limit: v })} /></span></div>
            <div className="bar"><i style={{ width: `${Math.min(100, s.pct * 100)}%` }} /></div>
            <small>{s.state === "over" ? `Passou ${brl(-s.left)}` : `Sobram ${brl(s.left)}${s.perDay ? ` · ${brl(s.perDay)} por dia` : ""}`}
              <button className="link" onClick={() => fin.remove("fin_budgets", b.id)}>remover</button></small>
          </div>
        );
      })}
      {free.length > 0 && (
        <form className="add mini-f" onSubmit={add}>
          <select value={f.category || free[0]} onChange={(e) => setF({ ...f, category: e.target.value })} aria-label="Categoria">{free.map((c) => <option key={c}>{c}</option>)}</select>
          <Dinheiro value={f.limit} onChange={(e) => setF({ ...f, limit: e.target.value })} placeholder="Limite/mês" aria-label="Limite por mês" />
          <button className="btn" aria-label="Criar orçamento"><Icon n="plus" /></button>
        </form>
      )}
    </div>
  );
}
function LimitInput({ value, onSave, signed }: { value: number; onSave: (v: number) => void; signed?: boolean }) {
  const [v, setV] = useState<string | null>(null);
  if (v === null) return <button className="link strong" onClick={() => setV(String(value).replace(".", ","))} title="Mudar o limite">{brl(value)}</button>;
  return <input className="inl" autoFocus inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} aria-label="Novo valor"
    onBlur={() => {
      const neg = signed && v.trim().startsWith("-"); const raw = signed ? v.replace("-", "") : v;
      const n = signed && /^\s*0([.,]0*)?\s*$/.test(raw) ? 0 : parseMoney(raw);
      if (n != null && (neg ? -n : n) !== value) onSave(neg ? -n : n); setV(null);
    }} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") setV(null); }} />;
}

/* ---------------- Accounts ---------------- */
function Contas({ fin, ym }: { fin: FinStore; ym: string }) {
  const { accounts, txs } = fin.data;
  const live = accounts.filter((a) => !a.archived);
  const [f, setF] = useState({ name: "", kind: "corrente" as AccountKind, balance: "" });
  const month = useMemo(() => inMonth(txs, ym), [txs, ym]);
  async function add(e: React.FormEvent) {
    e.preventDefault(); if (!f.name.trim()) return;
    const neg = f.balance.trim().startsWith("-");
    const b = parseMoney(f.balance.replace("-", "")) ?? 0;
    if (await fin.create("fin_accounts", { name: f.name.trim(), kind: f.kind, initial_balance: neg ? -b : b })) setF({ name: "", kind: "corrente", balance: "" });
  }
  return (
    <div className="box">
      <h3>Contas</h3>
      <p>Saldo de hoje. Toque no saldo inicial para ajustar.</p>
      {live.map((a) => {
        const inc = month.filter((t) => t.account_id === a.id && t.kind === "income").reduce((s, t) => s + t.amount, 0);
        const exp = month.filter((t) => t.account_id === a.id && t.kind === "expense").reduce((s, t) => s + t.amount, 0);
        const bal = accountBalance(a, txs, ymdOf(new Date()));
        return (
          <div key={a.id} className="acc">
            <div className="bl"><span><Icon n="wallet" /> {a.name}</span><strong className={bal < 0 ? "neg" : ""}>{brl(bal)}</strong></div>
            <small>{ACCOUNT_KIND[a.kind]} · no mês <span className="pos">+{brl(inc)}</span> <span className="neg">−{brl(exp)}</span></small>
            <div className="acts"><small>Saldo inicial:</small> <LimitInput signed value={a.initial_balance} onSave={(v) => fin.update("fin_accounts", a.id, { initial_balance: v })} />
              <button className="link" onClick={() => fin.update("fin_accounts", a.id, { archived: true })}>arquivar</button></div>
          </div>
        );
      })}
      <form className="add mini-f wrap" onSubmit={add}>
        <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Nova conta (ex.: Nubank)" aria-label="Nome da conta" />
        <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as AccountKind })} aria-label="Tipo de conta">{Object.entries(ACCOUNT_KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <Dinheiro value={f.balance} onChange={(e) => setF({ ...f, balance: e.target.value })} placeholder="Saldo atual" aria-label="Saldo atual" />
        <button className="btn" aria-label="Criar conta"><Icon n="plus" /></button>
      </form>
    </div>
  );
}
