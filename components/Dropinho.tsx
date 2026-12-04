"use client";
import { useEffect, useMemo, useRef, useState } from "react";

/**
 * Dropinho: the robot at the center of the home screen.
 * A white 12-tooth pinwheel body (echoing the Drope Studio mark) with a black pixel screen.
 * Its green pixel eyes follow the cursor (or a card being hovered), blink, and change
 * expression with the state of your second brain.
 */
export type Mood = "ok" | "happy" | "worried" | "sleepy" | "listening";

const C = 200;          // centre of the 400x400 viewBox
const PX = 13;          // pixel size on the screen
const TEETH = 12;

function starPath(rOut: number, rIn: number, skew: number) {
  const pts: string[] = [];
  for (let i = 0; i < TEETH * 2; i++) {
    const outer = i % 2 === 0;
    const a = ((i * Math.PI) / TEETH) - Math.PI / 2 + (outer ? skew : 0);
    const r = outer ? rOut : rIn;
    pts.push(`${(C + Math.cos(a) * r).toFixed(1)},${(C + Math.sin(a) * r).toFixed(1)}`);
  }
  return `M${pts.join("L")}Z`;
}

// Eye shapes on a small grid: [col, row] cells, centred on (0,0) for each eye.
const EYES: Record<Mood | "blink", [number, number][]> = {
  ok: Array.from({ length: 7 }, (_, r) => [[0, r - 3], [1, r - 3]] as [number, number][]).flat(),
  listening: Array.from({ length: 5 }, (_, r) => [[0, r - 2], [1, r - 2]] as [number, number][]).flat(),
  happy: [[-1, 0], [0, -1], [1, -1], [2, 0], [-2, 1], [3, 1]],
  worried: [[-1, -2], [0, -1], [1, -1], [0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]],
  sleepy: [[-1, 1], [0, 1], [1, 1], [2, 1]],
  blink: [[-1, 0], [0, 0], [1, 0], [2, 0]],
};

export default function Dropinho({ mood, lookAt, onPoke, size = "100%" }: {
  mood: Mood;
  /** Point to look at, in client (screen) coordinates. Null = follow the cursor. */
  lookAt: { x: number; y: number } | null;
  onPoke?: () => void;
  size?: string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });
  const [blink, setBlink] = useState(false);
  const [poked, setPoked] = useState(false);
  const mouse = useRef<{ x: number; y: number } | null>(null);

  // Follow the cursor, or the target we were given.
  useEffect(() => {
    const onMove = (e: PointerEvent) => { mouse.current = { x: e.clientX, y: e.clientY }; update(); };
    const update = () => {
      const el = ref.current; if (!el) return;
      const t = lookAt ?? mouse.current; if (!t) { setGaze({ x: 0, y: 0 }); return; }
      const b = el.getBoundingClientRect();
      const dx = t.x - (b.left + b.width / 2), dy = t.y - (b.top + b.height / 2);
      const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 260);
      // Quantise to whole pixels so the eyes move like a real LED matrix.
      setGaze({ x: Math.round((dx / d) * 3 * k), y: Math.round((dy / d) * 2 * k) });
    };
    update();
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [lookAt]);

  // Blink every few seconds.
  useEffect(() => {
    if (mood === "sleepy") return;
    let t: ReturnType<typeof setTimeout>;
    const loop = () => {
      t = setTimeout(() => { setBlink(true); setTimeout(() => setBlink(false), 140); loop(); }, 2600 + Math.random() * 3200);
    };
    loop(); return () => clearTimeout(t);
  }, [mood]);

  const shape = poked ? "happy" : blink ? "blink" : mood;
  const body = useMemo(() => starPath(160, 128, 0.18), []);
  const screen = useMemo(() => starPath(134, 106, 0.18), []);
  const grid = useMemo(() => {
    const cells: [number, number][] = [];
    for (let x = -11; x <= 11; x++) for (let y = -11; y <= 11; y++) if (Math.hypot(x, y) < 10.2) cells.push([x, y]);
    return cells;
  }, []);
  const eyeCells = (ox: number) => EYES[shape].map(([c, r]) => [ox + c + gaze.x, r + gaze.y] as [number, number]);
  const lit = [...eyeCells(-4), ...eyeCells(3)];
  const leds = [1, 4, 7, 10];

  function poke() {
    setPoked(true); setTimeout(() => setPoked(false), 1200); onPoke?.();
  }

  return (
    <svg ref={ref} viewBox="0 0 400 400" width={size} height={size} className={`dropinho mood-${mood}${poked ? " poked" : ""}`}
      role="img" aria-label="Dropinho, o robô do seu segundo cérebro" onClick={poke} style={{ cursor: "pointer" }}>
      <defs>
        <linearGradient id="dp-body" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" /><stop offset=".5" stopColor="#f1f3f1" /><stop offset="1" stopColor="#d3d9d5" />
        </linearGradient>
        <radialGradient id="dp-glass" cx="35%" cy="25%" r="80%">
          <stop offset="0" stopColor="#1b2420" /><stop offset=".6" stopColor="#060908" /><stop offset="1" stopColor="#000" />
        </radialGradient>
        <filter id="dp-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <clipPath id="dp-screen"><path d={screen} /></clipPath>
      </defs>

      <ellipse className="dp-shadow" cx={C} cy="392" rx="120" ry="7" fill="#000" opacity=".28" />
      <g className="dp-float">
        {/* body: thick round stroke turns the star into soft, molded teeth */}
        <path d={body} fill="#b9c2bc" stroke="#b9c2bc" strokeWidth="60" strokeLinejoin="round" transform="translate(4 7)" />
        <path d={body} fill="url(#dp-body)" stroke="url(#dp-body)" strokeWidth="56" strokeLinejoin="round" />
        <path d={body} fill="none" stroke="#fff" strokeOpacity=".9" strokeWidth="4" strokeLinejoin="round" transform="translate(-6 -8) scale(1.0)" />
        <path d={screen} fill="#9aa39d" stroke="#9aa39d" strokeWidth="30" strokeLinejoin="round" />
        <path d={screen} fill="url(#dp-glass)" stroke="#050706" strokeWidth="20" strokeLinejoin="round" />
        <g clipPath="url(#dp-screen)">
          {grid.map(([x, y]) => <rect key={`${x},${y}`} x={C + x * PX - PX / 2 + 1} y={C + y * PX - PX / 2 + 1} width={PX - 2} height={PX - 2} rx="1.5" fill="#ffffff" opacity=".045" />)}
          <g filter="url(#dp-glow)">
            {lit.map(([x, y], i) => <rect key={i} className="dp-px" x={C + x * PX - PX / 2 + 1} y={C + y * PX - PX / 2 + 1} width={PX - 2} height={PX - 2} rx="1.5" fill={mood === "worried" ? "#f0a030" : "#6dc249"} />)}
          </g>
          {/* glass reflection */}
          <path d={`M${C - 120},${C - 40} Q${C - 40},${C - 150} ${C + 90},${C - 120} L${C + 60},${C - 100} Q${C - 30},${C - 120} ${C - 100},${C - 20}Z`} fill="#fff" opacity=".05" />
        </g>
        {leds.map((i) => {
          const a = ((i * 2 * Math.PI) / TEETH) - Math.PI / 2 + 0.18, r = 172;
          return <rect key={i} className="dp-led" style={{ animationDelay: `${i * 0.35}s` }} x={C + Math.cos(a) * r - 9} y={C + Math.sin(a) * r - 3} width="18" height="6" rx="3"
            fill="#6dc249" transform={`rotate(${(a * 180) / Math.PI + 90} ${C + Math.cos(a) * r} ${C + Math.sin(a) * r})`} />;
        })}
      </g>
    </svg>
  );
}
