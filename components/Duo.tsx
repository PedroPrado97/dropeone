import type { ReactNode } from "react";
import {
  AirplaneTilt, Bathtub, Bell, BellSlash, Bird, BowlFood, Brain, Briefcase, Broom, Bug, Buildings, CalendarBlank, Car, Cat,
  ChatCircleDots, CheckCircle, Confetti, DeviceMobile, Diamond, Dog, Drop, Fish, Folder, GameController, Gear, Gift,
  GlobeHemisphereWest, GraduationCap, House, Lifebuoy, Lightbulb, MagnifyingGlass, MapPin, MapTrifold, Microscope,
  NotePencil, PawPrint, PersonSimpleRun, PersonSimpleWalk, PiggyBank, Pill, Rabbit, Scales, ShieldCheck, Sparkle, Star,
  Stethoscope, Syringe, Toolbox, Tray, Wallet, Warning,
} from "@phosphor-icons/react/ssr";

/**
 * Ícones "duotone" do Drope One: traço + preenchimento suave, na cor verde da marca.
 * Os dados continuam guardando o emoji (caixinhas, pets, agentes…): aqui ele só vira o desenho certo.
 * Base: Phosphor Icons (MIT). Tartaruga, hamster e lagarto não existem lá: desenhados aqui no mesmo estilo.
 */
type P = { size?: number | string; weight?: string; className?: string; "aria-hidden"?: boolean };

const own = (body: ReactNode, fill: ReactNode) => function Own({ size = 22, className }: P) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 256 256" className={className} aria-hidden="true"
      fill="none" stroke="currentColor" strokeWidth={16} strokeLinecap="round" strokeLinejoin="round">
      <g fill="currentColor" stroke="none" opacity={0.2}>{fill}</g>
      {body}
    </svg>
  );
};

const Turtle = own(
  <><path d="M40 160c0-48 38-88 84-88s84 40 84 88z" /><path d="M208 148c4-20 14-32 24-32a16 16 0 0 1 0 32h-12" />
    <path d="M72 160v24M176 160v24M40 160l-16 12" /><path d="M76 160l20-48h56l20 48M96 112l28-40 28 40" /></>,
  <path d="M40 160c0-48 38-88 84-88s84 40 84 88z" />,
);
const Hamster = own(
  <><ellipse cx="128" cy="148" rx="84" ry="68" /><circle cx="72" cy="80" r="20" /><circle cx="184" cy="80" r="20" />
    <path d="M120 164h16M100 196l-8 20M156 196l8 20" /><circle cx="104" cy="140" r="4" fill="currentColor" /><circle cx="152" cy="140" r="4" fill="currentColor" /></>,
  <ellipse cx="128" cy="148" rx="84" ry="68" />,
);
const Lizard = own(
  <><ellipse cx="128" cy="60" rx="22" ry="26" /><ellipse cx="128" cy="128" rx="26" ry="42" />
    <path d="M128 170c0 40 24 56 52 44" /><path d="M106 104 76 84M150 104l30-20M106 150l-30 22M150 150l30 22" /></>,
  <><ellipse cx="128" cy="60" rx="22" ry="26" /><ellipse cx="128" cy="128" rx="26" ry="42" /></>,
);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const MAP: Record<string, (p: any) => ReactNode> = {
  // agentes e perfis
  "🏃": PersonSimpleRun, "✈": AirplaneTilt, "📚": GraduationCap, "🎓": GraduationCap,
  "💼": Briefcase, "🧰": Toolbox, "🏢": Buildings, "✨": Sparkle,
  // bichos
  "🐶": Dog, "🐱": Cat, "🐦": Bird, "🐟": Fish, "🐢": Turtle, "🐰": Rabbit, "🐹": Hamster, "🦎": Lizard, "🐾": PawPrint,
  // cuidados e saúde dos pets
  "🍖": BowlFood, "💧": Drop, "🦮": PersonSimpleWalk, "💊": Pill, "🛁": Bathtub, "🧹": Broom, "💉": Syringe, "🪱": Bug,
  "🛡": ShieldCheck, "🩺": Stethoscope, "⭐": Star, "🔬": Microscope, "⚠": Warning, "⚖": Scales, "📝": NotePencil,
  // caixinhas
  "🐷": PiggyBank, "🛟": Lifebuoy, "🏠": House, "🚗": Car, "🎁": Gift, "💍": Diamond, "🎮": GameController, "📱": DeviceMobile,
  // lugares
  "🌎": GlobeHemisphereWest, "🗺": MapTrifold, "📍": MapPin,
  // telas
  "🔔": Bell, "🔕": BellSlash, "💬": ChatCircleDots, "🎉": Confetti, "✅": CheckCircle, "📥": Tray, "📁": Folder,
  "💡": Lightbulb, "📅": CalendarBlank, "💰": Wallet, "🔍": MagnifyingGlass, "⚙": Gear, "🧠": Brain,
};

const norm = (e: string) => e.replace(/️/g, "").trim();
export const hasDuo = (e?: string | null) => !!e && norm(e) in MAP;
/** Tira um emoji conhecido do começo do texto: devolve [emoji, resto]. */
export function leadingDuo(txt: string): [string, string] | null {
  const m = txt.match(/^\s*(\p{Extended_Pictographic}️?)\s*/u);
  return m && hasDuo(m[1]) ? [m[1], txt.slice(m[0].length)] : null;
}

export default function Duo({ e, size = 20, box, className = "" }: { e?: string | null; size?: number | string; box?: boolean; className?: string }) {
  const C = (e && MAP[norm(e)]) || Sparkle;
  const svg = <C weight="duotone" size={size} className={`duo ${box ? "" : className}`} aria-hidden />;
  return box ? <span className={`duo-box ${className}`} aria-hidden>{svg}</span> : svg;
}
