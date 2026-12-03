import "server-only";

import type { ActorContext, Tx } from "@/server/tenant-context";

import { countFor, getPlan } from "../repository/usage";
import { lockedMessage, planAllows, type FeatureKey } from "../rules/features";
import { checkLimit, type LimitKind } from "../rules/plans";

/** The plan does not allow one more. The message is safe to show to the person who hit it. */
export class PlanLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlanLimitError";
  }
}

/** Call inside the transaction that is about to add one. Counting and adding in one transaction keeps the check honest. */
export async function assertWithinPlan(tx: Tx, ctx: ActorContext, kind: LimitKind): Promise<void> {
  const plan = await getPlan(tx, ctx);
  const result = checkLimit(plan, kind, await countFor(tx, ctx, kind));
  if (!result.ok) throw new PlanLimitError(result.error);
}

/** Call before doing something a plan may not include. Throws the same error as a full limit, so callers handle both alike. */
export async function assertFeature(tx: Tx, ctx: ActorContext, feature: FeatureKey): Promise<void> {
  if (!planAllows(await getPlan(tx, ctx), feature)) throw new PlanLimitError(lockedMessage(feature));
}
