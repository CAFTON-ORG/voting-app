/** Pure arithmetic behind the platform admin charts: changes between periods, running totals and funnel steps. */

export type GrowthKey = "organizations" | "users" | "ballots";
export interface GrowthDay {
  day: string;
  organizations: number;
  users: number;
  ballots: number;
}

/** The change from `before` to `now` in whole percent; null when there was nothing before (a new figure). */
export function percentChange(now: number, before: number): number | null {
  if (before === 0) return now === 0 ? 0 : null;
  return Math.round(((now - before) / before) * 100);
}

/** A whole-percent share, 0 when the whole is empty. */
export function share(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

/** Sums of one figure over the last `days` days and the same number of days before them. */
export function periodTotals(rows: GrowthDay[], key: GrowthKey, days: number): { now: number; before: number } {
  const sum = (list: GrowthDay[]) => list.reduce((n, r) => n + r[key], 0);
  const recent = rows.slice(-days);
  const before = rows.slice(-days * 2, -days);
  return { now: sum(recent), before: sum(before) };
}

/**
 * The running total at the end of each of the last `days` days, worked back from today's total by taking away what
 * was added after each day.
 */
export function runningTotal(rows: GrowthDay[], key: GrowthKey, total: number, days: number): number[] {
  const recent = rows.slice(-days);
  const out: number[] = new Array(recent.length);
  let running = total;
  for (let i = recent.length - 1; i >= 0; i--) {
    out[i] = Math.max(0, running);
    running -= recent[i][key];
  }
  return out;
}

export interface FunnelStepView {
  label: string;
  value: number;
  /** Share of the first step, in percent. */
  ofFirst: number;
  /** Share of the step before, in percent; null on the first step. */
  fromPrevious: number | null;
  /** How many did not go on from the step before; null on the first step. */
  dropped: number | null;
}

/** Each step with its share of the first and of the one before, and how many stopped there. */
export function funnelSteps(steps: { label: string; value: number }[]): FunnelStepView[] {
  const first = steps[0]?.value ?? 0;
  return steps.map((s, i) => {
    const previous = i > 0 ? steps[i - 1].value : null;
    return {
      ...s,
      ofFirst: share(s.value, first),
      fromPrevious: previous === null ? null : share(s.value, previous),
      dropped: previous === null ? null : Math.max(0, previous - s.value),
    };
  });
}
