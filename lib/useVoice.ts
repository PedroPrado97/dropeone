"use client";
import { useRef, useState } from "react";

type SpeechRec = {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onend: () => void; onerror: (e: { error?: string }) => void; start: () => void; stop: () => void;
};

/** Browser speech-to-text in Portuguese. Calls onText with what was heard. */
export function useVoice(onText: (text: string) => void, say: (m: string) => void) {
  const [listening, setListening] = useState(false);
  const rec = useRef<SpeechRec | null>(null);
  const cb = useRef(onText); cb.current = onText;
  function toggle() {
    const W = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const C = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!C) { say("Seu navegador não tem ditado por voz. Use o Chrome ou o Safari."); return; }
    if (listening) { rec.current?.stop(); return; }
    const r = new C(); r.lang = "pt-BR"; r.interimResults = false; r.continuous = false;
    r.onresult = (e) => { const t = e.results[0][0].transcript; if (t.trim()) cb.current(t); };
    r.onend = () => setListening(false);
    r.onerror = (e) => { setListening(false); say(e.error === "not-allowed" ? "Libere o microfone para este site nas permissões do navegador." : "Não consegui ouvir. Tente de novo."); };
    rec.current = r; r.start(); setListening(true);
  }
  return { listening, toggle };
}
