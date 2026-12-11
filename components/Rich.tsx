"use client";

/** Mostra a resposta: títulos (##), listas (- ou 1.) e **negrito**. */
export default function Rich({ text }: { text: string }) {
  const out: React.ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => {
    if (!list) return;
    const L = list.ordered ? "ol" : "ul";
    out.push(<L key={out.length}>{list.items.map((x, i) => <li key={i}>{inline(x)}</li>)}</L>);
    list = null;
  };
  for (const raw of text.split("\n")) {
    const l = raw.trimEnd();
    const bullet = l.match(/^\s*[-*•]\s+(.*)/); const num = l.match(/^\s*\d+[.)]\s+(.*)/);
    if (bullet || num) {
      const ordered = !!num;
      if (!list || list.ordered !== ordered) { flush(); list = { ordered, items: [] }; }
      list.items.push((bullet ?? num)![1]); continue;
    }
    flush();
    if (!l.trim()) continue;
    const h = l.match(/^#{1,4}\s+(.*)/);
    if (h) out.push(<h4 key={out.length}>{inline(h[1])}</h4>);
    else if (/^-{3,}$/.test(l.trim())) continue;
    else out.push(<p key={out.length}>{inline(l)}</p>);
  }
  flush();
  return <div className="ag-rich">{out}</div>;
}
function inline(txt: string): React.ReactNode[] {
  return txt.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(https:\/\/[^)\s]+\))/).map((s, i) => {
    if (s.startsWith("**") && s.endsWith("**")) return <b key={i}>{inline(s.slice(2, -2))}</b>;
    const l = s.match(/^\[([^\]]+)\]\((https:\/\/[^)\s]+)\)$/);
    if (l) return <a key={i} href={l[2]} target="_blank" rel="noopener noreferrer">{l[1]}</a>;
    return s.replace(/\*([^*]+)\*/g, "$1");
  });
}
