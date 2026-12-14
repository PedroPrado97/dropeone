"use client";
import { useRef, useState } from "react";
import type { FinStore } from "@/lib/useFinance";
import { brl, dateLabel, parseMoney } from "@/lib/finance";
import { boxSaved, boxedFromBalance } from "@/lib/plan";
import Icon from "./Icon";
import Dinheiro from "./Dinheiro";
import Duo from "./Duo";

type Say = (m: string) => void;
const EMOJIS = ["🐷", "🛟", "✈️", "🏠", "🚗", "🎁", "🎓", "💍", "🩺", "🎮", "📱", "🐶"];
const IDEIAS: [string, string][] = [["🛟", "Reserva de emergência"], ["✈️", "Viagem"], ["🎁", "Presentes de fim de ano"], ["🚗", "Manutenção do carro"]];

/** Caixinhas: dinheiro separado por objetivo, estilo app do banco. Guardar tira do saldo livre; resgatar devolve. */
export default function Caixinhas({ fin, say }: { fin: FinStore; say: Say }) {
  const { boxes, boxMoves } = fin.data;
  const total = boxes.reduce((s, b) => s + boxSaved(b.id, boxMoves), 0);
  const fromBal = boxedFromBalance(boxMoves);
  const [f, setF] = useState({ emoji: "🐷", name: "", target: "", initial: "" });
  const pick = useRef<HTMLDetailsElement>(null);
  const [act, setAct] = useState<{ id: string; dir: 1 | -1; v: string } | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault(); if (!f.name.trim()) return;
    const b = await fin.create("fin_boxes", { name: f.name.trim(), emoji: f.emoji, target: parseMoney(f.target) || null });
    if (!b) return;
    const ini = parseMoney(f.initial), name = f.name.trim();
    // Money that was already set aside before: it doesn't leave the balance again.
    if (ini) await fin.create("fin_box_moves", { box_id: b.id, amount: ini, from_balance: false });
    setF({ emoji: "🐷", name: "", target: "", initial: "" });
    say(`Caixinha ${name} criada.`);
  }
  async function move(e: React.FormEvent) {
    e.preventDefault(); if (!act) return;
    const box = boxes.find((b) => b.id === act.id); let n = parseMoney(act.v); if (!box || !n) return;
    const saved = boxSaved(box.id, boxMoves);
    if (act.dir < 0) n = Math.min(n, saved);
    if (!n) { setAct(null); return; }
    if (await fin.create("fin_box_moves", { box_id: box.id, amount: act.dir * n, from_balance: true })) {
      say(act.dir > 0 ? `${brl(n)} guardados na caixinha ${box.name}.` : `${brl(n)} resgatados da caixinha ${box.name}. Voltaram pro seu saldo.`);
      setAct(null);
    }
  }

  return (
    <div className="box caix">
      <div className="bh"><h3>Caixinhas</h3>{boxes.length > 0 && <span className="tag ok">{brl(total)} guardados</span>}</div>
      <p>Separe dinheiro por objetivo, como no app do banco. O que você guarda numa caixinha sai do seu saldo livre, e volta quando você resgata.</p>
      {fromBal > 0 && <p className="empty sm">{brl(fromBal)} saíram do seu saldo para as caixinhas. O "Saldo hoje" e o "Livre de verdade" já descontam esse valor.</p>}

      {boxes.length === 0 && (
        <div className="cx-ideias">
          <small>Ideias para começar:</small>
          {IDEIAS.map(([em, n]) => <button key={n} type="button" className="chip" onClick={() => setF({ ...f, emoji: em, name: n })}><Duo e={em} size={16} /> {n}</button>)}
        </div>
      )}

      <div className="cx-grid">
        {boxes.map((b) => {
          const saved = boxSaved(b.id, boxMoves);
          const pct = b.target ? Math.min(1, saved / b.target) : null;
          const hist = boxMoves.filter((m) => m.box_id === b.id);
          return (
            <div key={b.id} className="cx">
              <div className="cx-h"><Duo e={b.emoji ?? "🐷"} box className="cx-e" size={22} /><span className="cx-n">{b.name}</span></div>
              <strong className="cx-v">{brl(saved)}</strong>
              {pct != null && <>
                <div className="bar"><i style={{ width: `${pct * 100}%` }} /></div>
                <small>{pct >= 1 ? <span className="duo-in">meta batida! <Duo e="🎉" size={16} /></span> : `${Math.round(pct * 100)}% de ${brl(b.target!)} · faltam ${brl(b.target! - saved)}`}</small>
              </>}
              {act?.id === b.id ? (
                <form className="add mini-f" onSubmit={move}>
                  <Dinheiro autoFocus value={act.v} onChange={(e) => setAct({ ...act, v: e.target.value })} placeholder={act.dir > 0 ? "Quanto guardar?" : "Quanto resgatar?"} aria-label={act.dir > 0 ? "Valor para guardar" : "Valor para resgatar"} />
                  <button className="btn">{act.dir > 0 ? "Guardar" : "Resgatar"}</button>
                  <button type="button" className="link" onClick={() => setAct(null)}>cancelar</button>
                </form>
              ) : (
                <div className="cx-b">
                  <button className="btn" onClick={() => setAct({ id: b.id, dir: 1, v: "" })}><Icon n="plus" /> Guardar</button>
                  <button className="ghost" disabled={saved <= 0} onClick={() => setAct({ id: b.id, dir: -1, v: saved > 0 ? String(saved).replace(".", ",") : "" })}>Resgatar</button>
                </div>
              )}
              <div className="acts">
                {hist.length > 0 && <button className="link" onClick={() => setOpen(open === b.id ? null : b.id)}>{open === b.id ? "esconder histórico" : "histórico"}</button>}
                <button className="link" onClick={() => { const v = window.prompt(`Meta da caixinha ${b.name} (deixe vazio para tirar)`, b.target ? String(b.target).replace(".", ",") : ""); if (v == null) return; fin.update("fin_boxes", b.id, { target: parseMoney(v) || null }); }}>meta</button>
                <button className="link" onClick={() => { if (window.confirm(saved > 0 ? `Apagar a caixinha ${b.name}? Os ${brl(saved)} voltam pro seu saldo.` : `Apagar a caixinha ${b.name}?`)) fin.remove("fin_boxes", b.id).then(() => fin.reload()); }}>apagar</button>
              </div>
              {open === b.id && (
                <ul className="cx-hist">{hist.slice(0, 12).map((m) => <li key={m.id}><span>{dateLabel(m.date)}{!m.from_balance ? " · já estava guardado" : ""}</span><span className={m.amount >= 0 ? "pos" : "neg"}>{m.amount >= 0 ? "+" : "−"} {brl(Math.abs(m.amount))}</span></li>)}</ul>
              )}
            </div>
          );
        })}
      </div>

      <form className="add mini-f wrap" onSubmit={add}>
        <details className="cx-pick" ref={pick}>
          <summary aria-label="Ícone da caixinha" title="Escolher ícone"><Duo e={f.emoji} size={22} /></summary>
          <div className="cx-pick-g">{EMOJIS.map((x) => <button key={x} type="button" className={x === f.emoji ? "on" : ""} aria-pressed={x === f.emoji} onClick={() => { setF({ ...f, emoji: x }); pick.current?.removeAttribute("open"); }}><Duo e={x} size={22} /></button>)}</div>
        </details>
        <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Nova caixinha (ex.: Viagem)" aria-label="Nome da caixinha" />
        <Dinheiro value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} placeholder="Meta (opcional)" aria-label="Meta da caixinha" />
        <Dinheiro value={f.initial} onChange={(e) => setF({ ...f, initial: e.target.value })} placeholder="Já tem guardado? (opcional)" aria-label="Quanto já tem guardado" title="Dinheiro que você já tinha separado antes. Não sai do saldo de novo." />
        <button className="btn" aria-label="Criar caixinha"><Icon n="plus" /></button>
      </form>
    </div>
  );
}
