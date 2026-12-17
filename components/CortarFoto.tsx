"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { t } from "@/lib/i18n";
import Icon from "./Icon";

/** Editor de foto de perfil: corta sempre em quadrado (1:1), com zoom, arrastar,
 * girar, espelhar e filtros de cor. Devolve um JPEG quadrado pronto para enviar. */

type Fx = { b: number; c: number; s: number };
const PRESETS: [string, Fx][] = [
  ["Original", { b: 1, c: 1, s: 1 }],
  ["Vivo", { b: 1.04, c: 1.12, s: 1.35 }],
  ["Claro", { b: 1.14, c: 0.96, s: 1.05 }],
  ["Suave", { b: 1.05, c: 0.88, s: 0.85 }],
  ["Intenso", { b: 0.97, c: 1.25, s: 1.15 }],
  ["P&B", { b: 1.02, c: 1.12, s: 0 }],
];
const OUT = 900; // tamanho final em pixels (quadrado)
const ZMAX = 5;
const css = (f: Fx) => `brightness(${f.b}) contrast(${f.c}) saturate(${f.s})`;
const same = (a: Fx, b: Fx) => Math.abs(a.b - b.b) < 0.001 && Math.abs(a.c - b.c) < 0.001 && Math.abs(a.s - b.s) < 0.001;

/** Aplica nos pixels a mesma conta que o filtro CSS da prévia (o Safari não tem ctx.filter). */
function paint(ctx: CanvasRenderingContext2D, f: Fx) {
  if (same(f, PRESETS[0][1])) return;
  const img = ctx.getImageData(0, 0, OUT, OUT), d = img.data, s = f.s;
  const m = [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s, 0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s, 0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s];
  const lut = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    let v = Math.min(1, (i / 255) * f.b);
    v = Math.min(1, Math.max(0, (v - 0.5) * f.c + 0.5));
    lut[i] = v * 255;
  }
  for (let i = 0; i < d.length; i += 4) {
    const r = lut[d[i]], g = lut[d[i + 1]], b = lut[d[i + 2]];
    d[i] = m[0] * r + m[1] * g + m[2] * b;
    d[i + 1] = m[3] * r + m[4] * g + m[5] * b;
    d[i + 2] = m[6] * r + m[7] * g + m[8] * b;
  }
  ctx.putImageData(img, 0, 0);
}

export default function CortarFoto({ src, title, onDone, onClose, round = true }: {
  /** Arquivo escolhido ou endereço de uma foto já salva. */
  src: File | string;
  title?: string;
  onDone: (file: File) => void | Promise<void>;
  onClose: () => void;
  /** Mostra a máscara redonda (a foto salva continua quadrada). */
  round?: boolean;
}) {
  const [file, setFile] = useState<File | string>(src);
  const [url, setUrl] = useState("");
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [err, setErr] = useState("");
  const [S, setS] = useState(320);
  const [z, setZ] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 }); // deslocamento em fração do quadro
  const [rot, setRot] = useState(0);
  const [flip, setFlip] = useState(false);
  const [fx, setFx] = useState<Fx>(PRESETS[0][1]);
  const [fine, setFine] = useState(false);
  const [busy, setBusy] = useState(false);
  const [moving, setMoving] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const imgEl = useRef<HTMLImageElement>(null);
  const pick = useRef<HTMLInputElement>(null);
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; z: number } | null>(null);

  // Abre a imagem (arquivo novo ou foto já salva)
  useEffect(() => {
    setNat(null); setErr("");
    if (typeof file === "string") { setUrl(file); return; }
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  // Tamanho do quadro acompanha a tela
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setS(el.clientWidth || 320));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Esc fecha
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  const turned = rot % 180 !== 0;
  const W = nat ? (turned ? nat.h : nat.w) : 1;
  const H = nat ? (turned ? nat.w : nat.h) : 1;
  const base = 1 / Math.min(W, H); // escala (por pixel do quadro) que cobre o quadro com zoom 1

  const clamp = useCallback((p: { x: number; y: number }, zz: number) => {
    const lx = Math.max(0, (W * base * zz - 1) / 2), ly = Math.max(0, (H * base * zz - 1) / 2);
    return { x: Math.min(lx, Math.max(-lx, p.x)), y: Math.min(ly, Math.max(-ly, p.y)) };
  }, [W, H, base]);

  const zoomTo = (nz: number) => {
    const zz = Math.min(ZMAX, Math.max(1, nz));
    setZ(zz);
    setPos((p) => clamp({ x: (p.x * zz) / z, y: (p.y * zz) / z }, zz));
  };

  // Girar muda a orientação: reposiciona dentro do quadro
  useEffect(() => { setPos((p) => clamp(p, z)); }, [rot, clamp, z]);

  function down(e: React.PointerEvent) {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setMoving(true);
    if (ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), z };
    }
  }
  function move(e: React.PointerEvent) {
    const prev = ptrs.current.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    ptrs.current.set(e.pointerId, cur);
    if (ptrs.current.size >= 2 && pinch.current) {
      const [a, b] = [...ptrs.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      zoomTo((pinch.current.z * d) / (pinch.current.d || 1));
      return;
    }
    const n = ptrs.current.size || 1;
    setPos((p) => clamp({ x: p.x + (cur.x - prev.x) / S / n, y: p.y + (cur.y - prev.y) / S / n }, z));
  }
  function up(e: React.PointerEvent) {
    ptrs.current.delete(e.pointerId);
    if (ptrs.current.size < 2) pinch.current = null;
    if (ptrs.current.size === 0) setMoving(false);
  }
  function wheel(e: React.WheelEvent) {
    zoomTo(z * (e.deltaY < 0 ? 1.08 : 1 / 1.08));
  }
  function key(e: React.KeyboardEvent) {
    const st = 0.02, m: Record<string, [number, number]> = { ArrowLeft: [st, 0], ArrowRight: [-st, 0], ArrowUp: [0, st], ArrowDown: [0, -st] };
    if (m[e.key]) { e.preventDefault(); setPos((p) => clamp({ x: p.x + m[e.key][0], y: p.y + m[e.key][1] }, z)); }
    if (e.key === "+" || e.key === "=") zoomTo(z * 1.1);
    if (e.key === "-") zoomTo(z / 1.1);
  }

  function reset() { setZ(1); setPos({ x: 0, y: 0 }); setRot(0); setFlip(false); setFx(PRESETS[0][1]); }

  async function save() {
    const im = imgEl.current;
    if (!im || !nat) return;
    setBusy(true);
    try {
      const c = document.createElement("canvas");
      c.width = OUT; c.height = OUT;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, OUT, OUT);
      ctx.imageSmoothingQuality = "high";
      ctx.translate(OUT / 2 + pos.x * OUT, OUT / 2 + pos.y * OUT);
      ctx.rotate((rot * Math.PI) / 180);
      const k = base * z * OUT;
      ctx.scale(flip ? -k : k, k);
      ctx.drawImage(im, -nat.w / 2, -nat.h / 2, nat.w, nat.h);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      paint(ctx, fx);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.9));
      if (!blob) throw new Error("blob");
      await onDone(new File([blob], `foto-${Date.now()}.jpg`, { type: "image/jpeg" }));
    } catch {
      setErr(t("Não consegui preparar a foto. Tente outra imagem."));
    }
    setBusy(false);
  }

  const sc = base * z * S;
  const tr = `translate(-50%,-50%) translate(${pos.x * S}px,${pos.y * S}px) rotate(${rot}deg) scale(${flip ? -sc : sc},${sc})`;

  return createPortal(
    <div className="modal crop-modal" onClick={onClose}>
      <div className="crop" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title ?? t("Ajustar foto")}>
        <div className="bh"><h3>{title ?? t("Ajustar foto")}</h3><button type="button" className="ghost ico" onClick={onClose} aria-label={t("Fechar")}><Icon n="x" /></button></div>

        <div ref={stage} className={`crop-stage ${moving ? "moving" : ""}`} tabIndex={0} aria-label={t("Arraste para posicionar a foto. Use + e − para zoom.")}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel} onKeyDown={key}>
          {url && (
            <img ref={imgEl} src={url} alt="" draggable={false} crossOrigin={typeof file === "string" ? "anonymous" : undefined}
              onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
              onError={() => setErr(t("Não consegui abrir essa imagem. Tente outra (JPG ou PNG)."))}
              style={{ width: nat?.w, height: nat?.h, transform: tr, filter: css(fx), opacity: nat ? 1 : 0 }} />
          )}
          {!nat && !err && <span className="crop-wait">{t("Abrindo foto…")}</span>}
          <div className={`crop-mask ${round ? "round" : ""}`} aria-hidden="true" />
          <div className="crop-grid" aria-hidden="true"><i /><i /><i /><i /></div>
        </div>
        <p className="crop-tip">{t("Arraste para enquadrar · pinça ou barra para zoom")}</p>

        <div className="crop-row">
          <button type="button" className="ghost ico" onClick={() => zoomTo(z / 1.2)} aria-label={t("Diminuir zoom")}>−</button>
          <input type="range" min={1} max={ZMAX} step={0.01} value={z} onChange={(e) => zoomTo(+e.target.value)} aria-label={t("Zoom")} />
          <button type="button" className="ghost ico" onClick={() => zoomTo(z * 1.2)} aria-label={t("Aumentar zoom")}>+</button>
          <button type="button" className="ghost ico" onClick={() => setRot((r) => (r + 90) % 360)} aria-label={t("Girar")} title={t("Girar")}><Icon n="rot" /></button>
          <button type="button" className={`ghost ico ${flip ? "on" : ""}`} onClick={() => setFlip((f) => !f)} aria-pressed={flip} aria-label={t("Espelhar")} title={t("Espelhar")}><Icon n="flip" /></button>
        </div>

        <div className="crop-fx" role="radiogroup" aria-label={t("Filtros")}>
          {PRESETS.map(([n, f]) => (
            <button type="button" key={n} role="radio" aria-checked={same(fx, f)} className={same(fx, f) ? "on" : ""} onClick={() => setFx(f)}>
              <span>{url && <img src={url} alt="" style={{ filter: css(f) }} draggable={false} />}</span>
              {t(n)}
            </button>
          ))}
        </div>

        <div className="crop-links">
          <button type="button" className="link crop-more" onClick={() => setFine((v) => !v)} aria-expanded={fine}>{fine ? t("Esconder ajustes finos") : t("Ajustes finos (brilho, contraste, cor)")}</button>
          <button type="button" className="link crop-more" onClick={reset}>{t("Recomeçar")}</button>
        </div>
        {fine && (
          <div className="crop-fine">
            {([["b", "Brilho", 0.5, 1.6], ["c", "Contraste", 0.5, 1.8], ["s", "Cor", 0, 2]] as const).map(([k, l, mn, mx]) => (
              <label key={k}><span>{t(l)}</span>
                <input type="range" min={mn} max={mx} step={0.01} value={fx[k]} onChange={(e) => setFx({ ...fx, [k]: +e.target.value })} />
                <b>{Math.round(fx[k] * 100)}%</b>
              </label>
            ))}
          </div>
        )}

        {err && <p className="crop-err" role="alert">{err}</p>}

        <div className="pal crop-acts">
          <button type="button" className="btn" onClick={save} disabled={!nat || busy}>{busy ? t("Salvando…") : t("Usar foto")}</button>
          <button type="button" className="ghost" onClick={() => pick.current?.click()}>{t("Escolher outra")}</button>
        </div>
        <input ref={pick} type="file" accept="image/*" hidden onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ""; if (x) { setFile(x); reset(); } }} />
      </div>
    </div>,
    document.body,
  );
}

/** Baixa uma foto já salva como arquivo (para reabrir no editor). */
export async function urlToFile(url: string): Promise<File | null> {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const b = await r.blob();
    return new File([b], "foto.jpg", { type: b.type || "image/jpeg" });
  } catch { return null; }
}
