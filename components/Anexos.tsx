"use client";
import { useEffect, useRef, useState } from "react";
import { locale, t as tr, tn } from "@/lib/i18n";
import { useAttachments, type Attachment, type OwnerTable } from "@/lib/attachments";
import Icon from "./Icon";

/**
 * Picture strip for one item: "Anexar imagem" button (opens the camera on phones),
 * drag and drop, paste with Ctrl+V, thumbnails, full-size view and delete.
 */
export default function Anexos({ table, id, say, label, hint, docs }: { table: OwnerTable; id: string; say: (m: string) => void; label?: string; hint?: string; docs?: boolean }) {
  const { items, busy, upload, remove } = useAttachments(table, id, say, docs);
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [view, setView] = useState<Attachment | null>(null);

  // Paste a screenshot straight in while this box is on screen.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/") || (docs && f.type === "application/pdf"));
      if (files.length) { e.preventDefault(); upload(files); }
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [upload, docs]);

  return (
    <div className={`anexos ${over ? "over" : ""}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); upload([...e.dataTransfer.files]); }}>
      <div className="anx-h">
        <span><Icon n="clip" /> {label ?? tr("Imagens")}{items.length > 0 && <small> · {items.length}</small>}</span>
        <button type="button" className="chip" onClick={() => input.current?.click()} disabled={busy}>
          <Icon n="image" /> {busy ? tr("Enviando…") : docs ? tr("Anexar foto ou PDF") : tr("Anexar imagem")}
        </button>
        <input ref={input} type="file" accept={docs ? "image/*,application/pdf" : "image/*"} multiple hidden
          onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; if (f.length) upload(f); }} />
      </div>
      {items.length === 0 && !busy
        ? <p className="anx-empty">{hint ?? tr("Arraste uma imagem aqui, cole com Ctrl+V ou toque em Anexar imagem.")}</p>
        : (
          <div className="anx-grid">
            {items.map((a) => (
              <figure key={a.id}>
                {a.mime === "application/pdf"
                  ? <a className="anx-th pdf" href={a.url} target="_blank" rel="noreferrer" title={a.name} aria-label={`Abrir ${a.name}`}><b>{tr("PDF")}</b><small>{a.name}</small></a>
                  : <button type="button" className="anx-th" onClick={() => setView(a)} aria-label={`Ver ${a.name}`}>
                    {a.url ? <img src={a.url} alt={a.name} loading="lazy" /> : <Icon n="image" />}
                  </button>}
                <button type="button" className="anx-x" onClick={() => { if (window.confirm(a.mime === "application/pdf" ? tr("Apagar este PDF?") : tr("Apagar esta imagem?"))) remove(a); }} aria-label={tr("Apagar {x}", { x: a.name })}><Icon n="x" /></button>
              </figure>
            ))}
            {busy && <figure><span className="anx-th load" aria-label={tr("Enviando")} /></figure>}
          </div>
        )}
      {view && (
        <div className="lightbox" onClick={() => setView(null)} role="dialog" aria-label={view.name}>
          <img src={view.url} alt={view.name} />
          <div className="lb-bar" onClick={(e) => e.stopPropagation()}>
            <span>{view.name}</span>
            <a className="chip" href={view.url} target="_blank" rel="noreferrer">{tr("Abrir original")}</a>
            <button className="chip" onClick={() => setView(null)}>{tr("Fechar")}</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Small "📎 2" badge. */
export function Clip({ n }: { n?: number }) {
  if (!n) return null;
  return <span className="clipn" title={`${n} ${n === 1 ? "imagem" : "imagens"}`}><Icon n="clip" />{n}</span>;
}
