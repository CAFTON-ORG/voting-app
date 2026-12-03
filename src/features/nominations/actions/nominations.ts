"use server";

import { revalidatePath } from "next/cache";

import { lockEvent } from "@/features/events/repository/events";
import { isEditable } from "@/features/events/rules/state";
import type { EventState } from "@/features/events/types/core";
import { recordAudit } from "@/features/tenancy/repository/audit";
import { getCurrentUser, requireTenant } from "@/lib/auth/dal";
import { idSchema } from "@/lib/input";
import { zonedToDate } from "@/lib/time-zone";
import { rateLimit } from "@/server/rate-limit";
import { withTenant } from "@/server/tenant";

import { getNomination, getNominationEvent, setNominationStatus, writeNomination } from "../repository/nominations";
import { FILE_MESSAGE, type FileOutcome } from "../rules/nomination";
import { DECISIONS, nominationSchema, settingsSchema, type Decision } from "../schemas/core";

export interface NominationState {
  saved?: true;
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string | undefined>;
}

const MAX_OPTIONS = 200;

class NominationRuleError extends Error {}

const fieldsOf = (error: { issues: { path: PropertyKey[]; message: string }[] }): NominationState => {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) fieldErrors[String(issue.path[0] ?? "form")] ??= issue.message;
  return { fieldErrors };
};

const refresh = () => {
  revalidatePath("/events", "layout");
  revalidatePath("/vote", "layout");
  revalidatePath("/[slug]", "page");
};

/**
 * Puts a name forward. A public endpoint: who is filing is established here from the signed-in account, and whether
 * they may is decided by the database.
 */
export async function fileNominationAction(
  slug: string,
  _previous: NominationState,
  formData: FormData,
): Promise<NominationState> {
  const user = await getCurrentUser();
  if (!user) return { error: FILE_MESSAGE.sign_in };
  const limit = await rateLimit(`nominate:${user.id}`, { limit: 20, windowMs: 10 * 60_000 });
  if (!limit.allowed) return { error: "Too many tries. Please wait a few minutes and try again." };
  const parsed = nominationSchema.safeParse({
    contestId: formData.get("contestId") ?? "",
    name: formData.get("name") ?? "",
    subtitle: formData.get("subtitle") ?? "",
    statement: formData.get("statement") ?? "",
    agreed: formData.get("agreed") === "on",
  });
  if (!parsed.success) return fieldsOf(parsed.error);
  const event = await getNominationEvent(String(slug));
  if (!event) return { error: FILE_MESSAGE.closed };

  const outcome = await writeNomination({
    organizationId: event.organizationId,
    eventId: event.id,
    userId: user.id,
    email: user.email,
    ...parsed.data,
  });
  if (outcome !== "ok")
    return { error: FILE_MESSAGE[outcome as Exclude<FileOutcome, "ok">] ?? "That could not be filed." };
  refresh();
  return { saved: true, message: "Nomination sent. The organizer will look at it." };
}

/** Switches nominations on or off for a draft event, with an optional closing time. */
export async function saveNominationSettingsAction(
  eventId: string,
  _previous: NominationState,
  formData: FormData,
): Promise<NominationState> {
  const access = await requireTenant("events:write");
  if (!idSchema.safeParse(eventId).success) return { error: "That event no longer exists." };
  const parsed = settingsSchema.safeParse({
    open: formData.get("open") === "on",
    closesAt: formData.get("closesAt") ?? "",
  });
  if (!parsed.success) return { error: "Check the closing time." };
  const closesAt = parsed.data.closesAt ? zonedToDate(parsed.data.closesAt, access.organization.timeZone) : null;
  if (parsed.data.open && closesAt && closesAt <= new Date())
    return { fieldErrors: { closesAt: "Pick a time that has not passed, or leave it empty." } };
  try {
    await withTenant(access, async (tx) => {
      const event = await lockEvent(tx, access.organizationId, eventId);
      if (!event) throw new NominationRuleError("That event no longer exists.");
      if (event.state !== "draft") throw new NominationRuleError("Nominations are taken while an event is a draft.");
      if (parsed.data.open && event.access === "code")
        throw new NominationRuleError(
          "With access codes nobody signs in, so nominations cannot be checked. Change who may vote first.",
        );
      await tx.event.update({
        where: { organizationId_id: { organizationId: access.organizationId, id: eventId } },
        data: { nominationsOpen: parsed.data.open, nominationsCloseAt: closesAt },
      });
      await recordAudit(tx, access, {
        action: parsed.data.open ? "nomination.opened" : "nomination.closed",
        entity: "nomination",
        entityId: eventId,
        data: { closes: closesAt?.toISOString() ?? null },
      });
    });
  } catch (error) {
    if (error instanceof NominationRuleError) return { error: error.message };
    throw error;
  }
  refresh();
  return { saved: true, message: parsed.data.open ? "Nominations are open." : "Nominations are off." };
}

/**
 * Accepts a nomination, which adds it to the ballot as a choice, or declines it. Possible while the ballot can still
 * change. A declined one may be accepted later.
 */
export async function decideNominationAction(
  eventId: string,
  nominationId: string,
  decision: Decision,
): Promise<NominationState> {
  const access = await requireTenant("events:write");
  if (!idSchema.safeParse(eventId).success || !idSchema.safeParse(nominationId).success)
    return { error: "That nomination no longer exists." };
  if (!DECISIONS.includes(decision)) return { error: "Accept or decline." };
  try {
    await withTenant(access, async (tx) => {
      const organizationId = access.organizationId;
      const event = await lockEvent(tx, organizationId, eventId);
      if (!event) throw new NominationRuleError("That event no longer exists.");
      if (!isEditable(event.state as EventState))
        throw new NominationRuleError("The ballot is locked once voting has opened.");
      const nomination = await getNomination(tx, organizationId, eventId, nominationId);
      if (!nomination) throw new NominationRuleError("That nomination no longer exists.");
      // Accepted and still on the ballot. If its choice was removed since, it may be decided again.
      if (nomination.status === "accepted" && nomination.optionId)
        throw new NominationRuleError("Already accepted. To take it off, remove the choice from the ballot.");

      let optionId: string | null = null;
      if (decision === "accept") {
        if (nomination.contest.method === "yes_no")
          throw new NominationRuleError("That question is now Yes or No, so it takes no names.");
        const where = { organizationId, contestId: nomination.contestId };
        if ((await tx.option.count({ where })) >= MAX_OPTIONS)
          throw new NominationRuleError(`A question holds at most ${MAX_OPTIONS} choices.`);
        const last = await tx.option.aggregate({ where, _max: { position: true } });
        const created = await tx.option.create({
          data: {
            organizationId,
            eventId,
            contestId: nomination.contestId,
            name: nomination.name,
            subtitle: nomination.subtitle,
            description: nomination.statement,
            position: (last._max.position ?? -1) + 1,
          },
          select: { id: true },
        });
        optionId = created.id;
      }
      await setNominationStatus(tx, access, nominationId, decision === "accept" ? "accepted" : "declined", optionId);
      await recordAudit(tx, access, {
        action: decision === "accept" ? "nomination.accepted" : "nomination.declined",
        entity: "nomination",
        entityId: nominationId,
        data: { name: nomination.name },
      });
    });
  } catch (error) {
    if (error instanceof NominationRuleError) return { error: error.message };
    throw error;
  }
  refresh();
  return { saved: true, message: decision === "accept" ? "Added to the ballot." : "Declined." };
}
