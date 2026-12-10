"use client";
import { useState } from "react";
import type { FinStore } from "@/lib/useFinance";
import type { Persona } from "@/lib/types";
import { brl, dateLabel, inMonth, parseMoney, ymOf, ymdOf, type Tx } from "@/lib/finance";
import { defaultStartYm } from "@/lib/plan";
import Icon from "./Icon";
import { DateWheel } from "./Roda";

/** Partes de Finanças que mudam conforme o perfil da pessoa (Ajustes > Seu perfil). */
export const worksForSelf = (p: Persona | null | undefined) => p === "autonomo" || p === "empresario";

/* ---------------- A receber (autônomo / empresa) ---------------- */
export function AReceber({ fin, say }: { fin: FinStore; say: (m: string) => void }) {
  const today = ymdOf(new Date());
  const [f, setF] = useState({ client: "", description: "", amount: "", due: "" });
  const [show, setShow] = useState(false);
  const open = fin.data.receivables.filter((r) => !r.received_at);
  const done = fin.data.receivables.filter((r) => r.received_at).sort((a, b) => (b.received_at ?? "").localeCompare(a.received_at ?? "")).slice(0, 8);
  const total = open.reduce((s, r) => s + r.amount, 0);
  const late = open.filter((r) => r.due && r.due < today);
  async function add(e: React.FormEvent) {
    e.preventDefault(); const amount = parseMoney(f.amount); if (!f.client.trim() || !amount) return;
    if (await fin.create("fin_receivables", { client: f.client.trim(), description: f.description.trim() || null, amount, due: f.due || null })) setF({ client: "", description: "", amount: "", due: "" });
  }
  async function got(id: string) {
    const r = fin.data.receivables.find((x) => x.id === id); if (!r) return;
    const acc = fin.data.accounts.find((a) => !a.archived && a.kind === "corrente") ?? fin.data.accounts.find((a) => !a.archived);
    const tx = await fin.create("fin_transactions", { kind: "income", amount: r.amount, description: `${r.client}${r.description ? ` · ${r.description}` : ""}`, category: "Projetos e clientes", account_id: acc?.id ?? null, date: today, scope: "trabalho" } as Partial<Tx>);
    if (!tx) return;
    await fin.update("fin_receivables", id, { received_at: today });
    say(`Entrada de ${brl(r.amount)} lançada como Trabalho.`);
  }
  return (
    <div className="box">
      <div className="bh"><h3>A receber de clientes</h3><span className="tag">{brl(total)}</span></div>
      <p>Quem te deve e quando. Ao tocar em <b>Recebi</b>, eu lanço a entrada em Finanças como Trabalho.</p>
      {late.length > 0 && <p className="pd-tip" style={{ color: "#e5484d" }}>{late.length === 1 ? "1 pagamento atrasado" : `${late.length} pagamentos atrasados`}: {brl(late.reduce((s, r) => s + r.amount, 0))}. Vale mandar uma mensagem cobrando.</p>}
      {open.length === 0 && <p className="empty sm">Nada a receber agora. Fechou um trabalho? Anote aqui embaixo.</p>}
      {open.map((r) => (
        <div key={r.id} className="fx">
          <span className="n">{r.client}<small>{r.description ? `${r.description} · ` : ""}{r.due ? (r.due < today ? `venceu ${dateLabel(r.due).toLowerCase()}` : `vence ${dateLabel(r.due).toLowerCase()}`) : "sem data"}</small></span>
          <strong className={r.due && r.due < today ? "neg" : "pos"}>{brl(r.amount)}</strong>
          <div className="acts">
            <button className="link" onClick={() => got(r.id)}>Recebi</button>
            <button className="link" onClick={() => fin.remove("fin_receivables", r.id)}>remover</button>
          </div>
        </div>
      ))}
      <form className="add mini-f wrap" onSubmit={add}>
        <input value={f.client} onChange={(e) => setF({ ...f, client: e.target.value })} placeholder="Cliente" aria-label="Cliente" />
        <input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="O quê (ex.: logo)" aria-label="Descrição" />
        <input inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} placeholder="Valor" aria-label="Valor" />
        <DateWheel value={f.due} onChange={(v) => setF({ ...f, due: v })} label="Vence em" placeholder="Vence em" optional />
        <button className="btn" aria-label="Adicionar"><Icon n="plus" /></button>
      </form>
      {done.length > 0 && (
        <>
          <button className="link" style={{ marginTop: 10 }} onClick={() => setShow(!show)}>{show ? "Esconder recebidos" : `Ver recebidos (${done.length})`}</button>
          {show && done.map((r) => (
            <div key={r.id} className="fx off">
              <span className="n">{r.client}<small>recebido {dateLabel(r.received_at!).toLowerCase()}</small></span>
              <strong>{brl(r.amount)}</strong>
              <div className="acts"><button className="link" onClick={() => fin.update("fin_receivables", r.id, { received_at: null })}>desfazer</button></div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

/* ---------------- Pessoal x Trabalho ---------------- */
export function Bolsos({ txs, ym }: { txs: Tx[]; ym: string }) {
  const list = inMonth(txs, ym);
  const part = (s: "pessoal" | "trabalho") => {
    const l = list.filter((t) => (t.scope ?? "pessoal") === s);
    const inc = l.filter((t) => t.kind === "income").reduce((a, t) => a + t.amount, 0);
    const exp = l.filter((t) => t.kind === "expense").reduce((a, t) => a + t.amount, 0);
    return { inc, exp, res: inc - exp };
  };
  const w = part("trabalho"), p = part("pessoal");
  return (
    <div className="box">
      <h3>Dois bolsos: trabalho e pessoal</h3>
      <p>Pra não misturar o dinheiro do negócio com o da casa. Marque cada lançamento como Pessoal ou Trabalho.</p>
      <div className="fx-sum">
        <div><small>Trabalho: entrou {brl(w.inc)}, saiu {brl(w.exp)}</small><strong className={w.res >= 0 ? "pos" : "neg"}>{brl(w.res)}</strong></div>
        <div><small>Pessoal: entrou {brl(p.inc)}, saiu {brl(p.exp)}</small><strong className={p.res >= 0 ? "pos" : "neg"}>{brl(p.res)}</strong></div>
      </div>
      {w.res > 0 && <p className="pd-tip">Dica: transfira um valor fixo do trabalho pro pessoal (um &quot;salário&quot; seu) e deixe o resto no negócio pra impostos e meses fracos.</p>}
    </div>
  );
}

/* ---------------- Imposto do MEI ---------------- */
export function ImpostoMei({ fin, say }: { fin: FinStore; say: (m: string) => void }) {
  const has = fin.data.recurring.some((r) => /\bdas\b|mei|imposto/i.test(r.name));
  const [v, setV] = useState("");
  if (has) return null;
  async function add(e: React.FormEvent) {
    e.preventDefault(); const amount = parseMoney(v); if (!amount) return;
    if (await fin.create("fin_recurring", { kind: "bill", name: "DAS do MEI", amount, day: 20, category: "Impostos", start_ym: defaultStartYm(20) > ymOf(new Date()) ? defaultStartYm(20) : null })) say("Pronto: DAS do MEI cadastrado todo dia 20.");
  }
  return (
    <div className="box">
      <h3>Imposto do mês (DAS do MEI)</h3>
      <p>Se você é MEI, o DAS vence todo dia 20. Coloque o valor da sua guia e eu já desconto do que sobra no mês. Não é MEI? Cadastre o seu imposto em Renda e contas fixas.</p>
      <form className="add mini-f" onSubmit={add}>
        <input inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} placeholder="Valor da guia (ex.: 81,05)" aria-label="Valor do DAS" />
        <button className="btn">Cadastrar dia 20</button>
      </form>
    </div>
  );
}

/* ---------------- 13º e férias (CLT) ---------------- */
export function DecimoFerias({ fin }: { fin: FinStore }) {
  const sal = fin.data.recurring.filter((r) => r.active && r.kind === "income" && r.category === "Salário").reduce((s, r) => s + r.amount, 0);
  const [v, setV] = useState("");
  const base = parseMoney(v) || sal;
  const now = new Date(); const y = now.getFullYear();
  const meses = now.getMonth() + 1; // meses trabalhados no ano (aprox., ano todo na empresa)
  return (
    <div className="box">
      <h3>13º salário e férias</h3>
      <p>Valores aproximados, antes dos descontos de INSS e IR. Use pra planejar, não como holerite.</p>
      {!sal && (
        <form className="add mini-f" onSubmit={(e) => e.preventDefault()}>
          <input inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} placeholder="Seu salário bruto" aria-label="Salário bruto" />
        </form>
      )}
      {base > 0 ? (
        <ul className="pd-due">
          <li><span>13º: 1ª parcela (até 30/11/{y})</span><span>{brl(base / 2)}</span></li>
          <li><span>13º: 2ª parcela (até 20/12/{y}, com descontos)</span><span>≈ {brl(base / 2)}</span></li>
          <li><span>13º proporcional até agora ({meses}/12)</span><span>{brl((base * meses) / 12)}</span></li>
          <li><span>Férias de 30 dias (salário + 1/3)</span><span>{brl(base * (4 / 3))}</span></li>
        </ul>
      ) : <p className="empty sm">Cadastre seu salário em Renda e contas fixas, ou digite acima.</p>}
      <p className="pd-tip">Dica: o 13º é ótimo pra quitar uma dívida cara ou começar a reserva de emergência.</p>
    </div>
  );
}

/* ---------------- Estudante ---------------- */
export function DicaEstudante() {
  return (
    <div className="box">
      <h3>Dinheiro de estudante</h3>
      <p>Cadastre a mesada, a bolsa ou o estágio em <b>Renda e contas fixas</b> (categoria &quot;Bolsa e mesada&quot;). Aí eu mostro quanto dá pra gastar por dia até o próximo dinheiro cair.</p>
      <p className="pd-tip">Dica: separe primeiro o que é fixo (transporte, xerox, lanche) e só depois o lazer.</p>
    </div>
  );
}
