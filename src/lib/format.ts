const uhr = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" });
const tag = new Intl.DateTimeFormat("de-DE", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function uhrzeit(iso: string): string {
  return uhr.format(new Date(iso));
}

export function datum(iso: string): string {
  return tag.format(new Date(iso));
}

/** Wert für <input type="datetime-local"> in lokaler Zeit. */
export function alsLokalesDatum(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
