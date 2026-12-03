import { PLANS, type PlanId } from "./plans";

/**
 * Features that need a paid plan, and the lowest plan that includes each. One list drives the plans page and the server
 * checks, so they can never disagree. Free for everyone, always: sealed ballots, receipts and removing voter data.
 */
export const FEATURES = {
  advanced_methods: {
    label: "Ranked and score voting",
    description: "Let voters put choices in order, or rate each one.",
    plan: "starter",
  },
  results_export: {
    label: "Results export",
    description: "Download turnout and results as CSV files.",
    plan: "starter",
  },
  remove_branding: {
    label: "Your page, your brand",
    description: "Remove “Voting by Cafton” from your public pages.",
    plan: "pro",
  },
} as const satisfies Record<string, { label: string; description: string; plan: Exclude<PlanId, "free"> }>;

export type FeatureKey = keyof typeof FEATURES;

const RANK: Record<PlanId, number> = { free: 0, starter: 1, pro: 2 };

export const planAllows = (plan: PlanId, feature: FeatureKey): boolean => RANK[plan] >= RANK[FEATURES[feature].plan];

export const requiredPlanLabel = (feature: FeatureKey) => PLANS[FEATURES[feature].plan].label;

/** The sentence shown when a feature is not on the current plan. */
export const lockedMessage = (feature: FeatureKey) =>
  `${FEATURES[feature].label} is on the ${requiredPlanLabel(feature)} plan. Ask the Cafton team to upgrade.`;

/** Every feature with which plans include it, for the comparison table. */
export function featureMatrix() {
  return (Object.keys(FEATURES) as FeatureKey[]).map((key) => ({
    key,
    label: FEATURES[key].label,
    description: FEATURES[key].description,
    plans: (Object.keys(PLANS) as PlanId[]).map((plan) => ({ plan, included: planAllows(plan, key) })),
  }));
}
