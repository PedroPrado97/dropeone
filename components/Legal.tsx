import { UPDATED, type Section } from "@/lib/legal";

/** Página de texto legal (Termos ou Privacidade), simples e fácil de ler. */
export default function Legal({ title, sections, other }: { title: string; sections: Section[]; other: [string, string] }) {
  return (
    <main className="legal">
      <a className="brand" href="/" style={{ textDecoration: "none", color: "inherit" }}>
        <img src="/droppex-icon.png" alt="" width={34} height={34} />
        <span>Drope One</span>
      </a>
      <h1>{title}</h1>
      <p className="date">Última atualização: {UPDATED}</p>
      {sections.map((s) => (
        <section key={s.h}>
          <h2>{s.h}</h2>
          {s.p.map((x, i) => Array.isArray(x)
            ? <ul key={i}>{x.map((li) => <li key={li}>{li}</li>)}</ul>
            : <p key={i}>{x}</p>)}
        </section>
      ))}
      <p className="legal-foot"><a href={other[0]}>{other[1]}</a> · <a href="/">Voltar ao Drope One</a></p>
    </main>
  );
}
