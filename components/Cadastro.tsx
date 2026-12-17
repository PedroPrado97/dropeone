"use client";
import { useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { DEFAULT_BOT, ageFrom, cleanBotName, genderize, guessGender, isGender, setBotName, type BotGender } from "@/lib/mascote";
import MascoteGenero from "./MascoteGenero";
import { DateWheel } from "./Roda";
import Dropinho from "./Dropinho";
import CidadePicker from "./CidadePicker";
import { lang, t } from "@/lib/i18n";
import LangPicker from "./LangPicker";

/** Já fez o cadastro? (fica guardado na própria conta, como o aceite dos termos) */
export const signedUp = (s: Session) => s.user.user_metadata?.signup_done === true;

const IDEIAS = ["Dropinho", "Tita", "Gugu", "Bip", "Nino", "Lumi", "Tico", "Zuzu"];

/** Cadastro do primeiro acesso: nome, sobrenome, data de nascimento e o nome do mascote. Sem CPF. */
export default function Cadastro({ session, onDone }: { session: Session; onDone: () => void }) {
  const md = session.user.user_metadata ?? {};
  const guess = String(md.name || "").trim().split(/\s+/);
  const [first, setFirst] = useState<string>(md.first_name || guess[0] || "");
  const [last, setLast] = useState<string>(md.last_name || guess.slice(1).join(" ") || "");
  const [birth, setBirth] = useState<string>(md.birth_date || "");
  const [city, setCity] = useState<string | null>(null);
  const [bot, setBot] = useState<string>(md.bot_name || "");
  const [gSel, setGSel] = useState<BotGender | null>(isGender(md.bot_gender) ? md.bot_gender : null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const age = ageFrom(birth);
  const year = new Date().getFullYear();
  const shown = cleanBotName(bot) || DEFAULT_BOT;
  const g = gSel ?? guessGender(shown);
  const fx = (s: string) => genderize(s, g, shown);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const f = first.replace(/\s+/g, " ").trim(), l = last.replace(/\s+/g, " ").trim();
    if (!f) return setErr(t("Escreva seu nome."));
    if (!l) return setErr(t("Escreva seu sobrenome."));
    if (!birth) return setErr(t("Escolha sua data de nascimento."));
    setBusy(true); setErr("");
    const full = `${f} ${l}`;
    const { error } = await supabase.auth.updateUser({ data: {
      first_name: f, last_name: l, name: full, birth_date: birth, bot_name: shown, bot_gender: g, lang: lang(), signup_done: true, signup_at: new Date().toISOString(),
    } });
    if (error) { setBusy(false); setErr(t("Não consegui salvar. Tente de novo.")); return; }
    // O nome também vai pro perfil (é o que aparece nas saudações). Se o perfil ainda não existe, ele nasce com esse nome.
    await supabase.from("profiles").update({ display_name: full, ...(city ? { city } : {}) }).eq("user_id", session.user.id);
    setBotName(shown, g);
    onDone();
  }

  return (
    <div className="auth cadastro">
      <form onSubmit={save} noValidate>
        <LangPicker compact />
        <h1 style={{ fontSize: 28 }}>{t("Vamos nos conhecer")}</h1>
        <p>{t("Só umas informações rápidas para deixar o Drope One com a sua cara. Você muda tudo depois em Ajustes.")}</p>

        <label className="cad-fld"><span>{t("Nome")}</span>
          <input autoComplete="given-name" placeholder={t("Seu nome")} value={first} onChange={(e) => setFirst(e.target.value)} maxLength={40} />
        </label>
        <label className="cad-fld"><span>{t("Sobrenome")}</span>
          <input autoComplete="family-name" placeholder={t("Seu sobrenome")} value={last} onChange={(e) => setLast(e.target.value)} maxLength={60} />
        </label>
        <div className="cad-fld" role="group" aria-labelledby="cad-nasc">
          <span id="cad-nasc">{t("Data de nascimento")}{age != null && <small> ({t("{n} anos", { n: age })})</small>}</span>
          <DateWheel value={birth} onChange={setBirth} label={t("Data de nascimento")} placeholder={t("Escolher")} fromYear={year - 100} toYear={year}
            startAt={`${year - 25}-01-01`} max={new Date().toISOString().slice(0, 10)} />
        </div>

        <div className="cad-fld"><span>{t("Sua cidade")} <small>({t("pra feriados e dicas do mascote")})</small></span>
          <CidadePicker value={city} onPick={setCity} />
        </div>

        <div className="cad-bot">
          <div className="cad-robot"><Dropinho mood="happy" lookAt={null} /></div>
          <div>
            <strong>{t("Dê um nome pro seu mascote")}</strong>
            <small>{t("Ele vai te ajudar em tudo. Escolha um nome do seu jeito (ou toque numa ideia).")}</small>
          </div>
        </div>
        <input aria-label={t("Nome do mascote")} placeholder={t("Ex.: Dropinho")} value={bot} onChange={(e) => setBot(e.target.value)} maxLength={20} />
        <div className="cad-chips">
          {IDEIAS.map((n) => (
            <button type="button" key={n} className={`chip ${shown === n ? "on" : ""}`} onClick={() => { setBot(n); setGSel(null); }}>{n}</button>
          ))}
        </div>
        <MascoteGenero name={shown} value={gSel} onChange={setGSel} />
        <p className="cad-prev">“{t("Oi")}{first.trim() ? `, ${first.trim().split(" ")[0]}` : ""}! {g === "f" ? t("Eu sou a") : t("Eu sou o")} <b>{shown}</b>, {fx(t("seu parceiro de organização."))}”</p>
        <p className="cad-prev2">{g === "f" ? t("Nas Finanças, ela vira a {b} Financeira.", { b: shown }) : t("Nas Finanças, ele vira o {b} Financeiro.", { b: shown })}</p>

        <button className="btn" disabled={busy}>{busy ? t("Salvando…") : t("Começar")}</button>
        {err && <p className="err" role="alert">{err}</p>}
        <button type="button" className="link" onClick={() => supabase.auth.signOut()}>{t("Sair")}</button>
      </form>
    </div>
  );
}
