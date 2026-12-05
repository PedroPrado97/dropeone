const P: Record<string, React.ReactNode> = {
  sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></>,
  inbox: <><path d="M4 13h4l2 3h4l2-3h4"/><path d="M4 13 6.5 5h11L20 13v6H4z"/></>,
  proj: <><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M10 4v16"/></>,
  pause: <><circle cx="12" cy="12" r="8"/><path d="M10 9v6M14 9v6"/></>,
  meet: <path d="M5 5h14v10H9l-4 4z"/>,
  bulb: <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z"/>,
  book: <path d="M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4z"/>,
  focus: <><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/></>,
  cake: <path d="M4 20h16v-7H4zM4 16c2.7 0 2.7-1.5 5.3-1.5s2.7 1.5 5.4 1.5S17.3 14.5 20 14.5M12 10V7"/>,
  check: <path d="m6 12 4 4 8-8"/>,
  search: <><circle cx="11" cy="11" r="6"/><path d="m20 20-4-4"/></>,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></>,
  x: <path d="M6 6l12 12M18 6 6 18"/>,
  wallet: <><path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a1 1 0 0 1-1-1V7z"/><path d="M4 7V6a2 2 0 0 1 2-2h10v3M16 13h1"/></>,
  up: <path d="M12 19V5M6 11l6-6 6 6"/>,
  down: <path d="M12 5v14M6 13l6 6 6-6"/>,
  target: <><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".5"/></>,
  pie: <><path d="M12 3v9h9"/><path d="M20.5 15A9 9 0 1 1 9 3.5"/></>,
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/>,
  left: <path d="m15 6-6 6 6 6"/>,
  right: <path d="m9 6 6 6-6 6"/>,
  send: <path d="M4 12 20 4l-6 16-3-7z"/>,
  plus: <path d="M12 5v14M5 12h14"/>,
  out: <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>,
};
export default function Icon({ n, color }: { n: keyof typeof P | string; color?: string }) {
  return <svg className="i" viewBox="0 0 24 24" style={color ? { color } : undefined} aria-hidden="true">{P[n]}</svg>;
}
