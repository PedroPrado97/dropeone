import { legal, legalLang, OWNER, ownerAddress, type Section } from "@/lib/legal";
import { faq, FAQ_TITLE } from "@/lib/legaltext/faq";

const LANGS = [["pt", "Português"], ["en", "English"], ["es", "Español"]] as const;
type Kind = "terms" | "privacy" | "refund" | "faq";
const PATH: Record<Kind, string> = { terms: "/termos", privacy: "/privacidade", refund: "/reembolso", faq: "/perguntas" };

/** Página de texto legal (Termos, Privacidade ou Reembolso), simples e fácil de ler, em PT/EN/ES (?lang=en|es). */
export default function Legal({ kind, lang }: { kind: Kind; lang?: string }) {
  const l = legalLang(lang);
  const pack = legal(l);
  const sections: Section[] = kind === "faq" ? faq(l) : pack[kind]();
  const title = (k: Kind) => (k === "faq" ? FAQ_TITLE[l] : pack.titles[k]);
  const q = l === "pt" ? "" : `?lang=${l}`;
  const others = (Object.keys(PATH) as Kind[]).filter((k) => k !== kind);
  return (
    <main className="legal" lang={l === "pt" ? "pt-BR" : l}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <a className="brand" href="/" style={{ textDecoration: "none", color: "inherit" }}>
          <img src="/droppex-icon.png" alt="" width={34} height={34} />
          <span>Drope One</span>
        </a>
        <nav aria-label="Idioma" className="legal-langs">
          {LANGS.map(([id, label]) => id === l
            ? <b key={id}>{label}</b>
            : <a key={id} href={`${PATH[kind]}${id === "pt" ? "" : `?lang=${id}`}`} hrefLang={id}>{label}</a>)}
        </nav>
      </div>
      <h1>{title(kind)}</h1>
      <p className="date">{pack.titles.updated}: {pack.updated}</p>
      {kind === "refund" && (
        <p><a className="btn" href={`${OWNER.whatsappUrl}?text=${encodeURIComponent(l === "en" ? "Hi! I want to cancel my Drope One purchase and get a refund. My account email is: " : l === "es" ? "¡Hola! Quiero desistir de mi compra de Drope One y pedir el reembolso. El correo de mi cuenta es: " : "Olá! Quero desistir da compra do Drope One e pedir o reembolso. O e-mail da minha conta é: ")}`} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", justifyContent: "center", lineHeight: 1.2, padding: "14px 24px", color: "#fff" }}>{pack.titles.askRefund}</a></p>
      )}
      {sections.map((s) => kind === "faq" ? (
        <details key={s.h} className="faq-item">
          <summary>{s.h}</summary>
          {s.p.map((x, i) => Array.isArray(x)
            ? <ul key={i}>{x.map((li) => <li key={li}>{li}</li>)}</ul>
            : <p key={i}>{x}</p>)}
        </details>
      ) : (
        <section key={s.h}>
          <h2>{s.h}</h2>
          {s.p.map((x, i) => Array.isArray(x)
            ? <ul key={i}>{x.map((li) => <li key={li}>{li}</li>)}</ul>
            : <p key={i}>{x}</p>)}
        </section>
      ))}
      <section className="legal-company">
        <h2>{pack.titles.company}</h2>
        <p>
          <b>{OWNER.name}</b> · {OWNER.legalName}<br />CNPJ {OWNER.cnpj}<br />
          {ownerAddress()}{l === "pt" ? "" : ", Brasil"}<br />
          <a href={`mailto:${OWNER.email}`}>{OWNER.email}</a> · <a href={OWNER.whatsappUrl} target="_blank" rel="noopener noreferrer">WhatsApp {l === "pt" ? "" : "+55 "}{OWNER.whatsapp}</a>
        </p>
      </section>
      <p className="legal-foot">
        {others.map((k) => <span key={k}><a href={`${PATH[k]}${q}`}>{title(k)}</a> · </span>)}
        <a href="/">{pack.titles.back}</a>
      </p>
    </main>
  );
}
