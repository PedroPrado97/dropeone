"use client";
import { useEffect, useRef, useState } from "react";
import { useBot } from "@/lib/mascote";

/**
 * Dropinho: the robot at the center of the home screen.
 * The body is Drope's own render (public/dropinho.webp, the logo mark as a device) with the
 * eyes removed; the eyes are drawn on top, aligned to the render's LED grid, so they can
 * follow the cursor, blink and change expression.
 */
export type Mood = "ok" | "happy" | "worried" | "sleepy" | "listening" | "sad" | "angry";

// LED grid of the 1254x1254 render: cell (c, r) top-left corner and size.
const cx = (c: number) => 413 + 32 * c;
const cy = (r: number) => 728 + 33 * r;
const CW = 23, CH = 25;
const LEFT = { c: 4, r: -9 }, RIGHT = { c: 9, r: -9 };

type Cell = [number, number];
const bar = (rows: number[]): Cell[] => rows.flatMap((r) => [[0, r], [1, r]] as Cell[]);
// Shapes in cells relative to each eye's top-left; `inner` = the column that faces the other eye.
/** Brow from the outer side to the inner side at the given rows, plus a 2×2 eye under it. */
const brow = (inner: number, rows: number[]): Cell[] => {
  const cols = inner ? [-1, 0, 1, 2] : [2, 1, 0, -1];
  return [...cols.map((c, i) => [c, rows[i]] as Cell), [0, 5], [1, 5], [0, 6], [1, 6]];
};
/** Frowning mouth (absolute grid cells), centred between the eyes. */
const FROWN: Cell[] = [[6, -1], [7, -1], [8, -1], [5, 0], [9, 0], [4, 1], [10, 1]];
// Drope's favourite: the little arch ("^^") is Dropinho's everyday face on every screen.
const ARCH: Cell[] = [[-1, 4], [0, 3], [1, 3], [2, 4], [-1, 5], [2, 5]];
const SHAPES: Record<Mood | "blink", (inner: number) => Cell[]> = {
  ok: () => ARCH,
  listening: () => ARCH,
  happy: () => ARCH,
  worried: () => ARCH,
  // Emotions (red eyes): a slanted brow over a small eye. `inner` = 1 for the left eye.
  angry: (inner) => brow(inner, [1, 2, 2, 3]),
  sad: (inner) => brow(inner, [3, 2, 2, 1]),
  sleepy: () => [[-1, 5], [0, 5], [1, 5], [2, 5]],
  blink: () => [[-1, 4], [0, 4], [1, 4], [2, 4]],
};

export default function Dropinho({ mood, lookAt, onPoke }: {
  mood: Mood;
  /** Point to look at, in client (screen) coordinates. Null = follow the cursor. */
  lookAt: { x: number; y: number } | null;
  onPoke?: () => void;
}) {
  const { name: bot, fx } = useBot();
  const ref = useRef<HTMLDivElement>(null);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });
  const [blink, setBlink] = useState(false);
  const [poked, setPoked] = useState(false);
  const mouse = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const update = () => {
      const el = ref.current; if (!el) return;
      const t = lookAt ?? mouse.current; if (!t) { setGaze({ x: 0, y: 0 }); return; }
      const b = el.getBoundingClientRect();
      const dx = t.x - (b.left + b.width * 0.52), dy = t.y - (b.top + b.height * 0.43);
      const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 240);
      // Whole cells only, so the eyes move like a real LED matrix.
      setGaze({ x: Math.round((dx / d) * 2 * k), y: Math.round((dy / d) * 1.4 * k) });
    };
    const onMove = (e: PointerEvent) => { mouse.current = { x: e.clientX, y: e.clientY }; update(); };
    update();
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [lookAt]);

  useEffect(() => {
    if (mood === "sleepy") return;
    let t: ReturnType<typeof setTimeout>;
    const loop = () => { t = setTimeout(() => { setBlink(true); setTimeout(() => setBlink(false), 140); loop(); }, 2600 + Math.random() * 3200); };
    loop(); return () => clearTimeout(t);
  }, [mood]);

  const shape = SHAPES[poked ? "happy" : blink ? "blink" : mood];
  const cells = [
    ...shape(1).map(([c, r]) => [LEFT.c + c + gaze.x, LEFT.r + r + gaze.y]),
    ...shape(0).map(([c, r]) => [RIGHT.c + c + gaze.x, RIGHT.r + r + gaze.y]),
    // Sad gets a little frown under the eyes so it can't be mistaken for a smile.
    ...(mood === "sad" && !poked && !blink ? FROWN.map(([c, r]) => [c + gaze.x, r + gaze.y]) : []),
  ];
  const color = (mood === "sad" || mood === "angry") && !poked ? "#ff4040" : "#7dff52";

  return (
    <div ref={ref} className={`dropinho mood-${mood}${poked ? " poked" : ""}`} role="img" aria-label={fx(`${bot}, o robô do Drope One`)}
      onClick={() => { setPoked(true); setTimeout(() => setPoked(false), 1200); onPoke?.(); }}>
      <div className="dp-float">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/dropinho.webp" alt="" draggable={false} />
        <svg viewBox="0 0 1254 1254" aria-hidden="true">
          <defs>
            <filter id="dp-glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="9" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
            <linearGradient id="dp-px" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset=".35" stopColor="#fff" stopOpacity="0" /></linearGradient>
          </defs>
          <g filter="url(#dp-glow)">
            {cells.map(([c, r], i) => <rect key={i} x={cx(c)} y={cy(r)} width={CW} height={CH} rx="3" fill={color} />)}
          </g>
          {cells.map(([c, r], i) => <rect key={`h${i}`} x={cx(c)} y={cy(r)} width={CW} height={CH} rx="3" fill="url(#dp-px)" />)}
        </svg>
      </div>
    </div>
  );
}
