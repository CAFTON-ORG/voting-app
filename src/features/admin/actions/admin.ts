"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { isPlanId } from "@/features/plans/rules/plans";
import { requirePlatformAdmin } from "@/lib/auth/platform-admin";

import { setOrganizationPlan, setOrganizationSuspended } from "../repository/admin";

export interface AdminState {
  saved?: true;
  error?: string;
}

const id = z.uuid();

/** Moves an organization to another plan. Recorded in the platform log with who did it. */
export async function setPlanAction(organizationId: string, plan: string): Promise<AdminState> {
  const admin = await requirePlatformAdmin();
  if (!id.safeParse(organizationId).success || !isPlanId(plan)) return { error: "Pick a plan." };
  if (!(await setOrganizationPlan(organizationId, plan, admin.email)))
    return { error: "That organization no longer exists." };
  revalidatePath("/admin", "layout");
  revalidatePath("/settings");
  return { saved: true };
}

/** Blocks an organization's dashboard and public voting pages until lifted. Nothing is deleted. */
export async function suspendOrganizationAction(organizationId: string, reason: string): Promise<AdminState> {
  const admin = await requirePlatformAdmin();
  if (!id.safeParse(organizationId).success) return { error: "That organization no longer exists." };
  const cleaned = reason.trim().slice(0, 300);
  if (cleaned.length < 3) return { error: "Say why, so the next admin knows." };
  if (!(await setOrganizationSuspended(organizationId, true, cleaned, admin.email)))
    return { error: "That organization no longer exists." };
  revalidatePath("/admin", "layout");
  return { saved: true };
}

export async function unsuspendOrganizationAction(organizationId: string): Promise<AdminState> {
  const admin = await requirePlatformAdmin();
  if (!id.safeParse(organizationId).success) return { error: "That organization no longer exists." };
  if (!(await setOrganizationSuspended(organizationId, false, "", admin.email)))
    return { error: "That organization no longer exists." };
  revalidatePath("/admin", "layout");
  return { saved: true };
}

const BULK_LIMIT = 100;
const ids = z.array(z.uuid()).min(1).max(BULK_LIMIT);

/** Moves several organizations to a plan in one go. Each change is recorded in the platform log. */
export async function bulkPlanAction(
  organizationIds: string[],
  plan: string,
): Promise<AdminState & { message?: string }> {
  const admin = await requirePlatformAdmin();
  const parsed = ids.safeParse(organizationIds);
  if (!parsed.success || !isPlanId(plan))
    return { error: `Pick a plan and between 1 and ${BULK_LIMIT} organizations.` };
  let done = 0;
  for (const organizationId of parsed.data) if (await setOrganizationPlan(organizationId, plan, admin.email)) done += 1;
  revalidatePath("/admin", "layout");
  return done === 0
    ? { error: "None of those organizations exist any more." }
    : { saved: true, message: `${done} organization${done === 1 ? "" : "es"} moved to ${plan}.` };
}

/** Suspends or reactivates several organizations. Suspending needs a reason, kept in the platform log. */
export async function bulkSuspendAction(
  organizationIds: string[],
  suspend: boolean,
  reason: string,
): Promise<AdminState & { message?: string }> {
  const admin = await requirePlatformAdmin();
  const parsed = ids.safeParse(organizationIds);
  if (!parsed.success) return { error: `Pick between 1 and ${BULK_LIMIT} organizations.` };
  const cleaned = reason.trim().slice(0, 300);
  if (suspend && cleaned.length < 3) return { error: "Say why, so the next admin knows." };
  let done = 0;
  for (const organizationId of parsed.data) {
    if (await setOrganizationSuspended(organizationId, suspend, suspend ? cleaned : "", admin.email)) done += 1;
  }
  revalidatePath("/admin", "layout");
  return done === 0
    ? { error: "None of those organizations exist any more." }
    : {
        saved: true,
        message: `${done} organization${done === 1 ? "" : "es"} ${suspend ? "suspended" : "reactivated"}.`,
      };
}
