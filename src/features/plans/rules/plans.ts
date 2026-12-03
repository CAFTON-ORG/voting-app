import { z } from "zod";

/**
 * What each plan allows. These numbers are product decisions, not facts about the world: change them
 * here and every check and screen follows. Prices are not set yet. `null` means no limit.
 */
export const PLAN_IDS = ["free", "starter", "pro"] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export type LimitKind = "activeEvents" | "votersPerEvent" | "members";

export const PLANS: Record<PlanId, { label: string; description: string; limits: Record<LimitKind, number | null> }> = {
  free: {
    label: "Free",
    description: "A first vote, a class or a small club.",
    limits: { activeEvents: 1, votersPerEvent: 100, members: 2 },
  },
  starter: {
    label: "Starter",
    description: "Schools, associations and teams that vote often.",
    limits: { activeEvents: 5, votersPerEvent: 1000, members: 5 },
  },
  pro: {
    label: "Pro",
    description: "Many events and a larger electorate.",
    limits: { activeEvents: null, votersPerEvent: null, members: null },
  },
};

export const LIMIT_LABEL: Record<LimitKind, string> = {
  activeEvents: "Active events",
  votersPerEvent: "Voters in one event",
  members: "Team members",
};

/** A plan id read from a request: only the plans that exist. */
export const planIdSchema = z.enum(PLAN_IDS);

export const isPlanId = (value: string): value is PlanId => (PLAN_IDS as readonly string[]).includes(value);

/** A plan stored in the database that this code has never heard of falls back to Free, the strictest. */
export const planOf = (value: string): PlanId => (isPlanId(value) ? value : "free");

export type Usage = Record<LimitKind, number>;

export type LimitCheck = { ok: true } | { ok: false; error: string };

const NOUN: Record<LimitKind, string> = {
  activeEvents: "active events",
  votersPerEvent: "voters in one event",
  members: "team members (including pending invitations)",
};

/** Whether `adding` more of something fits the plan. `current` is how many exist now. */
export function checkLimit(plan: PlanId, kind: LimitKind, current: number, adding = 1): LimitCheck {
  const limit = PLANS[plan].limits[kind];
  if (limit === null || current + adding <= limit) return { ok: true };
  return {
    ok: false,
    error: `The ${PLANS[plan].label} plan allows ${limit} ${NOUN[kind]}. Ask the Cafton team to change your plan to add more.`,
  };
}

/** Each limit with how much is used, for the plan card. */
export function usageRows(plan: PlanId, usage: Usage) {
  return (Object.keys(LIMIT_LABEL) as LimitKind[]).map((kind) => ({
    kind,
    label: LIMIT_LABEL[kind],
    used: usage[kind],
    limit: PLANS[plan].limits[kind],
  }));
}
