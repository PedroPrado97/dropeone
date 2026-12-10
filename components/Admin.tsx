"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import AdminIA from "./AdminIA";
import { isUserLogin, isUsername, loginLabel, toLoginEmail } from "@/lib/login";

type Tester = { id: string; email: string; name: string; admin: boolean; active: boolean; created_at: string; last_sign_in_at: string | null; plan?: string | null; paid_until?: string | null };
type Body = { action: string; id?: string; email?: string; password?: string; name?: string };

// Fala com a função "admin-testers" no servidor do Supabase (onde fica a chave secreta).
async function call<T>(body: Body): Promise<T> {
  const { data, error } = await supabase.functions.invoke("admin-testers", { body });
  if (error) {
    let msg = error.message;
    try { msg = (await (error as { context?: Response }).context?.json())?.error ?? msg; } catch { /* mantém a mensagem */ }
    throw new Error(msg);
  }
  return data as T;
}

const newPassword = () => {
  const abc = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const n = crypto.getRandomValues(new Uint32Array(10));
  return Array.from(n, (x) => abc[x % abc.length]).join("");
};
const when = (s: string | null) => (s ? new Date(s).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }) : "nunca");

export default function Admin({ say }: { say: (m: string) => void }) {
  const [list, setList] = useState<Tester[] | null>(null);
  const [err, setErr] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState(newPassword);
  const [busy, setBusy] = useState("");
  const [done, setDone] = useState<{ name: string; email: string; pass: string } | null>(null);
  const [usage, setUsage] = useState<Record<string, number>>({});

  const load = useCallback(async () => {
    try { setList((await call<{ users: Tester[] }>({ action: "list" })).users); setErr(""); }
    catch (e) { setErr((e as Error).message); setList([]); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    const login = toLoginEmail(email);
    if (isUserLogin(login) && !isUsername(loginLabel(login))) {
      setErr("Usuário só pode ter letras sem acento, números, ponto, traço ou sublinhado (3 a 30)."); return;
    }
    setBusy("new");
    try {
      await call({ action: "create", name, email: login, password: pass });
      setDone({ name: name.trim(), email: login, pass });
      setName(""); setEmail(""); setPass(newPassword());
      say("Testador cadastrado"); load();
    } catch (e) { setErr((e as Error).message); }
    setBusy("");
  }

  async function act(t: Tester, action: "activate" | "deactivate" | "delete" | "password") {
    if (action === "delete" && !window.confirm(`Apagar a conta de ${t.name || loginLabel(t.email)}? Tudo o que a pessoa guardou some junto e não dá para desfazer.`)) return;
    const pw = action === "password" ? newPassword() : undefined;
    setBusy(t.id); setErr("");
    try {
      await call({ action, id: t.id, password: pw });
      if (pw) setDone({ name: t.name, email: t.email, pass: pw });
      say({ activate: "Acesso reativado", deactivate: "Acesso desativado", delete: "Conta apagada", password: "Senha nova criada" }[action]);
      load();
    } catch (e) { setErr((e as Error).message); }
    setBusy("");
  }

  const site = typeof window !== "undefined" ? window.location.origin : "";
  const recado = done ? `Oi, ${done.name.split(" ")[0]}! Seu acesso ao Drope One:\n${site}\n${isUserLogin(done.email) ? "Usuário" : "E-mail"}: ${loginLabel(done.email)}\nSenha: ${done.pass}` : "";
  const testers = (list ?? []).filter((u) => !u.admin);

  return (
    <section>
      <div className="top"><div><h2>Admin</h2><p>Só você vê esta aba. Cuide da inteligência artificial e cadastre quem vai testar o Drope One. Cada pessoa vê apenas os próprios dados.</p></div></div>
      <div className="grid" style={{ marginBottom: 12 }}><AdminIA say={say} onUsage={setUsage} /></div>
      <div className="grid">
        <form className="box" onSubmit={create}>
          <h3>Novo testador</h3><p>Use um nome de usuário ou o e-mail da pessoa. A conta já nasce pronta; depois é só mandar o recado com a senha.</p>
          <div style={{ display: "grid", gap: 8 }}>
            <input className="field" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome" aria-label="Nome" />
            <input className="field" required autoCapitalize="none" autoCorrect="off" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Usuário (ex.: carla) ou e-mail" aria-label="Usuário ou e-mail" />
            {email && !email.includes("@") && <small style={{ color: "var(--mute)", margin: "-2px 4px 0" }}>A pessoa vai entrar com o usuário <b>{loginLabel(toLoginEmail(email))}</b></small>}
            <div style={{ display: "flex", gap: 8 }}>
              <input className="field" required minLength={8} value={pass} onChange={(e) => setPass(e.target.value)} placeholder="Senha" aria-label="Senha" style={{ flex: 1 }} />
              <button type="button" className="chip" onClick={() => setPass(newPassword())}>Gerar outra</button>
            </div>
            <button className="btn" disabled={busy === "new"}>{busy === "new" ? "Cadastrando…" : "Cadastrar testador"}</button>
          </div>
        </form>
        {done && (
          <div className="box">
            <h3>Recado para {done.name.split(" ")[0] || loginLabel(done.email)}</h3><p>Copie e mande pelo WhatsApp. A senha só aparece agora.</p>
            <pre style={{ whiteSpace: "pre-wrap", font: "inherit", background: "var(--sf2)", borderRadius: 12, padding: 12, margin: "0 0 10px" }}>{recado}</pre>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn" onClick={() => navigator.clipboard.writeText(recado).then(() => say("Recado copiado"))}>Copiar recado</button>
              <button className="ghost" onClick={() => setDone(null)}>Fechar</button>
            </div>
          </div>
        )}
      </div>
      {err && <p className="err" role="alert" style={{ marginTop: 12 }}>{err}</p>}

      <h3 style={{ margin: "28px 0 10px" }}>Testadores {list && <span className="tag">{testers.length}</span>}</h3>
      {list === null ? <div className="empty">Carregando…</div> : testers.length === 0 ? (
        <div className="empty">Ninguém cadastrado ainda. Use o formulário acima.</div>
      ) : (
        <div className="list">
          {testers.map((t) => (
            <div key={t.id} className="row" style={t.active ? undefined : { opacity: 0.6 }}>
              <div className="grow">{t.name || loginLabel(t.email)} <span className={`tag ${t.active ? "ok" : ""}`}>{t.active ? "Ativo" : "Desativado"}</span>
                <small>{isUserLogin(t.email) ? "usuário " : ""}{loginLabel(t.email)} · criado em {when(t.created_at)} · último acesso: {when(t.last_sign_in_at)}{usage[t.id] ? ` · IA hoje: ${usage[t.id]}` : ""}{t.paid_until ? ` · plano ${t.plan ?? ""} até ${t.paid_until.split("-").reverse().join("/")}${t.paid_until < new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }) ? " (VENCIDO, acesso pausado)" : ""}` : " · testador (não vence)"}</small>
              </div>
              <button className="chip" disabled={busy === t.id} onClick={() => act(t, "password")}>Nova senha</button>
              <button className="chip" disabled={busy === t.id} onClick={() => act(t, t.active ? "deactivate" : "activate")}>{t.active ? "Desativar" : "Reativar"}</button>
              <button className="chip" disabled={busy === t.id} onClick={() => act(t, "delete")} style={{ color: "var(--warn)" }}>Apagar</button>
            </div>
          ))}
        </div>
      )}
      <p className="hint">Desativar bloqueia a entrada mas guarda os dados da pessoa. Apagar remove a conta e tudo o que ela guardou.</p>
    </section>
  );
}
