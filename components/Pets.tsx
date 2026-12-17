"use client";
import { t } from "@/lib/i18n";
import { useMemo, useRef, useState } from "react";
import { usePets, type PetStore } from "@/lib/usePets";
import {
  CARE, HEALTH, PET_COSTS, REPEAT, SPECIES, WEEK, ageLabel, agenda, birthFromAge, careOf, costLabel, healthOf, hm,
  monthlyForecast, repeatLabel, speciesEmoji, speciesLabel, spend, upcomingHealth,
  type Pet, type Routine, type Slot,
} from "@/lib/pets";
import { addDays, cleanTimes, nextOccurrence, type RepeatKind } from "@/lib/petsched";
import { brl, parseMoney } from "@/lib/finance";
import Anexos from "./Anexos";
import Lembretes from "./Lembretes";
import Icon from "./Icon";
import Dinheiro from "./Dinheiro";
import Duo from "./Duo";
import CortarFoto, { urlToFile } from "./CortarFoto";

type Say = (m: string) => void;
const fmtDay = (ymd: string, today: string) => {
  if (ymd === today) return "Hoje";
  if (ymd === addDays(today, 1)) return "Amanhã";
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "");
};
const br = (ymd: string | null) => (ymd ? ymd.split("-").reverse().join("/") : "");

/** Meus Pets: painel, perfil de cada animal, rotinas com lembretes, carteira de saúde e gastos ligados às Finanças. */
export default function Pets({ say, name }: { say: Say; name: string }) {
  const st = usePets(say);
  const { pets } = st.data;
  const [sel, setSel] = useState<string | null>(null);
  const [form, setForm] = useState<Pet | "new" | null>(null);
  const [tab, setTab] = useState<"painel" | "gastos">("painel");
  const pet = pets.find((p) => p.id === sel) ?? null;

  if (st.loading) return <section><p className="empty">Carregando seus pets…</p></section>;
  if (st.missing) return (
    <section>
      <Top title="Meus Pets" sub="Quase pronto!" />
      <div className="box"><h3 className="duo-h"><Duo e="🐾" /> Falta só um passo</h3><p>O banco de dados ainda não tem o espaço dos pets. Assim que o arquivo de configuração for colado no Supabase, esta tela funciona.</p></div>
    </section>
  );

  return (
    <section className="pets">
      {pet ? (
        <PetProfile st={st} pet={pet} say={say} back={() => setSel(null)} edit={() => setForm(pet)} />
      ) : (
        <>
          <Top title="Meus Pets" sub={pets.length ? `Oi${name ? `, ${name}` : ""}! Os cuidados, a saúde e os gastos dos seus bichinhos num lugar só.` : "Organize a rotina, a saúde e os gastos dos seus animais."}
            action={pets.length > 0 && <button className="btn" onClick={() => setForm("new")}><Icon n="plus" /> Adicionar pet</button>} />
          {pets.length === 0 ? <Empty add={() => setForm("new")} /> : (
            <>
              <div className="pet-cards">
                {pets.map((p) => (
                  <button key={p.id} className="pet-card" onClick={() => setSel(p.id)}>
                    <Avatar pet={p} size={64} />
                    <span><strong>{p.name}</strong><small>{speciesLabel(p)}{ageLabel(p) ? ` · ${ageLabel(p)}` : ""}</small></span>
                  </button>
                ))}
                <button className="pet-card add" onClick={() => setForm("new")}><span className="pet-av plus"><Icon n="plus" /></span><span><strong>Novo pet</strong><small>Cadastrar</small></span></button>
              </div>
              <div className="pal subtabs" role="tablist" aria-label="Meus Pets">
                <button role="tab" aria-selected={tab === "painel"} className={`chip ${tab === "painel" ? "on" : ""}`} onClick={() => setTab("painel")}>Painel</button>
                <button role="tab" aria-selected={tab === "gastos"} className={`chip ${tab === "gastos" ? "on" : ""}`} onClick={() => setTab("gastos")}>Gastos</button>
              </div>
              {tab === "painel" ? <Painel st={st} open={setSel} say={say} gastos={() => setTab("gastos")} /> : <Gastos st={st} say={say} />}
            </>
          )}
        </>
      )}
      {form && <PetForm st={st} pet={form === "new" ? null : form} say={say} close={(id) => { setForm(null); if (id) setSel(id); }} />}
    </section>
  );
}

function Top({ title, sub, action }: { title: string; sub: string; action?: React.ReactNode }) {
  return <div className="top"><div><h2>{title}</h2><p>{sub}</p></div>{action}</div>;
}

function Avatar({ pet, size = 48 }: { pet: Pet; size?: number }) {
  return (
    <span className="pet-av" style={{ width: size, height: size, fontSize: size * 0.56 }}>
      {pet.photo_url ? <img src={pet.photo_url} alt="" /> : <Duo e={speciesEmoji(pet.species)} size="1em" />}
    </span>
  );
}

function Empty({ add }: { add: () => void }) {
  return (
    <div className="box pet-empty">
      <div className="pet-empty-e" aria-hidden>{["🐶", "🐱", "🐦", "🐟", "🐢"].map((x) => <Duo key={x} e={x} box size={30} />)}</div>
      <h3>Seu primeiro pet mora aqui</h3>
      <p>Cadastre seu bichinho para lembrar da ração, do passeio e do remédio na hora certa, guardar a carteira de vacinação e saber quanto ele custa por mês.</p>
      <button className="btn" onClick={add}><Icon n="plus" /> Cadastrar meu pet</button>
    </div>
  );
}

/* ---------------- Painel ---------------- */
function Painel({ st, open, say, gastos }: { st: PetStore; open: (id: string) => void; say: Say; gastos: () => void }) {
  const { pets, routines, logs, health, txs, rec } = st.data;
  const today = st.today;
  const slots = useMemo(() => agenda(routines, logs, today, today), [routines, logs, today]);
  const next = useMemo(() => agenda(routines, logs, addDays(today, 1), addDays(today, 7)).filter((s) => s.state !== "done").slice(0, 8), [routines, logs, today]);
  const health60 = useMemo(() => upcomingHealth(health, routines), [health, routines]);
  const sp = spend(txs, today.slice(0, 7), today);
  const fc = monthlyForecast(rec);
  const petName = (id: string) => pets.find((p) => p.id === id)?.name ?? "";
  const pending = slots.filter((s) => s.state === "todo" || s.state === "late" || s.state === "snoozed").length;

  return (
    <div className="pet-dash">
      <div className="box pet-today">
        <div className="bh"><h3>Cuidados de hoje</h3>{slots.length > 0 && <span className={`tag ${pending ? "" : "ok"}`}>{pending ? `${pending} ${pending === 1 ? "pendente" : "pendentes"}` : "tudo feito"}</span>}</div>
        {slots.length === 0
          ? <p className="empty sm">Nenhum cuidado marcado para hoje. Abra um pet e crie a rotina dele (ração, água, passeio…).</p>
          : <SlotList slots={slots} st={st} pets={pets} showPet say={say} />}
      </div>
      <div className="box">
        <h3>Próximos cuidados</h3>
        {next.length === 0 ? <p className="empty sm">Nada nos próximos 7 dias.</p> : (
          <ul className="pet-ul">{next.map((s) => <li key={s.key}><span className="duo-in"><Duo e={careOf(s.r.category)[2]} size={18} /> {s.r.title} · <b>{petName(s.r.pet_id)}</b></span><small>{fmtDay(s.ymd, today)} {hm(s.at)}</small></li>)}</ul>
        )}
      </div>
      <div className="box">
        <h3>Vacinas e consultas</h3>
        {health60.length === 0 ? <p className="empty sm">Nenhuma vacina, dose ou consulta marcada para os próximos 60 dias.</p> : (
          <ul className="pet-ul">{health60.slice(0, 8).map((h, i) => <li key={i}><button className="link" onClick={() => open(h.pet_id)}><span className="duo-in"><Duo e={h.icon} size={18} /> {h.label}</span> · <b>{petName(h.pet_id)}</b></button><small>{fmtDay(h.date, today)}</small></li>)}</ul>
        )}
      </div>
      <div className="box">
        <div className="bh"><h3>Gastos do mês</h3><button className="link" onClick={gastos}>ver tudo</button></div>
        <strong className="pet-big">{brl(sp.total)}</strong>
        {sp.byPet.length > 0 && <ul className="pet-ul">{sp.byPet.map(([id, v]) => <li key={id}><span>{id ? petName(id) || "Pet apagado" : "Todos os pets"}</span><small>{brl(v)}</small></li>)}</ul>}
        {sp.total === 0 && <p className="empty sm">Nenhum gasto com pets neste mês.</p>}
        {fc > 0 && <p className="pet-fc">Previsto todo mês: <b>{brl(fc)}</b></p>}
      </div>
      <Lembretes say={say} compact intro="Ative os avisos para o celular lembrar dos cuidados na hora certa, mesmo com o site fechado." />
    </div>
  );
}

function SlotList({ slots, st, pets, showPet, say }: { slots: Slot[]; st: PetStore; pets: Pet[]; showPet?: boolean; say: Say }) {
  return (
    <ul className="pet-slots">
      {slots.map((s) => {
        const p = pets.find((x) => x.id === s.r.pet_id);
        const snoozedTo = s.state === "snoozed" && s.log?.snooze_until ? hm(new Date(s.log.snooze_until)) : null;
        return (
          <li key={s.key} className={`pet-slot ${s.state}`}>
            <span className="pet-h">{hm(s.at)}</span>
            <span className="grow">
              <strong className="duo-in"><Duo e={careOf(s.r.category)[2]} size={18} /> {s.r.title}</strong>
              <small>{showPet && p ? `${p.name} · ` : ""}{s.state === "done" ? "feito ✓" : s.state === "skipped" ? "pulado" : snoozedTo ? `adiado para ${snoozedTo}` : s.state === "late" ? "atrasado" : careOf(s.r.category)[1]}</small>
            </span>
            {s.state === "done" || s.state === "skipped"
              ? <button className="link" onClick={() => st.mark(s, null)}>desfazer</button>
              : <span className="pet-acts">
                <button className="chip" onClick={() => { st.mark(s, "snoozed"); say("Adiado por 15 minutos."); }}>Adiar 15 min</button>
                <button className="btn sm" onClick={() => st.mark(s, "done")}><Icon n="check" /> Feito</button>
              </span>}
          </li>
        );
      })}
    </ul>
  );
}

/* ---------------- Cadastro do pet ---------------- */
function PetForm({ st, pet, say, close }: { st: PetStore; pet: Pet | null; say: Say; close: (openId?: string) => void }) {
  const [f, setF] = useState({
    name: pet?.name ?? "", species: pet?.species ?? "cachorro", species_other: pet?.species_other ?? "", breed: pet?.breed ?? "",
    sex: pet?.sex ?? "", when: pet?.birth && pet.birth_approx ? "age" : "date", birth: pet?.birth && !pet.birth_approx ? pet.birth : "",
    age: pet?.birth && pet.birth_approx ? String(Math.max(0, Math.round((Date.now() - new Date(pet.birth).getTime()) / (365.25 * 86400_000)))) : "",
    weight: pet?.weight != null ? String(pet.weight).replace(".", ",") : "", notes: pet?.notes ?? "",
  });
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(pet?.photo_url ?? null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const [crop, setCrop] = useState<File | null>(null);
  const [raw, setRaw] = useState<File | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!f.name.trim()) { say("Qual o nome do pet?"); return; }
    if (f.species === "outro" && !f.species_other.trim()) { say("Qual é a espécie?"); return; }
    const age = parseMoney(f.age);
    const row = {
      name: f.name.trim().slice(0, 60), species: f.species, species_other: f.species === "outro" ? f.species_other.trim() : null,
      breed: f.breed.trim() || null, sex: f.sex || null,
      birth: f.when === "date" ? (f.birth || null) : (f.age.trim() ? birthFromAge(age ?? 0) : null), birth_approx: f.when === "age" && !!f.age.trim(),
      weight: parseMoney(f.weight) || null, notes: f.notes.trim() || null,
    };
    setBusy(true);
    let id = pet?.id;
    if (pet) await st.update("pets", pet.id, row);
    else { const c = await st.create("pets", row); id = c?.id; }
    if (id && photo) {
      const p = st.data.pets.find((x) => x.id === id) ?? ({ ...row, id, photo_path: null } as unknown as Pet);
      await st.setPhoto(p, photo);
    }
    setBusy(false);
    if (!id) return;
    say(pet ? "Salvo!" : `${row.name} chegou!`);
    close(pet ? undefined : id);
  }

  async function del() {
    if (!pet) return;
    if (!window.confirm(`Apagar ${pet.name}? A rotina, o histórico e a carteira de saúde dele somem. Os gastos continuam em Finanças.`)) return;
    if (await st.removePet(pet)) { say(`${pet.name} foi apagado.`); close(); }
  }

  return (
    <div className="modal" onClick={() => close()}>
      <form className="pet-form" onClick={(e) => e.stopPropagation()} onSubmit={save} aria-label={pet ? `Editar ${pet.name}` : "Novo pet"}>
        <div className="bh"><h3>{pet ? `Editar ${pet.name}` : "Novo pet"}</h3><button type="button" className="ghost ico" onClick={() => close()} aria-label="Fechar"><Icon n="x" /></button></div>
        <div className="pet-photo">
          <button type="button" className="pet-av big" onClick={() => file.current?.click()} aria-label="Escolher foto">
            {preview ? <img src={preview} alt="" /> : <Duo e={speciesEmoji(f.species)} size="1em" />}
          </button>
          <div className="pet-photo-btns"><button type="button" className="chip" onClick={() => file.current?.click()}><Icon n="image" /> {preview ? "Trocar foto" : "Pôr foto"}</button>
          {preview && <button type="button" className="chip" onClick={async () => { const x = raw ?? (pet?.photo_url ? await urlToFile(pet.photo_url) : null); if (x) setCrop(x); else file.current?.click(); }}><Icon n="edit" /> {t("Cortar e editar")}</button>}</div>
          <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ""; if (x) setCrop(x); }} />
          {crop && <CortarFoto src={crop} title={t("Foto do pet")} onClose={() => setCrop(null)} onDone={(f) => { setRaw(crop); setPhoto(f); setPreview(URL.createObjectURL(f)); setCrop(null); }} />}
        </div>
        <label className="fl">Nome<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ex.: Thor" autoFocus={!pet} required /></label>
        <div className="fl"><span>Espécie</span>
          <div className="pet-chips">{SPECIES.map(([k, l, em]) => <button type="button" key={k} className={`chip ${f.species === k ? "on" : ""}`} aria-pressed={f.species === k} onClick={() => setF({ ...f, species: k })}><Duo e={em} size={16} /> {l}</button>)}</div>
        </div>
        {f.species === "outro" && <label className="fl">Qual espécie?<input value={f.species_other} onChange={(e) => setF({ ...f, species_other: e.target.value })} placeholder="Ex.: Porquinho-da-índia" /></label>}
        <div className="pet-2">
          <label className="fl">Raça <small>(opcional)</small><input value={f.breed} onChange={(e) => setF({ ...f, breed: e.target.value })} placeholder="Ex.: Vira-lata" /></label>
          <label className="fl">Sexo <small>(opcional)</small>
            <select value={f.sex} onChange={(e) => setF({ ...f, sex: e.target.value })}><option value="">Não informar</option><option value="macho">Macho</option><option value="femea">Fêmea</option></select>
          </label>
        </div>
        <div className="fl"><span>Idade</span>
          <div className="pet-chips">
            <button type="button" className={`chip ${f.when === "date" ? "on" : ""}`} onClick={() => setF({ ...f, when: "date" })}>Sei a data de nascimento</button>
            <button type="button" className={`chip ${f.when === "age" ? "on" : ""}`} onClick={() => setF({ ...f, when: "age" })}>Sei mais ou menos a idade</button>
          </div>
          {f.when === "date"
            ? <input type="date" value={f.birth} max={st.today} onChange={(e) => setF({ ...f, birth: e.target.value })} aria-label="Data de nascimento" />
            : <input inputMode="decimal" value={f.age} onChange={(e) => setF({ ...f, age: e.target.value })} placeholder="Idade em anos (ex.: 3 ou 0,5)" aria-label="Idade aproximada em anos" />}
        </div>
        <label className="fl">Peso em kg <small>(opcional)</small><input inputMode="decimal" value={f.weight} onChange={(e) => setF({ ...f, weight: e.target.value })} placeholder="Ex.: 12,5" /></label>
        <label className="fl">Observações<textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Jeitinho, manias, cuidados especiais…" rows={3} /></label>
        <div className="pal">
          <button className="btn" disabled={busy}>{busy ? "Salvando…" : pet ? "Salvar" : "Cadastrar"}</button>
          <button type="button" className="ghost" onClick={() => close()}>Cancelar</button>
          {pet && <button type="button" className="ghost danger" onClick={del} style={{ marginLeft: "auto" }}>Apagar pet</button>}
        </div>
      </form>
    </div>
  );
}

/* ---------------- Perfil do pet ---------------- */
function PetProfile({ st, pet, say, back, edit }: { st: PetStore; pet: Pet; say: Say; back: () => void; edit: () => void }) {
  const [tab, setTab] = useState<"rotina" | "saude" | "gastos">("rotina");
  const file = useRef<HTMLInputElement>(null);
  const [crop, setCrop] = useState<File | null>(null);
  async function openPhoto() {
    const x = pet.photo_url ? await urlToFile(pet.photo_url) : null;
    if (x) setCrop(x); else file.current?.click();
  }
  const sp = spend(st.data.txs.filter((t) => t.pet_id === pet.id), st.today.slice(0, 7), st.today);
  const lastW = st.data.health.filter((h) => h.pet_id === pet.id && h.kind === "peso" && h.weight != null).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
  const weight = lastW?.weight ?? pet.weight;
  return (
    <>
      <button className="link pet-back" onClick={back}><Icon n="left" /> Meus Pets</button>
      <div className="pet-head">
        <button className="pet-av big" onClick={openPhoto} aria-label={pet.photo_url ? t("Cortar, editar ou trocar a foto") : "Pôr foto"} title={pet.photo_url ? t("Cortar, editar ou trocar a foto") : "Pôr foto"}>
          {pet.photo_url ? <img src={pet.photo_url} alt={pet.name} /> : <Duo e={speciesEmoji(pet.species)} size="1em" />}
          <i><Icon n="image" /></i>
        </button>
        <input ref={file} type="file" accept="image/*" hidden onChange={async (e) => { const x = e.target.files?.[0]; e.target.value = ""; if (x) setCrop(x); }} />
        {crop && <CortarFoto src={crop} title={t("Foto de {n}").replace("{n}", pet.name)} onClose={() => setCrop(null)} onDone={async (f) => { await st.setPhoto(pet, f); setCrop(null); say("Foto nova!"); }} />}
        <div className="grow">
          <h2>{pet.name}</h2>
          <p>{[speciesLabel(pet), pet.breed, pet.sex === "macho" ? "Macho" : pet.sex === "femea" ? "Fêmea" : "", ageLabel(pet), weight ? `${String(weight).replace(".", ",")} kg` : ""].filter(Boolean).join(" · ")}</p>
          {pet.notes && <p className="pet-notes">{pet.notes}</p>}
        </div>
        <div className="pet-head-r">
          <span className="tag">{brl(sp.total)} no mês</span>
          <button className="ghost" onClick={edit}><Icon n="edit" /> Editar</button>
        </div>
      </div>
      <div className="pal subtabs" role="tablist" aria-label={`Abas de ${pet.name}`}>
        {([["rotina", "Rotina e lembretes"], ["saude", "Saúde"], ["gastos", "Gastos"]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={`chip ${tab === k ? "on" : ""}`} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {tab === "rotina" && <Rotinas st={st} pet={pet} say={say} />}
      {tab === "saude" && <Saude st={st} pet={pet} say={say} />}
      {tab === "gastos" && <Gastos st={st} say={say} pet={pet} />}
    </>
  );
}

/* ---------------- Rotinas ---------------- */
function Rotinas({ st, pet, say }: { st: PetStore; pet: Pet; say: Say }) {
  const mine = st.data.routines.filter((r) => r.pet_id === pet.id);
  const [form, setForm] = useState<Routine | "new" | null>(null);
  const today = useMemo(() => agenda(mine, st.data.logs, st.today, st.today), [mine, st.data.logs, st.today]);
  const hist = st.data.logs.filter((l) => l.pet_id === pet.id && l.status !== "snoozed").slice(0, 15);
  const rName = (id: string) => mine.find((r) => r.id === id)?.title ?? "Cuidado";
  return (
    <div className="pet-grid">
      <div className="box">
        <div className="bh"><h3>Hoje</h3></div>
        {today.length ? <SlotList slots={today} st={st} pets={[pet]} say={say} /> : <p className="empty sm">Nada para hoje.</p>}
      </div>
      <div className="box">
        <div className="bh"><h3>Rotina de {pet.name}</h3><button className="btn sm" onClick={() => setForm("new")}><Icon n="plus" /> Novo cuidado</button></div>
        {mine.length === 0 && (
          <div>
            <p className="empty sm">A rotina é opcional. Comece com o que faz sentido para {pet.name}:</p>
            <div className="pet-chips">{CARE.slice(0, 6).map(([k, l, em]) => <button key={k} className="chip" onClick={() => setForm({ ...blankRoutine(pet.id, st.today), category: k, title: careOf(k)[3] })}><Duo e={em} size={16} /> {l}</button>)}</div>
          </div>
        )}
        <ul className="pet-rl">
          {mine.map((r) => {
            const nx = nextOccurrence(r);
            return (
              <li key={r.id} className={r.active ? "" : "off"}>
                <span className="pet-e"><Duo e={careOf(r.category)[2]} box size={20} /></span>
                <span className="grow"><strong>{r.title}</strong><small>{repeatLabel(r)}{!r.active ? " · pausado" : nx ? ` · próxima: ${fmtDay(ymdBr(nx), st.today)} ${hm(nx)}` : ""}</small>{r.notes && <small>{r.notes}</small>}</span>
                <button className={`chip ${r.notify ? "on" : ""}`} aria-pressed={r.notify} title="Avisar no celular" onClick={() => st.update("pet_routines", r.id, { notify: !r.notify })}><Duo e={r.notify ? "🔔" : "🔕"} size={18} /></button>
                <button className="link" onClick={() => setForm(r)}>editar</button>
              </li>
            );
          })}
        </ul>
      </div>
      {hist.length > 0 && (
        <div className="box">
          <h3>Histórico</h3>
          <ul className="pet-ul">{hist.map((l) => <li key={l.id}><span>{l.status === "done" ? "✓" : "–"} {rName(l.routine_id)}</span><small>{fmtDay(ymdBr(new Date(l.due_at)), st.today)} {hm(new Date(l.due_at))}{l.status === "skipped" ? " · pulado" : ""}</small></li>)}</ul>
        </div>
      )}
      {form && <RoutineForm st={st} pet={pet} r={form === "new" ? blankRoutine(pet.id, st.today) : form} isNew={form === "new" || !("created_at" in form) || !form.created_at} say={say} close={() => setForm(null)} />}
    </div>
  );
}
const ymdBr = (d: Date) => new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 10);
const blankRoutine = (pet_id: string, today: string): Routine => ({
  id: "", pet_id, category: "alimentacao", title: "Refeição", start_date: today, times: ["08:00"], repeat: "daily",
  weekdays: [], every_days: null, notify: true, active: true, notes: null, created_at: "",
});

function RoutineForm({ st, pet, r, isNew, say, close }: { st: PetStore; pet: Pet; r: Routine; isNew: boolean; say: Say; close: () => void }) {
  const [f, setF] = useState({ ...r, times: r.times.length ? r.times : ["09:00"], every: String(r.every_days ?? 2), notes: r.notes ?? "" });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const times = cleanTimes(f.times);
    if (!f.title.trim()) { say("Dê um nome para o cuidado."); return; }
    if (!times.length) { say("Escolha pelo menos um horário."); return; }
    const row = {
      pet_id: pet.id, category: f.category, title: f.title.trim().slice(0, 80), start_date: f.start_date, times, repeat: f.repeat,
      weekdays: f.repeat === "weekly" ? (f.weekdays.length ? f.weekdays : [new Date(f.start_date + "T12:00").getDay()]) : [],
      every_days: f.repeat === "every" ? Math.max(1, Math.min(365, Number(f.every) || 1)) : null,
      notify: f.notify, active: f.active, notes: f.notes.trim() || null,
    };
    const ok = isNew ? !!(await st.create("pet_routines", row)) : await st.update("pet_routines", r.id, row);
    if (ok) { say(isNew ? `Cuidado criado${row.notify ? ". O celular avisa na hora" : ""}` : "Salvo!"); close(); }
  }
  return (
    <div className="modal" onClick={close}>
      <form className="pet-form" onClick={(e) => e.stopPropagation()} onSubmit={save} aria-label="Cuidado">
        <div className="bh"><h3>{isNew ? `Novo cuidado · ${pet.name}` : "Editar cuidado"}</h3><button type="button" className="ghost ico" onClick={close} aria-label="Fechar"><Icon n="x" /></button></div>
        <div className="fl"><span>Tipo</span>
          <div className="pet-chips">{CARE.map(([k, l, em, t]) => <button type="button" key={k} className={`chip ${f.category === k ? "on" : ""}`} aria-pressed={f.category === k}
            onClick={() => setF({ ...f, category: k, title: !f.title.trim() || CARE.some((c) => c[3] === f.title) ? t : f.title })}><Duo e={em} size={16} /> {l}</button>)}</div>
        </div>
        <label className="fl">Nome do cuidado<input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Ex.: Ração seca" required /></label>
        <div className="fl"><span>Horários</span>
          <div className="pet-times">
            {f.times.map((t, i) => (
              <span key={i} className="pet-time">
                <input type="time" value={t} onChange={(e) => setF({ ...f, times: f.times.map((x, j) => (j === i ? e.target.value : x)) })} aria-label={`Horário ${i + 1}`} />
                {f.times.length > 1 && <button type="button" className="ghost ico" onClick={() => setF({ ...f, times: f.times.filter((_, j) => j !== i) })} aria-label="Tirar horário"><Icon n="x" /></button>}
              </span>
            ))}
            {f.times.length < 8 && <button type="button" className="chip" onClick={() => setF({ ...f, times: [...f.times, f.times.length ? "20:00" : "09:00"] })}><Icon n="plus" /> outro horário</button>}
          </div>
        </div>
        <div className="pet-2">
          <label className="fl">Repetir
            <select value={f.repeat} onChange={(e) => setF({ ...f, repeat: e.target.value as RepeatKind })}>{REPEAT.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </label>
          <label className="fl">{f.repeat === "once" ? "Dia" : "Começa em"}<input type="date" value={f.start_date} onChange={(e) => setF({ ...f, start_date: e.target.value || st.today })} /></label>
        </div>
        {f.repeat === "weekly" && (
          <div className="fl"><span>Dias da semana</span>
            <div className="pet-chips">{WEEK.map((w, i) => <button type="button" key={w} className={`chip ${f.weekdays.includes(i) ? "on" : ""}`} aria-pressed={f.weekdays.includes(i)}
              onClick={() => setF({ ...f, weekdays: f.weekdays.includes(i) ? f.weekdays.filter((x) => x !== i) : [...f.weekdays, i] })}>{w}</button>)}</div>
          </div>
        )}
        {f.repeat === "every" && <label className="fl">A cada quantos dias?<input type="number" min={1} max={365} value={f.every} onChange={(e) => setF({ ...f, every: e.target.value })} /></label>}
        <label className="fl">Observações <small>(opcional)</small><input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Ex.: 1 comprimido com a comida" /></label>
        <label className="pet-check"><input type="checkbox" checked={f.notify} onChange={(e) => setF({ ...f, notify: e.target.checked })} /> Avisar no celular na hora</label>
        {!isNew && <label className="pet-check"><input type="checkbox" checked={!f.active} onChange={(e) => setF({ ...f, active: !e.target.checked })} /> Pausar este cuidado</label>}
        <div className="pal">
          <button className="btn">{isNew ? "Criar" : "Salvar"}</button>
          <button type="button" className="ghost" onClick={close}>Cancelar</button>
          {!isNew && <button type="button" className="ghost danger" style={{ marginLeft: "auto" }} onClick={async () => { if (window.confirm(`Apagar "${r.title}"? O histórico dele também some.`) && await st.remove("pet_routines", r.id)) { say("Cuidado apagado."); close(); } }}>Apagar</button>}
        </div>
      </form>
    </div>
  );
}

/* ---------------- Saúde ---------------- */
function Saude({ st, pet, say }: { st: PetStore; pet: Pet; say: Say }) {
  const recs = st.data.health.filter((h) => h.pet_id === pet.id);
  const [f, setF] = useState({ kind: "vacina", title: "", date: st.today, next: "", weight: "", notes: "" });
  const [vet, setVet] = useState({ name: pet.vet_name ?? "", phone: pet.vet_phone ?? "" });
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const weights = recs.filter((h) => h.kind === "peso" && h.weight != null);
  const allergies = recs.filter((h) => h.kind === "alergia");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const title = f.title.trim() || (f.kind === "peso" ? `${f.weight} kg` : healthOf(f.kind)[1]);
    const weight = f.kind === "peso" ? parseMoney(f.weight) || null : null;
    if (f.kind === "peso" && !weight) { say("Qual o peso?"); return; }
    const c = await st.create("pet_health", { pet_id: pet.id, kind: f.kind, title: title.slice(0, 120), date: f.date || null, next_date: f.next || null, weight, notes: f.notes.trim() || null });
    if (!c) return;
    if (weight) await st.update("pets", pet.id, { weight });
    say("Registrado na carteira de saúde.");
    setF({ kind: f.kind, title: "", date: st.today, next: "", weight: "", notes: "" }); setAdding(false); setOpen(c.id);
  }
  const art = pet.sex === "femea" ? "da" : pet.sex === "macho" ? "do" : "de";

  return (
    <div className="pet-grid">
      <div className="box">
        <div className="bh"><h3>Carteira de saúde</h3><button className="btn sm" onClick={() => setAdding(!adding)}><Icon n="plus" /> Registrar</button></div>
        <p>Vacinas, consultas, remédios, exames e peso. Dá para anexar foto ou PDF da carteira de vacinação, receitas e exames.</p>
        {adding && (
          <form className="pet-hf" onSubmit={add}>
            <div className="pet-chips">{HEALTH.map(([k, l, em]) => <button type="button" key={k} className={`chip ${f.kind === k ? "on" : ""}`} aria-pressed={f.kind === k} onClick={() => setF({ ...f, kind: k })}><Duo e={em} size={16} /> {l}</button>)}</div>
            {f.kind === "peso"
              ? <label className="fl">Peso em kg<input inputMode="decimal" value={f.weight} onChange={(e) => setF({ ...f, weight: e.target.value })} placeholder="Ex.: 12,5" autoFocus /></label>
              : <label className="fl">{f.kind === "vacina" ? "Qual vacina?" : f.kind === "medicamento" ? "Qual remédio?" : f.kind === "alergia" ? "Alergia a quê?" : "Descrição"}
                <input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder={f.kind === "vacina" ? "Ex.: V10, Antirrábica" : f.kind === "medicamento" ? "Ex.: Antibiótico (como o veterinário receitou)" : ""} autoFocus /></label>}
            <div className="pet-2">
              <label className="fl">Data<input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
              {["vacina", "consulta", "vermifugo", "antipulgas", "exame", "medicamento"].includes(f.kind) && <label className="fl">Próxima dose / retorno <small>(opcional)</small><input type="date" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} /></label>}
            </div>
            <label className="fl">Observações <small>(opcional)</small><input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder={f.kind === "medicamento" ? "Dose e horários que o veterinário passou" : ""} /></label>
            <div className="pal"><button className="btn">Salvar</button><button type="button" className="ghost" onClick={() => setAdding(false)}>Cancelar</button></div>
          </form>
        )}
        {recs.length === 0 && !adding && <p className="empty sm">Nada registrado ainda.</p>}
        <ul className="pet-rl">
          {recs.map((h) => (
            <li key={h.id} className="col">
              <div className="pet-rrow">
                <span className="pet-e"><Duo e={healthOf(h.kind)[2]} box size={20} /></span>
                <span className="grow"><strong>{h.title}</strong><small>{healthOf(h.kind)[1]}{h.date ? ` · ${br(h.date)}` : ""}{h.next_date ? ` · próxima: ${br(h.next_date)}` : ""}</small>{h.notes && <small>{h.notes}</small>}</span>
                <button className="link" onClick={() => setOpen(open === h.id ? null : h.id)}>{open === h.id ? "fechar" : "abrir"}</button>
              </div>
              {open === h.id && (
                <div className="pet-hd">
                  <Anexos table="pet_health" id={h.id} say={say} label="Documentos" docs hint="Anexe a foto da carteira de vacinação, a receita ou o exame (imagem ou PDF)." />
                  <div className="pal">
                    {h.next_date && h.next_date >= st.today && <button className="chip" onClick={async () => { if (await st.remindOn(`${h.title} ${art} ${pet.name}`, h.next_date!)) say(`Lembrete criado em Compromissos para ${br(h.next_date)} às 9h.`); }}><Duo e="🔔" size={16} /> Lembrar da próxima ({br(h.next_date)})</button>}
                    <button className="ghost danger" onClick={async () => { if (window.confirm(`Apagar "${h.title}"? Os documentos anexados também somem.`) && await st.remove("pet_health", h.id)) say("Registro apagado."); }}>Apagar</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div className="pet-side">
        <div className="box">
          <h3>Veterinário</h3>
          <form className="pet-hf" onSubmit={async (e) => { e.preventDefault(); if (await st.update("pets", pet.id, { vet_name: vet.name.trim() || null, vet_phone: vet.phone.trim() || null })) say("Contato salvo."); }}>
            <input value={vet.name} onChange={(e) => setVet({ ...vet, name: e.target.value })} placeholder="Nome do veterinário ou clínica" aria-label="Nome do veterinário" />
            <input value={vet.phone} inputMode="tel" onChange={(e) => setVet({ ...vet, phone: e.target.value })} placeholder="Telefone ou WhatsApp" aria-label="Telefone do veterinário" />
            <div className="pal">
              <button className="chip">Salvar</button>
              {pet.vet_phone && <a className="chip" href={`tel:${pet.vet_phone.replace(/[^\d+]/g, "")}`}>Ligar</a>}
            </div>
          </form>
        </div>
        {allergies.length > 0 && <div className="box pet-alert"><h3 className="duo-h"><Duo e="⚠️" /> Alergias</h3><p>{allergies.map((a) => a.title).join(", ")}</p></div>}
        <div className="box">
          <h3>Peso</h3>
          {weights.length === 0 ? <p className="empty sm">Registre o peso de vez em quando para acompanhar.</p> : (
            <ul className="pet-ul">{weights.slice(0, 8).map((w) => <li key={w.id}><span>{String(w.weight).replace(".", ",")} kg</span><small>{br(w.date)}</small></li>)}</ul>
          )}
        </div>
        <p className="pet-disc">O Meus Pets guarda o que o veterinário passou. Ele não indica remédio, dose nem diagnóstico.</p>
      </div>
    </div>
  );
}

/* ---------------- Gastos ---------------- */
function Gastos({ st, say, pet }: { st: PetStore; say: Say; pet?: Pet }) {
  const { pets, txs, rec } = st.data;
  const mine = pet ? txs.filter((t) => t.pet_id === pet.id) : txs;
  const myRec = pet ? rec.filter((r) => r.pet_id === pet.id) : rec;
  const ym = st.today.slice(0, 7);
  const sp = spend(mine, ym, st.today);
  const fc = monthlyForecast(myRec);
  const [f, setF] = useState({ pet: pet?.id ?? (pets.length === 1 ? pets[0].id : ""), cat: "alimentacao", amount: "", date: st.today, desc: "", monthly: false, lasts: "" });
  const [busy, setBusy] = useState(false);
  const petName = (id: string | null) => (id ? pets.find((p) => p.id === id)?.name ?? "Pet apagado" : "Todos os pets");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const amount = parseMoney(f.amount);
    if (!amount) { say("Qual foi o valor?"); return; }
    const p = pets.find((x) => x.id === f.pet) ?? null;
    setBusy(true);
    const tx = await st.addExpense({ pet: p, cat: f.cat, amount, date: f.date || st.today, description: f.desc, monthly: f.monthly });
    // "Dura 30 dias": lembrete de repor 3 dias antes de acabar.
    const days = Math.round(parseMoney(f.lasts) ?? 0);
    if (tx && days > 0 && p) {
      const when = addDays(f.date || st.today, Math.max(1, days - 3));
      await st.create("pet_routines", { pet_id: p.id, category: f.cat === "alimentacao" ? "alimentacao" : "outro", title: `Repor: ${(f.desc.trim() || costLabel(f.cat)).slice(0, 60)}`, start_date: when, times: ["09:00"], repeat: "once", notify: true });
    }
    setBusy(false);
    if (!tx) return;
    say(`Gasto de ${brl(amount)} salvo em Finanças${f.monthly ? " e na previsão do mês" : ""}${days > 0 && p ? `. Lembrete de repor criado` : ""}.`);
    setF({ ...f, amount: "", desc: "", monthly: false, lasts: "" });
  }

  return (
    <div className="pet-grid">
      <div className="box">
        <h3>Registrar gasto</h3>
        <p>Vai direto para Finanças, na categoria Pets, ligado ao animal. Nada de lançar duas vezes.</p>
        <form className="pet-hf" onSubmit={add}>
          {!pet && pets.length > 0 && (
            <div className="pet-chips">
              {pets.map((p) => <button type="button" key={p.id} className={`chip ${f.pet === p.id ? "on" : ""}`} aria-pressed={f.pet === p.id} onClick={() => setF({ ...f, pet: p.id })}><Duo e={speciesEmoji(p.species)} size={16} /> {p.name}</button>)}
              {pets.length > 1 && <button type="button" className={`chip ${f.pet === "" ? "on" : ""}`} aria-pressed={f.pet === ""} onClick={() => setF({ ...f, pet: "" })}>Todos</button>}
            </div>
          )}
          <div className="pet-chips">{PET_COSTS.map(([k, l]) => <button type="button" key={k} className={`chip ${f.cat === k ? "on" : ""}`} aria-pressed={f.cat === k} onClick={() => setF({ ...f, cat: k })}>{l}</button>)}</div>
          <div className="pet-2">
            <label className="fl">Valor<Dinheiro value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} placeholder="R$ 0,00" /></label>
            <label className="fl">Data<input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
          </div>
          <label className="fl">Descrição <small>(opcional)</small><input value={f.desc} onChange={(e) => setF({ ...f, desc: e.target.value })} placeholder={f.cat === "alimentacao" ? "Ex.: Ração 15 kg" : costLabel(f.cat)} /></label>
          <label className="pet-check"><input type="checkbox" checked={f.monthly} onChange={(e) => setF({ ...f, monthly: e.target.checked })} /> Repete todo mês (entra na previsão das Finanças)</label>
          {f.pet && <label className="fl">Dura quantos dias? <small>(opcional, para lembrar de repor)</small><input inputMode="numeric" value={f.lasts} onChange={(e) => setF({ ...f, lasts: e.target.value })} placeholder="Ex.: 30" /></label>}
          <button className="btn" disabled={busy}>{busy ? "Salvando…" : "Salvar gasto"}</button>
        </form>
      </div>
      <div className="pet-side">
        <div className="box">
          <h3>Este mês</h3>
          <strong className="pet-big">{brl(sp.total)}</strong>
          {sp.byCat.length > 0 && <ul className="pet-ul">{sp.byCat.map(([k, v]) => <li key={k}><span>{costLabel(k)}</span><small>{brl(v)}</small></li>)}</ul>}
          {!pet && sp.byPet.length > 1 && <><h4>Por pet</h4><ul className="pet-ul">{sp.byPet.map(([id, v]) => <li key={id}><span>{petName(id || null)}</span><small>{brl(v)}</small></li>)}</ul></>}
        </div>
        <div className="box">
          <h3>Previsão todo mês</h3>
          {myRec.length === 0 ? <p className="empty sm">Marque "Repete todo mês" num gasto (ração, plano de saúde…) para ele entrar no planejamento.</p> : (
            <>
              <strong className="pet-big">{brl(fc)}</strong>
              <ul className="pet-ul">{myRec.map((r) => <li key={r.id}><span>{r.name}<small>dia {r.day}{r.start_ym && r.start_ym > ym ? " · a partir do mês que vem" : ""}</small></span><span className="pet-r">{brl(r.amount)} <button className="link" onClick={() => { if (window.confirm(`Tirar "${r.name}" da previsão?`)) st.stopForecast(r.id); }}>tirar</button></span></li>)}</ul>
              <p className="pet-fc">Aparece em Finanças › Planejamento como conta fixa (previsto, ainda não pago).</p>
            </>
          )}
        </div>
      </div>
      <div className="box pet-wide">
        <h3>Histórico de gastos</h3>
        {mine.length === 0 ? <p className="empty sm">Nenhum gasto ainda.</p> : (
          <ul className="pet-ul">{mine.slice(0, 40).map((t) => (
            <li key={t.id}><span>{t.description}<small>{br(t.date)} · {costLabel(t.pet_cat)}{!pet ? ` · ${petName(t.pet_id)}` : ""}</small></span>
              <span className="pet-r">{brl(t.amount)} <button className="link" onClick={() => { if (window.confirm(`Apagar o gasto "${t.description}"? Ele sai das Finanças também.`)) st.removeExpense(t.id); }}>apagar</button></span></li>
          ))}</ul>
        )}
      </div>
    </div>
  );
}

/** Cartãozinho "Cuidados dos pets hoje" para a Agenda (Compromissos). Some se não houver pets. */
export function PetsToday({ say }: { say: Say }) {
  const st = usePets(say);
  const slots = useMemo(() => agenda(st.data.routines, st.data.logs, st.today, st.today), [st.data.routines, st.data.logs, st.today]);
  if (st.loading || st.missing || !st.data.pets.length || !slots.length) return null;
  return (
    <div className="box pet-agenda">
      <div className="bh"><h3 className="duo-h"><Duo e="🐾" /> {t("Cuidados dos pets hoje")}</h3><a className="link" href="#pets">{t("abrir Meus Pets")}</a></div>
      <SlotList slots={slots} st={st} pets={st.data.pets} showPet say={say} />
    </div>
  );
}
