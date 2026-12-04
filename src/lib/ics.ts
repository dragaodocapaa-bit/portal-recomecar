// Arquivo de calendário (.ics) e link do Google Agenda. Funções puras: servem no servidor e no navegador.
const z = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const fold = (l: string) => { const out: string[] = []; let s = l; while (s.length > 60) { out.push(s.slice(0, 60)); s = " " + s.slice(60); } out.push(s); return out.join("\r\n"); };
export type CalItem = { uid: string; title: string; start: string; end?: string | null; location?: string | null; description?: string | null; url?: string | null };
const endOf = (o: CalItem) => (o.end ? new Date(o.end) : new Date(new Date(o.start).getTime() + 2 * 3600e3)); // sem término: 2 h

export function buildIcs(o: CalItem) {
  const alarm = (trigger: string) => ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(o.title)}`, `TRIGGER:${trigger}`, "END:VALARM"];
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Recomecar Church//Agenda//PT-BR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT",
    `UID:${o.uid}@recomecar`, `DTSTAMP:${z(new Date())}`, `DTSTART:${z(new Date(o.start))}`, `DTEND:${z(endOf(o))}`, `SUMMARY:${esc(o.title)}`,
    ...(o.location ? [`LOCATION:${esc(o.location)}`] : []), ...(o.description || o.url ? [`DESCRIPTION:${esc([o.description, o.url].filter(Boolean).join("\n\n"))}`] : []), ...(o.url ? [`URL:${o.url}`] : []),
    ...alarm("-P1D"), ...alarm("-PT1H"), "END:VEVENT", "END:VCALENDAR"];
  return lines.map(fold).join("\r\n") + "\r\n";
}
export function gcalUrl(o: CalItem) {
  const q = new URLSearchParams({ action: "TEMPLATE", text: o.title, dates: `${z(new Date(o.start))}/${z(endOf(o))}` });
  if (o.location) q.set("location", o.location);
  const d = [o.description, o.url].filter(Boolean).join("\n\n"); if (d) q.set("details", d);
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}
