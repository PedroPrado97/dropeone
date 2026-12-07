/** Reads an .ics calendar file (Google Agenda export) into simple events. */
export type IcsEvent = { title: string; start: Date; allDay: boolean; yearly: boolean; birthday: boolean };

const unesc = (s: string) => s.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();

function parseDate(v: string, utc: boolean): { d: Date; allDay: boolean } | null {
  const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?)?(Z)?$/);
  if (!m) return null;
  const [, y, mo, da, h, mi, se, z] = m;
  if (!h) return { d: new Date(+y, +mo - 1, +da, 9, 0), allDay: true };
  const args = [+y, +mo - 1, +da, +h, +mi, +(se ?? 0)] as const;
  return { d: z || utc ? new Date(Date.UTC(...args)) : new Date(...args), allDay: false };
}

export function parseIcs(text: string): IcsEvent[] {
  const lines = text.replace(/\r\n?/g, "\n").replace(/\n[ \t]/g, "").split("\n");
  const out: IcsEvent[] = [];
  let cur: Record<string, { params: string; value: string }> | null = null;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") { cur = {}; continue; }
    if (line === "END:VEVENT") {
      if (cur?.DTSTART && cur.SUMMARY) {
        const p = parseDate(cur.DTSTART.value.trim(), false);
        const rr = cur.RRULE?.value ?? "";
        const title = unesc(cur.SUMMARY.value);
        if (p && title && !/CANCELLED/i.test(cur.STATUS?.value ?? "")) {
          const yearly = /FREQ=YEARLY/i.test(rr);
          out.push({ title, start: p.d, allDay: p.allDay, yearly, birthday: yearly && /anivers|birthday/i.test(title) });
        }
      }
      cur = null; continue;
    }
    if (!cur) continue;
    const i = line.indexOf(":"); if (i < 0) continue;
    const [name, ...params] = line.slice(0, i).split(";");
    if (!cur[name.toUpperCase()]) cur[name.toUpperCase()] = { params: params.join(";"), value: line.slice(i + 1) };
  }
  return out;
}

/** Keeps yearly events and the ones from today on (past one-off events are useless here). */
export function toImport(evs: IcsEvent[], now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return evs.filter((e) => e.yearly || e.start >= today);
}
