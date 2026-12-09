"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import Dropinho, { type Mood } from "./Dropinho";
import {
  LEN, TRIES, plain, score, keyMarks, dayNumber, dailyWord, randomWord, shareText,
  addResult, emptyStats, type Stats, type Mark,
} from "@/lib/pingo";

type Save = { day: number; guesses: string[]; stats: Stats };
type Mode = "dia" | "treino";

const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const WIN = ["De primeira?! Você é demais!", "Brilhante! Em duas!", "Mandou bem demais!", "Boa! Acertou!", "Ufa, foi por pouco!", "No último pingo! Que emoção!"];

// Lista de palavras aceitas: carrega uma vez só e guarda na memória.
let dict: Promise<Map<string, string>> | null = null;
function loadDict() {
  dict ??= fetch("/palavras5.txt").then((r) => r.text()).then((t) => {
    const m = new Map<string, string>();
    for (const w of t.split("\n")) if (w) m.set(plain(w), w);
    return m;
  });
  return dict;
}

/** Pingo: a palavra do dia. 5 letras, 6 tentativas, sem acento na hora de digitar. */
export default function Pingo({ session, say }: { session: Session; say: (m: string) => void }) {
  const key = `pingo:${session.user.id}`;
  const today = dayNumber();
  const [mode, setMode] = useState<Mode>("dia");
  const [save, setSave] = useState<Save>({ day: today, guesses: [], stats: emptyStats() });
  const [ready, setReady] = useState(false);
  const [words, setWords] = useState<Map<string, string> | null>(null);
  const [practice, setPractice] = useState({ answer: randomWord(), guesses: [] as string[] });
  const [typed, setTyped] = useState("");
  const [shake, setShake] = useState(false);
  const [msg, setMsg] = useState<{ text: string; mood: Mood } | null>(null);
  const [help, setHelp] = useState(false);
  const [reveal, setReveal] = useState(-1); // linha que acabou de virar (para a animação)

  useEffect(() => { loadDict().then(setWords); }, []);
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(key) || "null") as Save | null;
      if (s) setSave(s.day === today ? s : { day: today, guesses: [], stats: s.stats });
      else setHelp(true); // primeira vez: mostra como joga
    } catch { /* começa do zero */ }
    setReady(true);
  }, [key, today]);
  useEffect(() => { if (ready) localStorage.setItem(key, JSON.stringify(save)); }, [key, save, ready]);

  const answer = mode === "dia" ? dailyWord(today) : practice.answer;
  const guesses = mode === "dia" ? save.guesses : practice.guesses;
  const won = guesses.some((g) => plain(g) === plain(answer));
  const over = won || guesses.length >= TRIES;
  const keys = useMemo(() => keyMarks(guesses, answer), [guesses, answer]);

  const nope = (text: string) => {
    setShake(true); setTimeout(() => setShake(false), 450);
    setMsg({ text, mood: "ok" });
  };

  const submit = useCallback(() => {
    if (over || !words) return;
    if (typed.length < LEN) return nope("Faltam letras: são 5.");
    const word = words.get(typed);
    if (!word) return nope("Hmm, não conheço essa palavra. Tenta outra?");
    if (guesses.some((g) => plain(g) === typed)) return nope("Essa você já tentou!");
    const next = [...guesses, word];
    const hit = typed === plain(answer);
    setReveal(next.length - 1); setTimeout(() => setReveal(-1), 900);
    setTyped("");
    if (mode === "dia") {
      setSave((s) => ({ ...s, guesses: next, stats: hit || next.length >= TRIES ? addResult(s.stats, today, hit, next.length) : s.stats }));
    } else setPractice((p) => ({ ...p, guesses: next }));
    if (hit) setMsg({ text: WIN[next.length - 1], mood: "happy" });
    else if (next.length >= TRIES) setMsg({ text: `Não foi dessa vez. A palavra era ${answer.toUpperCase()}.`, mood: "sad" });
    else {
      const m = score(word, answer);
      const c = m.filter((x) => x === "certo").length, l = m.filter((x) => x === "lugar").length;
      setMsg({ text: c >= 3 ? "Tá quase! Falta pouco." : c + l === 0 ? "Nenhuma letra dessas. Já ajuda a eliminar!" : `${c + l} ${c + l === 1 ? "letra" : "letras"} da palavra. Continua!`, mood: "ok" });
    }
  }, [over, words, typed, guesses, answer, mode, today]);

  const press = useCallback((k: string) => {
    if (over) return;
    if (k === "enter") return submit();
    if (k === "back") return setTyped((t) => t.slice(0, -1));
    if (/^[a-z]$/.test(k)) setTyped((t) => (t.length < LEN ? t + k : t));
  }, [over, submit]);

  // Teclado do computador também funciona.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = (e.target as HTMLElement).tagName;
      if (t === "INPUT" || t === "TEXTAREA") return;
      if (e.key === "Enter") { e.preventDefault(); press("enter"); }
      else if (e.key === "Backspace") press("back");
      else { const k = plain(e.key); if (/^[a-z]$/.test(k)) press(k); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [press]);

  const switchMode = (m: Mode) => { setMode(m); setTyped(""); setMsg(null); };
  const newPractice = () => { setPractice({ answer: randomWord(practice.answer), guesses: [] }); setTyped(""); setMsg({ text: "Palavra nova! Boa sorte.", mood: "happy" }); };

  const share = async () => {
    const text = shareText(today, save.guesses, answer, won);
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); say("Resultado copiado. É só colar no WhatsApp!"); }
    } catch { /* a pessoa fechou a janela de compartilhar */ }
  };

  const bubble = msg?.text ?? (over
    ? (won ? "Você já acertou a de hoje! Volta amanhã para a próxima." : `A de hoje era ${answer.toUpperCase()}. Amanhã tem outra!`)
    : guesses.length ? "Verde: letra no lugar certo. Amarelo: tem, mas em outro lugar." : mode === "dia" ? "Qual será a palavra de hoje? Chuta uma de 5 letras!" : "Modo treino: jogue quantas vezes quiser.");
  const mood: Mood = msg?.mood ?? (over && !won ? "sad" : "ok");

  return (
    <section className="pingo">
      <div className="top">
        <div><h2>Pingo</h2><p>Descubra a palavra de 5 letras em até 6 tentativas.</p></div>
        <button className="chip" onClick={() => setHelp((h) => !h)} aria-expanded={help}>Como jogar</button>
      </div>

      <div className="pal subtabs" role="tablist" aria-label="Modo de jogo">
        <button role="tab" aria-selected={mode === "dia"} className={`chip ${mode === "dia" ? "on" : ""}`} onClick={() => switchMode("dia")}>Palavra do dia</button>
        <button role="tab" aria-selected={mode === "treino"} className={`chip ${mode === "treino" ? "on" : ""}`} onClick={() => switchMode("treino")}>Treino livre</button>
      </div>

      {help && (
        <div className="pg-help">
          <p>Digite uma palavra de 5 letras e aperte <b>Enter</b>. Não precisa de acento nem cedilha. Cada letra ganha uma cor:</p>
          <ul>
            <li><Tile ch="m" mark="certo" /> <span><b>Verde:</b> a letra está na palavra e no lugar certo.</span></li>
            <li><Tile ch="a" mark="lugar" /> <span><b>Amarelo:</b> a letra está na palavra, mas em outro lugar.</span></li>
            <li><Tile ch="r" mark="nao" /> <span><b>Cinza:</b> a letra não está na palavra.</span></li>
          </ul>
          <p>A palavra do dia é a mesma para todo mundo e muda à meia-noite. No treino você joga quantas vezes quiser.</p>
          <button className="btn" onClick={() => setHelp(false)}>Entendi, bora jogar</button>
        </div>
      )}

      <div className="pg-play">
        <div className="pg-buddy" aria-live="polite">
          <div className="pg-bot"><Dropinho mood={mood} lookAt={null} /></div>
          <p className="pg-bub">{bubble}</p>
        </div>

        <div className="pg-board" aria-label="Tabuleiro">
          {Array.from({ length: TRIES }, (_, r) => {
            const g = guesses[r];
            const marks = g ? score(g, answer) : null;
            const cur = r === guesses.length && !over;
            const letters = g ? [...g] : cur ? [...typed] : [];
            return (
              <div key={r} className={`pg-row${cur && shake ? " shake" : ""}${r === reveal ? " flip" : ""}`} aria-label={g ? `Tentativa ${r + 1}: ${g}` : undefined}>
                {Array.from({ length: LEN }, (_, i) => <Tile key={i} ch={letters[i]} mark={marks?.[i]} i={i} active={cur && i === typed.length} />)}
              </div>
            );
          })}
        </div>

        {over && (
          <div className="pg-end">
            <p className="pg-word">A palavra: <b>{answer.toUpperCase()}</b></p>
            {mode === "dia" ? <>
              <StatsView s={save.stats} last={won ? guesses.length : 0} />
              <div className="pg-acts">
                <button className="btn" onClick={share}>Compartilhar resultado</button>
                <button className="chip" onClick={() => { switchMode("treino"); newPractice(); }}>Jogar no treino</button>
              </div>
            </> : (
              <div className="pg-acts"><button className="btn" onClick={newPractice}>Outra palavra</button></div>
            )}
          </div>
        )}

        {!over && (
          <div className="pg-keys" aria-label="Teclado">
            {ROWS.map((row, r) => (
              <div key={r}>
                {r === 2 && <button className="k wide" onClick={() => press("enter")}>Enter</button>}
                {[...row].map((k) => <button key={k} className={`k ${keys[k] ?? ""}`} onClick={() => press(k)}>{k}</button>)}
                {r === 2 && <button className="k wide" onClick={() => press("back")} aria-label="Apagar">⌫</button>}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Tile({ ch, mark, i = 0, active }: { ch?: string; mark?: Mark; i?: number; active?: boolean }) {
  return <span className={`pg-t ${mark ?? (ch ? "cheio" : "")}${active ? " vez" : ""}`} style={{ "--i": i } as React.CSSProperties}>{ch ?? ""}</span>;
}

function StatsView({ s, last }: { s: Stats; last: number }) {
  const max = Math.max(1, ...s.dist);
  return (
    <div className="pg-stats">
      <div className="pg-nums">
        <div><b>{s.played}</b><small>jogos</small></div>
        <div><b>{s.played ? Math.round((s.wins / s.played) * 100) : 0}%</b><small>acertos</small></div>
        <div><b>{s.streak}</b><small>dias seguidos</small></div>
        <div><b>{s.best}</b><small>recorde</small></div>
      </div>
      <div className="pg-dist" aria-label="Em quantas tentativas você acertou">
        {s.dist.map((n, i) => (
          <div key={i}><span>{i + 1}</span><i className={last === i + 1 ? "on" : ""} style={{ width: `${Math.max(8, (n / max) * 100)}%` }}>{n}</i></div>
        ))}
      </div>
    </div>
  );
}
