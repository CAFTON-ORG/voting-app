"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { ACTIVE_ORGANIZATION_COOKIE, requireTenant } from "@/lib/auth/dal";
import { withTenant } from "@/server/tenant";

import { recordAudit } from "../repository/audit";
import { countOwners, lockOwners, removeMembership } from "../repository/memberships";
import { closeOrganization } from "../repository/organizations";

export interface LeaveState {
  error?: string;
}

class LeaveRuleError extends Error {}

/** The person is no longer working here: forget the choice and let them pick another organization. */
async function moveOn(): Promise<never> {
  (await cookies()).delete(ACTIVE_ORGANIZATION_COOKIE);
  revalidatePath("/", "layout");
  redirect("/select-organization");
}

/** Takes the signed-in person off the team. The last owner cannot go: the organization would have nobody in charge. */
export async function leaveOrganizationAction(): Promise<LeaveState> {
  const access = await requireTenant();
  try {
    await withTenant(access, async (tx) => {
      await lockOwners(tx, access);
      if (access.role === "owner" && (await countOwners(tx, access)) <= 1)
        throw new LeaveRuleError(
          "You are the only owner. Make someone else an owner first, or close the organization.",
        );
      const mine = await tx.membership.findFirst({
        where: { organizationId: access.organizationId, userId: access.userId, deletedAt: null },
        select: { id: true },
      });
      if (!mine) throw new LeaveRuleError("You are no longer on this team.");
      // Recorded first, while the person is still a member.
      await recordAudit(tx, access, { action: "member.left", entity: "member", entityId: access.userId });
      await removeMembership(tx, access, mine.id);
    });
  } catch (error) {
    if (error instanceof LeaveRuleError) return { error: error.message };
    throw error;
  }
  return moveOn();
}

/** Owner only. The name has to be typed, so it is never done by a slip. */
export async function closeOrganizationAction(typedName: string): Promise<LeaveState> {
  const access = await requireTenant("organization:manage");
  if (String(typedName).trim() !== access.organization.name.trim())
    return { error: "Type the organization's name exactly as shown." };
  try {
    await withTenant(access, async (tx) => {
      await recordAudit(tx, access, {
        action: "organization.closed",
        entity: "organization",
        entityId: access.organizationId,
      });
      if (!(await closeOrganization(tx, access)))
        throw new LeaveRuleError("Close or unschedule every vote first. A vote is still scheduled, open or paused.");
    });
  } catch (error) {
    if (error instanceof LeaveRuleError) return { error: error.message };
    throw error;
  }
  return moveOn();
}
