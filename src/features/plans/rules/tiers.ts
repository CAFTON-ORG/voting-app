import type { PlanId } from "./plans";

/**
 * How each plan looks, one step up at a time: Free is a plain card, Starter is lifted, Pro is the black card. The
 * look follows the level of the plan, never a price: none is published yet.
 */
export const TIER: Record<PlanId, { eyebrow: string; card: string; dark: boolean }> = {
  free: { eyebrow: "To begin", card: "", dark: false },
  starter: {
    eyebrow: "For regular votes",
    card: "shadow-[0_0_0_1px_var(--border),0_12px_32px_-16px_oklch(0_0_0/0.25)]",
    dark: false,
  },
  pro: { eyebrow: "Everything included", card: "", dark: true },
};
