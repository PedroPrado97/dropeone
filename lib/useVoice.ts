"use client";
import { useEffect, useRef, useState } from "react";

type Alt = { transcript: string };
type Result = { isFinal: boolean; length: number; 0: Alt };
type SpeechRec = {
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number;
  onresult: ((e: { resultIndex: number; results: ArrayLike<Result> }) => void) | null;
  onend: (() => void) | null; onerror: ((e: { error?: string }) => void) | null;
  start: () => void; stop: () => void; abort: () => void;
};

const MSG: Record<string, string> = {
  "not-allowed": "O microfone está bloqueado para este site. No iPhone: Ajustes > Apps > Safari > Microfone > Permitir.",
  "service-not-allowed": "O iPhone bloqueou o ditado. Ative em Ajustes > Geral > Teclado > Ativar Ditado, e abra o site pelo Safari (não pelo atalho da tela inicial).",
  "audio-capture": "Não encontrei um microfone funcionando.",
  "network": "O ditado precisa de internet. Confira a conexão e tente de novo.",
  "language-not-supported": "Seu aparelho não tem ditado em português ativado.",
};

/**
 * Browser speech-to-text in Portuguese. Calls onText once with the full sentence.
 * iPhone Safari is picky: it often never sends a "final" result and keeps listening, so we
 * listen to partial results, show them via `partial`, and finish ourselves after a short silence.
 */
export function useVoice(onText: (text: string) => void, say: (m: string) => void) {
  const [listening, setListening] = useState(false);
  const [partial, setPartial] = useState("");
  const rec = useRef<SpeechRec | null>(null);
  const heard = useRef("");
  const done = useRef(false);
  const silence = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cb = useRef(onText); cb.current = onText;
  const sayRef = useRef(say); sayRef.current = say;
  useEffect(() => () => { clearTimeout(silence.current); rec.current?.abort(); }, []);

  function finish() {
    clearTimeout(silence.current);
    if (done.current) return;
    done.current = true;
    const t = heard.current.trim();
    setListening(false); setPartial("");
    try { rec.current?.stop(); } catch { /* already stopped */ }
    if (t) cb.current(t);
  }

  function toggle() {
    const W = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const C = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!C) { say("Este navegador não tem ditado. Toque no campo de texto e use o microfone do teclado."); return; }
    if (listening) { finish(); return; }
    const r = new C();
    r.lang = "pt-BR"; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    heard.current = ""; done.current = false;
    r.onresult = (e) => {
      let text = "";
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
      heard.current = text; setPartial(text);
      const last = e.results[e.results.length - 1];
      clearTimeout(silence.current);
      // Stop shortly after the person stops talking (sooner when the browser says the phrase is final).
      silence.current = setTimeout(finish, last?.isFinal ? 900 : 1800);
    };
    r.onend = () => finish();
    r.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") { finish(); if (!heard.current) sayRef.current("Não ouvi nada. Toque no microfone e fale de novo."); return; }
      done.current = true; clearTimeout(silence.current); setListening(false); setPartial("");
      sayRef.current(MSG[e.error ?? ""] ?? "Não consegui ouvir. Tente de novo, ou use o microfone do teclado.");
    };
    rec.current = r;
    try { r.start(); setListening(true); silence.current = setTimeout(finish, 8000); }
    catch { say("Não consegui ligar o microfone. Tente de novo."); }
  }
  return { listening, partial, toggle };
}
