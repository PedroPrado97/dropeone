"use client";
import { locale, t } from "./i18n";

/**
 * Turns a plan written by a Drope agent (Travel, Fit, Class) into a clean A4 PDF:
 * day titles and times in bold, "ver no mapa" links that really open, page numbers.
 * jsPDF only loads when someone asks for a PDF, so the site stays light.
 */
export type PdfInfo = { agent: string; title: string; text: string };

type Run = { text: string; bold?: boolean; url?: string };
type Block =
  | { kind: "h"; runs: Run[] }
  | { kind: "p"; runs: Run[] }
  | { kind: "li"; runs: Run[]; mark: string; sub?: boolean }
  | { kind: "hr" };

const GREEN: [number, number, number] = [59, 144, 63];
const DEEP: [number, number, number] = [18, 49, 44];
const INK: [number, number, number] = [10, 15, 13];
const MUTE: [number, number, number] = [91, 102, 96];

/** The built-in PDF font only knows Latin letters: emojis go, typographic marks stay. */
export function clean(s: string) {
  return s
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}]/gu, "")
    .replace(/[→⇒➜]/g, "->").replace(/[✓✔]/g, "v")
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF—–•“”‘’…€]/g, "")
    .replace(/ {2,}/g, " ");
}

/** **negrito**, [texto](https://…) and bare https:// links. */
export function runs(txt: string, bold = false): Run[] {
  const out: Run[] = [];
  for (const s of txt.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|https?:\/\/\S+)/)) {
    if (!s) continue;
    if (s.startsWith("**") && s.endsWith("**") && s.length > 4) { out.push(...runs(s.slice(2, -2), true)); continue; }
    const l = s.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
    if (l) { out.push({ text: clean(l[1]).trim() || "link", bold, url: l[2] }); continue; }
    if (/^https?:\/\//.test(s)) { out.push({ text: t("abrir link"), bold, url: s.replace(/[.,;)]+$/, "") }); continue; }
    const plain = clean(s.replace(/\*([^*]+)\*/g, "$1").replace(/`/g, ""));
    if (plain) out.push({ text: plain, bold });
  }
  return out;
}

/** Reads the agent's markdown into blocks. */
export function parse(text: string): Block[] {
  const out: Block[] = [];
  for (const raw of text.split("\n")) {
    const l = raw.trimEnd();
    if (!l.trim()) continue;
    if (/^\s*-{3,}\s*$/.test(l) || /^\s*\*{3,}\s*$/.test(l)) { out.push({ kind: "hr" }); continue; }
    const h = l.match(/^\s*#{1,6}\s+(.*)/);
    if (h) { out.push({ kind: "h", runs: runs(h[1].replace(/\*\*/g, ""), true) }); continue; }
    const b = l.match(/^(\s*)[-*•]\s+(.*)/);
    if (b) { out.push({ kind: "li", runs: runs(b[2]), mark: b[1].length >= 2 ? "–" : "•", sub: b[1].length >= 2 }); continue; }
    const n = l.match(/^\s*(\d+)[.)]\s+(.*)/);
    if (n) { out.push({ kind: "li", runs: runs(n[2]), mark: `${n[1]}.` }); continue; }
    out.push({ kind: "p", runs: runs(l) });
  }
  return out;
}

/** Builds the PDF and gives back the file (to download or to attach to a note). */
export async function roteiroPdf(info: PdfInfo): Promise<File> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  const M = 50, BOTTOM = H - 56;
  let y = 0;

  // Header band.
  doc.setFont("helvetica", "bold"); doc.setFontSize(20);
  let title = doc.splitTextToSize(clean(info.title).trim() || info.agent, W - 2 * M) as string[];
  if (title.length > 2) { title = title.slice(0, 2); title[1] = title[1].replace(/\s*\S*$/, "") + "…"; }
  const band = 92 + (title.length - 1) * 24;
  doc.setFillColor(...DEEP); doc.rect(0, 0, W, band, "F");
  doc.setFillColor(...GREEN); doc.rect(0, band, W, 4, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(11);
  doc.text(clean(`DROPE ONE  ·  ${info.agent}`).toUpperCase(), M, 34, { charSpace: 0.6 });
  doc.setFontSize(20);
  title.forEach((l, i) => doc.text(l, M, 64 + i * 24));
  doc.setFont("helvetica", "normal"); doc.setFontSize(9.5);
  doc.setTextColor(200, 225, 205);
  doc.text(clean(t("Criado em {d}", { d: new Date().toLocaleDateString(locale(), { day: "numeric", month: "long", year: "numeric" }) })), M, band - 10);
  y = band + 32;

  const newPage = () => { doc.addPage(); y = 60; };
  const need = (h: number) => { if (y + h > BOTTOM) newPage(); };

  /** Writes words left to right, wrapping, with bold and clickable links. */
  function flow(rs: Run[], x0: number, size: number, lh: number, color: [number, number, number]) {
    const maxX = W - M;
    let x = x0;
    let gap: { x: number; w: number; url: string } | null = null;
    doc.setFontSize(size);
    need(lh);
    for (const r of rs) {
      doc.setFont("helvetica", r.bold ? "bold" : "normal");
      const words = r.text.split(/(\s+)/).filter((w) => w !== "");
      for (let w of words) {
        const space = /^\s+$/.test(w);
        if (space) {
          if (x > x0) {
            const sw = doc.getTextWidth(" ");
            // Links like "ver no mapa": one continuous underline (drawn only if the next word stays on this line).
            gap = r.url ? { x, w: sw, url: r.url } : null;
            x += sw;
          }
          continue;
        }
        let wd = doc.getTextWidth(w);
        if (x + wd > maxX && x > x0) { y += lh; need(lh); x = x0; gap = null; }
        if (gap && gap.url === r.url) { doc.setDrawColor(...GREEN); doc.setLineWidth(0.6); doc.line(gap.x, y + 1.8, gap.x + gap.w, y + 1.8); doc.link(gap.x, y - size * 0.8, gap.w, size, { url: gap.url }); }
        gap = null;
        // A single word longer than the line: cut it.
        while (wd > maxX - x0) {
          let k = w.length; while (k > 1 && doc.getTextWidth(w.slice(0, k)) > maxX - x) k--;
          put(w.slice(0, k), x, r, color); w = w.slice(k); y += lh; need(lh); x = x0; wd = doc.getTextWidth(w);
        }
        put(w, x, r, color);
        x += wd;
      }
    }
    y += lh;
  }
  function put(w: string, x: number, r: Run, color: [number, number, number]) {
    const wd = doc.getTextWidth(w);
    if (r.url) {
      doc.setTextColor(...GREEN);
      doc.text(w, x, y);
      doc.setDrawColor(...GREEN); doc.setLineWidth(0.6); doc.line(x, y + 1.8, x + wd, y + 1.8);
      doc.link(x, y - doc.getFontSize() * 0.8, wd, doc.getFontSize(), { url: r.url });
    } else {
      doc.setTextColor(...color);
      doc.text(w, x, y);
    }
  }

  const blocks = parse(info.text);
  blocks.forEach((b, i) => {
    if (b.kind === "hr") { need(16); doc.setDrawColor(225, 230, 226); doc.setLineWidth(0.8); doc.line(M, y - 4, W - M, y - 4); y += 10; return; }
    if (b.kind === "h") {
      // Keep a day title with at least two lines after it.
      if (i > 0) y += 10;
      need(56);
      doc.setFillColor(...GREEN); doc.roundedRect(M, y - 12, 4, 16, 2, 2, "F");
      flow(b.runs, M + 12, 13.5, 18, DEEP);
      y += 4;
      return;
    }
    if (b.kind === "li") {
      need(15);
      doc.setFont("helvetica", "bold"); doc.setFontSize(10.5); doc.setTextColor(...GREEN);
      const ind = b.sub ? 18 : 0;
      doc.text(b.mark, M + 6 + ind, y);
      flow(b.runs, M + 22 + ind, 10.5, 15, INK);
      y += 3;
      return;
    }
    flow(b.runs, M, 10.5, 15, INK);
    y += 5;
  });

  // Footer on every page.
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(230, 234, 231); doc.setLineWidth(0.6); doc.line(M, H - 36, W - M, H - 36);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...MUTE);
    doc.text(clean(`Drope One  ·  ${t("Sua vida organizada.")}`), M, H - 22);
    doc.text(clean(t("Página {p} de {n}", { p, n: pages })), W - M, H - 22, { align: "right" });
  }

  // Plain letters in the file name: some browsers rename "Vitória.pdf" to "download".
  const base = clean(`${info.agent} - ${info.title}`).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[—–]/g, "-").replace(/[^\x20-\x7E]/g, "").replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, " ").trim().slice(0, 80) || "roteiro";
  return new File([doc.output("blob")], `${base}.pdf`, { type: "application/pdf" });
}

/** Saves the PDF on the phone or computer. */
export function baixar(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url; a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
