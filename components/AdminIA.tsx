"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import Duo from "./Duo";

type Info = { has_key: boolean; hint: string | null; model: string | null; daily: number; on: boolean; search: boolean; models: string[]; key_error: string | null; usage: { total: number; byUser: Record<string, number> } };

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("admin-testers", { body });
  if (error) {
    let msg = error.message;
    try { msg = (await (error as { context?: Response }).context?.json())?.error ?? msg; } catch { /* mantém */ }
    throw new Error(msg);
  }
  return data as T;
}

/** Nome amigável do modelo: "gemini-3.8-flash" → "Gemini 3.8 Flash". */
const nice = (m: string) => m.replace(/^gemini-/, "Gemini ").replace(/-/g, " ").replace(/\b(flash|lite|pro|preview)\b/g, (w) => w[0].toUpperCase() + w.slice(1));
const hintOf = (m: string) => (/lite/.test(m) ? "mais rápido" : /flash/.test(m) ? "rápido e esperto" : /pro/.test(m) ? "mais lento, pode não ser grátis" : "");

/** Cartão "Inteligência artificial" da aba Admin: colar a chave do Gemini, escolher o modelo, testar e mudar o limite do dia. */
export default function AdminIA({ say, onUsage }: { say: (m: string) => void; onUsage?: (u: Record<string, number>) => void }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [err, setErr] = useState("");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState("");
  const [test, setTest] = useState<{ ms: number; text: string } | null>(null);
  const [daily, setDaily] = useState("");

  const load = useCallback(async () => {
    try {
      const i = await call<Info>({ action: "ai_get" });
      setInfo(i); setDaily(String(i.daily)); onUsage?.(i.usage.byUser);
    } catch (e) { setErr((e as Error).message); }
  }, [onUsage]);
  useEffect(() => { load(); }, [load]);

  async function run(name: string, body: Record<string, unknown>, ok: string) {
    setBusy(name); setErr(""); setTest(null);
    try { await call({ action: "ai_set", ...body }); say(ok); await load(); return true; }
    catch (e) { setErr((e as Error).message); return false; }
    finally { setBusy(""); }
  }

  async function saveKey(e: React.FormEvent) {
    e.preventDefault();
    if (await run("key", { key }, "Chave salva. A IA já está usando o Gemini")) setKey("");
  }
  async function doTest() {
    setBusy("test"); setErr(""); setTest(null);
    try { setTest(await call<{ ms: number; text: string }>({ action: "ai_test" })); }
    catch (e) { setErr((e as Error).message); }
    setBusy("");
  }
  async function clear() {
    if (!window.confirm("Tirar a chave do Gemini? A IA volta a usar o modelo grátis mais simples.")) return;
    setBusy("clear"); setErr("");
    try { await call({ action: "ai_clear" }); say("Chave removida"); await load(); } catch (e) { setErr((e as Error).message); }
    setBusy("");
  }

  const active = !!info?.has_key && info.on;
  return (
    <div className="box" style={{ gridColumn: "1 / -1" }}>
      <h3>Inteligência artificial {info && <span className={`tag ${active ? "ok" : ""}`}>{active ? "Gemini ligado" : "Modelo grátis simples"}</span>}</h3>
      <p>A IA responde no chat do mascote e nos agentes (Fit, Travel, Class). Com a chave do Google Gemini ela fica mais esperta e mais rápida. A chave fica guardada só no servidor, nunca aparece para ninguém.</p>
      {info === null && !err ? <div className="empty">Carregando…</div> : info && (
        <div style={{ display: "grid", gap: 12 }}>
          <form onSubmit={saveKey} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input className="field" type="password" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={key} onChange={(e) => setKey(e.target.value)}
              placeholder={info.has_key ? `Chave salva (…${info.hint}). Cole outra para trocar` : "Cole aqui a chave do Gemini"} aria-label="Chave da API do Gemini" style={{ flex: "1 1 280px" }} />
            <button className="btn" disabled={!key.trim() || busy === "key"}>{busy === "key" ? "Conferindo…" : info.has_key ? "Trocar chave" : "Salvar chave"}</button>
          </form>
          {info.key_error && <p className="err" role="alert">A chave salva deu problema: {info.key_error}</p>}

          {info.has_key && (
            <>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <label style={{ display: "grid", gap: 4, flex: "1 1 260px" }}><small style={{ color: "var(--mute)" }}>Modelo</small>
                  <select className="field" value={info.model ?? ""} disabled={busy === "model"} onChange={(e) => run("model", { model: e.target.value }, "Modelo trocado")}>
                    {(info.models.length ? info.models : info.model ? [info.model] : []).map((m) => <option key={m} value={m}>{nice(m)}{hintOf(m) ? ` (${hintOf(m)})` : ""}</option>)}
                  </select>
                </label>
                <label className="chip" style={{ display: "flex", gap: 8, alignItems: "center", alignSelf: "end" }}>
                  <input type="checkbox" checked={info.on} disabled={busy === "on"} onChange={(e) => run("on", { on: e.target.checked }, e.target.checked ? "Gemini ligado" : "Gemini desligado")} />
                  Usar o Gemini
                </label>
                <label className="chip" style={{ display: "flex", gap: 8, alignItems: "center", alignSelf: "end" }} title="A IA pesquisa no Google antes de responder sobre notícias, esportes, lançamentos e preços">
                  <input type="checkbox" checked={info.search} disabled={busy === "search" || !info.on} onChange={(e) => run("search", { search: e.target.checked }, e.target.checked ? "Pesquisa no Google ligada" : "Pesquisa no Google desligada")} />
                  {busy === "search" ? "Conferindo…" : "Pesquisar no Google"}
                </label>
              </div>
              <small style={{ color: "var(--mute)", marginTop: -4 }}>Com a pesquisa ligada, a IA busca no Google antes de responder sobre coisas que mudam (notícias, jogos, lançamentos, preços). Sem ela, a IA sabe a data de hoje, mas avisa quando a informação pode estar velha.</small>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" className="chip" disabled={busy === "test"} onClick={doTest}>{busy === "test" ? "Testando…" : "Testar agora"}</button>
                <button type="button" className="chip" disabled={busy === "clear"} onClick={clear} style={{ color: "var(--warn)" }}>Tirar chave</button>
              </div>
              {test && <p className="duo-in" style={{ margin: 0 }}><Duo e="✅" size={18} /> Respondeu em <b>{(test.ms / 1000).toFixed(1).replace(".", ",")} s</b>: “{test.text}”</p>}
            </>
          )}

          <form onSubmit={(e) => { e.preventDefault(); run("daily", { daily: Number(daily) }, "Limite atualizado"); }} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
            <label style={{ display: "grid", gap: 4 }}><small style={{ color: "var(--mute)" }}>Perguntas por pessoa, por dia</small>
              <input className="field" type="number" min={1} max={1000} inputMode="numeric" value={daily} onChange={(e) => setDaily(e.target.value)} style={{ width: 140 }} />
            </label>
            <button className="chip" disabled={busy === "daily" || daily === String(info.daily)}>Salvar limite</button>
            <small style={{ color: "var(--mute)", alignSelf: "center" }}>Hoje: {info.usage.total} {info.usage.total === 1 ? "pergunta" : "perguntas"} no total</small>
          </form>
        </div>
      )}
      {err && <p className="err" role="alert" style={{ marginTop: 10 }}>{err}</p>}
    </div>
  );
}
