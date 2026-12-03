/** Wall-clock time in an organization's time zone, to and from real moments. */

function partsIn(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute") };
}

/** How far ahead of UTC the zone is at that moment, in milliseconds. */
function offsetAt(date: Date, timeZone: string): number {
  const p = partsIn(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  return asUtc - Math.floor(date.getTime() / 60_000) * 60_000;
}

/** "2027-03-01T08:00" as typed in `timeZone` → the moment it names. */
export function zonedToDate(local: string, timeZone: string): Date {
  const guess = new Date(`${local.slice(0, 16)}:00Z`);
  const first = new Date(guess.getTime() - offsetAt(guess, timeZone));
  // The offset can differ at the corrected moment, around a daylight-saving change.
  return new Date(guess.getTime() - offsetAt(first, timeZone));
}

/** A moment → the value a datetime-local input shows in `timeZone`. */
export function dateToZonedInput(date: Date | null, timeZone: string): string {
  if (!date) return "";
  const p = partsIn(date, timeZone);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${p.year}-${two(p.month)}-${two(p.day)}T${two(p.hour)}:${two(p.minute)}`;
}

/** "Mar 1, 2027, 8:00 AM" in the zone the organization works in. */
export function formatMoment(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone }).format(date);
}
