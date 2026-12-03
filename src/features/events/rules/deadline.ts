import type { EventState } from "../types/core";
import { missedOpening } from "./state";

const MINUTE = 60_000;

/** "3 days", "5 hours", "12 minutes": the largest whole unit, which is all a card needs. */
export function span(ms: number): string {
  const minutes = Math.max(1, Math.round(Math.abs(ms) / MINUTE));
  const [value, unit] =
    minutes >= 2880
      ? [Math.round(minutes / 1440), "day"]
      : minutes >= 90
        ? [Math.round(minutes / 60), "hour"]
        : [minutes, "minute"];
  return `${value} ${unit}${value === 1 ? "" : "s"}`;
}

/** The one line a card says about an event's time. */
export function deadlineLine(
  event: { state: EventState; opensAt: Date | null; closesAt: Date | null },
  now: Date = new Date(),
): string {
  const { state, opensAt, closesAt } = event;
  if (state === "draft") return "Not scheduled";
  if (state === "scheduled") {
    if (!opensAt) return "Scheduled";
    return missedOpening(event, now) ? "Did not open on time" : `Opens in ${span(opensAt.getTime() - now.getTime())}`;
  }
  if (state === "open") return closesAt ? `Closes in ${span(closesAt.getTime() - now.getTime())}` : "No closing time";
  if (state === "paused") return "Voting is paused";
  if (!closesAt || closesAt > now) return "Voting has ended";
  return `Closed ${span(now.getTime() - closesAt.getTime())} ago`;
}
