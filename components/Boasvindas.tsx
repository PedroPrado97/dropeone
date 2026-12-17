"use client";
import { CapText } from "./CapText";
import { useEffect, useRef, useState } from "react";
import type { Store } from "@/lib/useData";
import type { Persona } from "@/lib/types";
import { PERSONAS, STARTER, TIP } from "@/lib/persona";
import { answer } from "@/lib/ajuda";
import { isRich } from "@/lib/plano";
import { supabase } from "@/lib/supabase";
import Dropinho from "./Dropinho";
import { useBot, withBot } from "@/lib/mascote";
import Icon from "./Icon";
import { lang, t, tn } from "@/lib/i18n";
import Duo, { leadingDuo } from "./Duo";

type Msg = { from: "bot" | "me"; text: string };
type Step = "espera" | "nome" | "perfil" | "areas" | "tour" | "duvidas";

/** Conversa com o Dropinho: boas-vindas (nome e perfil), áreas prontas e o tutorial. Pode pular a qualquer hora. */
export default function Boasvindas({ store, onlyTour, chat, close }: { store: Store; onlyTour?: boolean; chat?: boolean; close: () => void }) {
  const p = store.data.profile;
  const { name: botName, fx } = useBot();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [step, setStep] = useState<Step>(chat ? "duvidas" : onlyTour ? "tour" : "espera");
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const [persona, setPersona] = useState<Persona | null>(p?.persona ?? null);
  const [pick, setPick] = useState<string[]>([]);
  const end = useRef<HTMLDivElement>(null);
  const first = (store.data.profile?.display_name || "").split(" ")[0];

  // Falas em fila: a primeira aparece sozinha, as outras quando a pessoa toca no Dropinho (ou em Próximo).
  const pending = useRef<string[]>([]);
  const after = useRef<(() => void) | null>(null);
  const [waiting, setWaiting] = useState(false);
  async function show(l: string) {
    setTyping(true);
    await new Promise((r) => setTimeout(r, Math.min(1100, 300 + l.length * 8)));
    setTyping(false);
    setMsgs((m) => [...m, { from: "bot", text: l }]);
  }
  async function bot(lines: string[], then?: () => void) {
    pending.current = lines.slice(1); after.current = then ?? null;
    await show(lines[0]);
    settle();
  }
  function settle() {
    if (pending.current.length) { setWaiting(true); return; }
    setWaiting(false);
    const f = after.current; after.current = null; f?.();
  }
  async function poke() {
    if (typing || !pending.current.length) return;
    const l = pending.current.shift()!; setWaiting(false);
    await show(l);
    settle();
  }
  const me = (txt: string) => setMsgs((m) => [...m, { from: "me", text: txt }]);

  useEffect(() => {
    if (chat) { bot([t("Oi") + (first ? `, ${first}` : "") + t("! 👋 Agora eu tô mais esperto! 🧠 Pode me perguntar qualquer coisa: sobre suas tarefas, agenda e dinheiro (eu enxergo tudo que você guardou aqui), ou qualquer outro assunto. Também crio tarefas, compromissos e notas se você pedir.")]); return; }
    if (onlyTour) { bot([t("Oi") + (first ? `, ${first}` : "") + t("! Bora relembrar como tudo funciona? Toque em mim ou em Próximo pra ver cada parte.")], startTour); return; }
    const known = p?.display_name?.split(" ")[0];
    bot([
      t("Oi") + (known ? `, ${known}` : "") + fx(t("! Que bom ter você aqui no Drope One! 🎉 Eu sou o {b}, seu parceiro de organização.", { b: botName })),
      t("Preparei um tutorial rapidinho pra você começar. É só tocar em mim (ou no botão Próximo) que eu vou mandando as mensagens. Se preferir, dá pra pular a qualquer hora lá em cima."),
      t("A ideia é simples: você me conta o que passa pela cabeça e eu ajudo a guardar cada coisa no lugar certo. Sua cabeça fica leve. 😌"),
      known ? t("Primeiro, me conta: o que melhor descreve você hoje?") : t("Primeiro: como posso te chamar?"),
    ], () => setStep(known ? "perfil" : "nome"));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, typing, step]);

  async function sendName(e: React.FormEvent) {
    e.preventDefault(); const n = text.trim(); if (!n) return;
    setText(""); me(n); await store.saveProfile({ display_name: n });
    setStep("espera");
    bot([t("Prazer, {n}! 😄", { n: n.split(" ")[0] }), t("O que melhor descreve você hoje?")], () => setStep("perfil"));
  }
  async function choosePersona(id: Persona) {
    const pz = PERSONAS.find((x) => x.id === id)!;
    setPersona(id); setStep("espera"); me(t(pz.label)); store.saveProfile({ persona: id });
    const have = new Set(store.data.areas.map((a) => a.name.toLowerCase()));
    const s = STARTER[id];
    const fresh = [...s.areas, ...s.resources].filter((x) => !have.has(t(x).toLowerCase()));
    setPick(fresh);
    if (!fresh.length) return bot([t("Show! Você já tem as áreas que eu ia sugerir. 👌")], () => startTour(id));
    bot([t("Show! Separei umas Áreas (coisas que você cuida sempre) e Recursos (assuntos que te interessam) pra você já começar organizado."), t("Toque nelas pra tirar o que não fizer sentido:")], () => setStep("areas"));
  }
  async function confirmAreas() {
    if (!persona) return;
    const s = STARTER[persona];
    const rows = pick.map((name) => ({ name: t(name), kind: s.resources.includes(name) ? "resource" as const : "area" as const }));
    setStep("espera");
    me(rows.length ? t("Pode criar ({n})", { n: rows.length }) : t("Não quero nenhuma agora"));
    for (const r of rows) await store.create("areas", r);
    bot([rows.length ? t("Prontinho, criei tudo. Você muda quando quiser no P.A.R.A.") : t("Tranquilo, você cria quando quiser no P.A.R.A."), t("Agora o tour: vou te mostrar cada parte do Drope One. Toque em mim pra seguir.")], () => startTour(persona));
  }

  const tips = (pz: Persona | null = persona): string[] => [
    t("📥 **Caixa de entrada.** Tudo que passar pela sua cabeça, você joga no campo \"O que está na sua cabeça agora?\" na tela Hoje. Pode falar pelo microfone. Eu leio e sugiro onde guardar: é só confirmar."),
    t("✅ **Tarefas.** Coisas pra fazer. Dá pra pôr data, repetir (tipo \"pagar aluguel todo mês\") e prioridade. As atrasadas ficam em vermelho."),
    t("📁 **P.A.R.A. (seus projetos).** Projeto tem fim (uma viagem, um trabalho). Área é o que você cuida sempre (saúde, casa). Recurso é assunto que te interessa. Arquivo guarda o que acabou."),
    t("💡 **Notas.** Ideias, resumos e prints. Cada vez que você volta numa nota, destaca o mais importante: isso se chama resumo progressivo."),
    t("📅 **Calendário.** O planejamento do seu ano (palavra do ano, metas por trimestre, hábitos) e seus compromissos com dia e hora."),
    t("💰 **Finanças.** Escreva \"gastei 30 no almoço\" que eu lanço sozinho. E pergunte \"quanto sobra até o salário?\"."),
    ...(pz ? [t(TIP[pz])] : []),
    t("🔍 A lupa acha qualquer coisa, e toda sexta tem a **Revisão semanal** no Hoje. A engrenagem ⚙️ guarda seu nome, o tema escuro e este tutorial."),
  ];
  function startTour(pz: Persona | null = persona) {
    setStep("tour");
    const all = tips(pz);
    pending.current = [...all, t("É isso! Ficou alguma dúvida? Pode me perguntar aqui embaixo. Quando quiser, toque em Começar a usar.")];
    after.current = () => setStep("duvidas");
    setWaiting(true);
  }
  async function ask(e: React.FormEvent) {
    e.preventDefault(); const q = text.trim(); if (!q) return;
    setText(""); me(q);
    const rest = pending.current, then = after.current; // não perde o lugar no tour
    if (!chat && isRich(q) && (await store.create("inbox", { content: q }))) {
      await show(t("Opa, mensagem completa! 🧠 Separei tudo por área (datas, tarefas e gastos, com a conta somada). Tá esperando você na **Caixa de entrada** pra confirmar."));
    } else if (chat || lang() !== "pt") await askAI(q); // respostas prontas só existem em português
    else await show(withBot(answer(q, first)));
    pending.current = rest; after.current = then;
  }
  /** Conversa com IA de verdade (com seus dados). Se a IA falhar ou o limite do dia acabar, volta pras respostas prontas. */
  const history = useRef<{ role: "user" | "assistant"; content: string }[]>([]);
  async function askAI(q: string) {
    history.current = [...history.current, { role: "user" as const, content: q }].slice(-16);
    setTyping(true);
    let reply = "", made: { label: string }[] = [];
    try {
      const { data } = await supabase.auth.getSession();
      const d = new Date(), pad = (n: number) => String(n).padStart(2, "0");
      const local = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
      const r = await fetch("/api/dropinho", {
        method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` },
        body: JSON.stringify({ messages: history.current, local, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      });
      const j = await r.json().catch(() => ({}));
      made = j.made ?? [];
      if (j.limit) reply = fx(t("Hoje você já usou todas as perguntas com IA do dia. 😅 Amanhã eu volto turbinado! Até lá, respondo do meu jeitinho simples:")) + `\n\n${withBot(answer(q, first))}`;
      else if (r.ok && j.text) reply = j.text;
    } catch { /* sem internet: cai nas respostas prontas */ }
    if (made.length) store.reload();
    if (!reply) reply = made.length ? t("Prontinho! ✅") : withBot(answer(q, first));
    const extra = made.length ? `\n\n${made.map((m) => `✅ **${m.label}**`).join("\n")}` : "";
    history.current = [...history.current, { role: "assistant" as const, content: reply }];
    setTyping(false);
    setMsgs((m) => [...m, { from: "bot", text: reply + extra }]);
  }
  async function finish(skipped = false) {
    // Quem pula sem ter nenhuma área ganha um começo genérico.
    if (skipped && !store.data.areas.length) {
      const s = STARTER[persona ?? "outro"];
      for (const name of s.areas) await store.create("areas", { name: t(name), kind: "area" });
      for (const name of s.resources) await store.create("areas", { name: t(name), kind: "resource" });
    }
    await store.saveProfile({ welcomed: true, ...(skipped ? {} : { tour_done: true }) });
    close();
  }

  const inTour = step === "tour" || step === "duvidas";
  return (
    <div className="welcome" role="dialog" aria-label={fx(t("Boas-vindas do {b}", { b: botName }))}>
      <div className="w-box">
        <div className="w-top">
          <button className={`w-robot ${waiting ? "nudge" : ""}`} onClick={poke} aria-label={fx(t("Próxima mensagem do {b}", { b: botName }))}><Dropinho mood={typing ? "listening" : "happy"} lookAt={null} /></button>
          <div><strong>{botName}</strong><small>{typing ? t("digitando…") : fx(t("seu parceiro de organização"))}</small></div>
          <button className="ghost" onClick={() => (chat ? close() : finish(true))}>{chat || onlyTour ? t("Fechar") : t("Pular introdução")}</button>
        </div>
        <div className="w-chat" aria-live="polite">
          {msgs.map((m, i) => <div key={i} className={`w-msg ${m.from}`}>{rich(m.text)}</div>)}
          {typing && <div className="w-msg bot typing" aria-label={t("{b} digitando", { b: botName })}><i /><i /><i /></div>}
          {waiting && !typing && <button className="w-next" onClick={poke}>{t("Próximo")} ▸ <small>({fx(t("ou toque no {b}", { b: botName }))})</small></button>}
          <div ref={end} />
        </div>
        {!typing && step !== "espera" && (
          <div className="w-act">
            {step === "nome" && (
              <form className="w-in" onSubmit={sendName}>
                <input className="field" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={t("Seu nome ou apelido")} aria-label={t("Seu nome")} />
                <button className="btn" aria-label={t("Enviar")}><Icon n="send" /></button>
              </form>
            )}
            {step === "perfil" && (
              <div className="w-opts">
                {PERSONAS.map((x) => (
                  <button key={x.id} className="w-opt" onClick={() => choosePersona(x.id)}>
                    <Duo e={x.emoji} box size={22} /><span>{t(x.label)}<small>{t(x.hint)}</small></span>
                  </button>
                ))}
              </div>
            )}
            {step === "areas" && persona && (
              <>
                <div className="pal" style={{ marginBottom: 10 }}>
                  {[...STARTER[persona].areas, ...STARTER[persona].resources].filter((n) => !store.data.areas.some((a) => a.name.toLowerCase() === t(n).toLowerCase())).map((n) => (
                    <button key={n} className={`chip ${pick.includes(n) ? "on" : ""}`} aria-pressed={pick.includes(n)} onClick={() => setPick(pick.includes(n) ? pick.filter((x) => x !== n) : [...pick, n])}>
                      {pick.includes(n) && <Icon n="check" />} {t(n)}{STARTER[persona].resources.includes(n) ? t(" · recurso") : ""}
                    </button>
                  ))}
                </div>
                <button className="btn" onClick={confirmAreas}>{pick.length ? tn(pick.length, "Criar {n} item", "Criar {n} itens") : t("Continuar sem criar")}</button>
              </>
            )}
            {inTour && (
              <>
                <form className="w-in" onSubmit={ask}>
                  <CapText className="field" value={text} onChange={setText} placeholder={t("Pergunte qualquer coisa…")} aria-label={fx(t("Pergunte ao {b}", { b: botName }))} />
                  <button className="btn" aria-label={t("Perguntar")}><Icon n="send" /></button>
                </form>
                <div className="pal" style={{ marginTop: 8 }}>
                  {!chat && <button className={step === "duvidas" ? "btn" : "ghost"} onClick={() => finish(false)}>{onlyTour ? t("Terminar") : t("Começar a usar")}</button>}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** **negrito** simples nas falas. */
function rich(txt: string) {
  const lead = leadingDuo(txt);
  if (lead) return <span className="duo-lead"><Duo e={lead[0]} box size={18} /><span>{rich(lead[1])}</span></span>;
  const bold = (l: string) => l.split(/(\*\*[^*]+\*\*)/).map((s, i) => (s.startsWith("**") && s.length > 4 ? <b key={i}>{s.slice(2, -2)}</b> : s));
  if (!txt.includes("\n")) return bold(txt);
  return txt.split("\n").map((l, i) => {
    const h = l.match(/^#{1,4}\s+(.*)/), li = l.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/);
    if (h) return <b key={i} style={{ display: "block", marginTop: 6 }}>{h[1].replace(/\*\*/g, "")}</b>;
    if (li) return <span key={i} style={{ display: "block", paddingLeft: 14, textIndent: -10 }}>• {bold(li[1])}</span>;
    return l.trim() ? <span key={i} style={{ display: "block" }}>{bold(l)}</span> : <span key={i} style={{ display: "block", height: 6 }} />;
  });
}
