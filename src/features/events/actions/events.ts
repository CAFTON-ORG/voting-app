"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { assertWithinPlan } from "@/features/plans/services/limits";
import { recordAudit } from "@/features/tenancy/repository/audit";
import { requireTenant } from "@/lib/auth/dal";
import { idSchema } from "@/lib/input";
import { zonedToDate } from "@/lib/time-zone";
import { withTenant } from "@/server/tenant";

import { lockEvent } from "../repository/events";
import { pageSchema, parsePage } from "../rules/page";
import { COMMANDS, isEditable, type EventCommand } from "../rules/state";
import { createEventSchema, detailsSchema, eligibilitySchema, moment, scheduleSchema } from "../schemas/core";
import { createEvent, duplicateEvent, EventRuleError, runCommand, setSchedule } from "../services/events";
import { failure, fieldsOf, type EventActionState } from "../services/outcome";

/** Every screen that shows an event, including the public ones. */
function refresh() {
  revalidatePath("/events", "layout");
  revalidatePath("/dashboard", "layout");
  revalidatePath("/reports");
  revalidatePath("/vote", "layout");
  revalidatePath("/[slug]", "page");
}

const eventIdOf = (value: unknown) => {
  const parsed = idSchema.safeParse(value);
  if (!parsed.success) throw new EventRuleError("That event no longer exists.");
  return parsed.data;
};

export async function createEventAction(_previous: EventActionState, formData: FormData): Promise<EventActionState> {
  const access = await requireTenant("events:write");
  const parsed = createEventSchema.safeParse({
    name: formData.get("name") ?? "",
    template: formData.get("template") ?? "blank",
  });
  if (!parsed.success) return fieldsOf(parsed.error);
  let id: string;
  try {
    id = await createEvent(access, parsed.data.name, parsed.data.template);
  } catch (error) {
    return failure(error);
  }
  refresh();
  redirect(`/events/${id}/builder`);
}

export async function runCommandAction(
  eventId: string,
  command: EventCommand,
  input: { closesAt?: string; reason?: string } = {},
): Promise<EventActionState> {
  const rule = Object.hasOwn(COMMANDS, command) ? COMMANDS[command] : null;
  if (!rule) return { error: "Unknown action." };
  const access = await requireTenant(rule.permission);
  if (input.closesAt && !moment.safeParse(input.closesAt).success) return { error: "Enter the new closing time." };
  try {
    await runCommand(access, eventIdOf(eventId), command, {
      reason: input.reason,
      closesAt: input.closesAt ? zonedToDate(input.closesAt, access.organization.timeZone) : undefined,
    });
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { saved: true };
}

export async function scheduleAction(
  eventId: string,
  _previous: EventActionState,
  formData: FormData,
): Promise<EventActionState> {
  const access = await requireTenant("events:run");
  const parsed = scheduleSchema.safeParse({
    opensAt: formData.get("opensAt") || formData.get("closesAt") || "",
    closesAt: formData.get("closesAt") || "",
  });
  if (!parsed.success) return { error: "Set when voting opens and when it closes." };
  const zone = access.organization.timeZone;
  try {
    await setSchedule(access, eventIdOf(eventId), {
      opensAt: zonedToDate(parsed.data.opensAt, zone),
      closesAt: zonedToDate(parsed.data.closesAt, zone),
      reason: String(formData.get("reason") ?? ""),
    });
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { saved: true, message: "Voting times saved." };
}

export async function updateDetailsAction(
  eventId: string,
  _previous: EventActionState,
  formData: FormData,
): Promise<EventActionState> {
  const access = await requireTenant("events:write");
  const parsed = detailsSchema.safeParse({
    name: formData.get("name") ?? "",
    summary: formData.get("summary") ?? "",
    description: formData.get("description") ?? "",
    resultsVisibility: formData.get("resultsVisibility") ?? "private",
    showTurnout: formData.get("showTurnout") === "on",
  });
  if (!parsed.success) return fieldsOf(parsed.error);
  try {
    const id = eventIdOf(eventId);
    await withTenant(access, async (tx) => {
      const event = await lockEvent(tx, access.organizationId, id);
      if (!event) throw new EventRuleError("That event no longer exists.");
      if (event.state === "finalized") throw new EventRuleError("Results are final, so the event cannot change.");
      if (!isEditable(event.state as never) && parsed.data.name !== event.name)
        throw new EventRuleError("The name is locked once voting has opened.");
      await tx.event.update({
        where: { organizationId_id: { organizationId: access.organizationId, id } },
        data: parsed.data,
      });
      await recordAudit(tx, access, {
        action: "event.updated",
        entity: "event",
        entityId: id,
        data: { name: parsed.data.name, results: parsed.data.resultsVisibility },
      });
    });
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { saved: true };
}

export async function updateEligibilityAction(
  eventId: string,
  _previous: EventActionState,
  formData: FormData,
): Promise<EventActionState> {
  const access = await requireTenant("events:write");
  const parsed = eligibilitySchema.safeParse({
    access: formData.get("access") ?? "",
    allowedDomains: formData.get("allowedDomains") ?? "",
    quorum: formData.get("quorum") ?? "",
  });
  if (!parsed.success) return fieldsOf(parsed.error);
  try {
    const id = eventIdOf(eventId);
    await withTenant(access, async (tx) => {
      const event = await lockEvent(tx, access.organizationId, id);
      if (!event) throw new EventRuleError("That event no longer exists.");
      if (!isEditable(event.state as never)) throw new EventRuleError("Who may vote is locked once voting has opened.");
      const domains = parsed.data.access === "domain" ? parsed.data.allowedDomains : [];
      await tx.event.update({
        where: { organizationId_id: { organizationId: access.organizationId, id } },
        data: { access: parsed.data.access, allowedDomains: domains, quorum: parsed.data.quorum },
      });
      await recordAudit(tx, access, {
        action: "event.updated",
        entity: "event",
        entityId: id,
        data: { access: parsed.data.access, domains: domains.join(", "), quorum: parsed.data.quorum },
      });
    });
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { saved: true };
}

export async function updatePageAction(
  eventId: string,
  _previous: EventActionState,
  formData: FormData,
): Promise<EventActionState> {
  const access = await requireTenant("events:write");
  const parsed = pageSchema.safeParse({
    theme: formData.get("theme") ?? "",
    headline: formData.get("headline") ?? "",
    button: formData.get("button") ?? "",
    notice: formData.get("notice") ?? "",
    optionWord: formData.get("optionWord") ?? "",
    showChoices: formData.get("showChoices") === "on",
    choiceLayout: formData.get("choiceLayout") ?? "cards",
  });
  if (!parsed.success) return fieldsOf(parsed.error);
  try {
    const id = eventIdOf(eventId);
    await withTenant(access, async (tx) => {
      const event = await lockEvent(tx, access.organizationId, id);
      if (!event) throw new EventRuleError("That event no longer exists.");
      await tx.event.update({
        where: { organizationId_id: { organizationId: access.organizationId, id } },
        // The cover has its own upload; saving the wording keeps whatever photo is there.
        data: { page: { ...parsed.data, cover: parsePage(event.page).cover } },
      });
      await recordAudit(tx, access, { action: "event.page_updated", entity: "event", entityId: id });
    });
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { saved: true, message: "Voting page saved." };
}

export async function setArchivedAction(eventId: string, archived: boolean): Promise<EventActionState> {
  const access = await requireTenant("events:write");
  try {
    const id = eventIdOf(eventId);
    await withTenant(access, async (tx) => {
      const event = await lockEvent(tx, access.organizationId, id);
      if (!event) throw new EventRuleError("That event no longer exists.");
      if (archived && event.state !== "closed" && event.state !== "finalized")
        throw new EventRuleError("Only an event that has ended can be archived.");
      // A restored event counts as one in use again, unless its results are final.
      if (!archived && event.archivedAt && event.state !== "finalized")
        await assertWithinPlan(tx, access, "activeEvents");
      await tx.event.update({
        where: { organizationId_id: { organizationId: access.organizationId, id } },
        data: { archivedAt: archived ? new Date() : null },
      });
      await recordAudit(tx, access, {
        action: archived ? "event.archived" : "event.restored",
        entity: "event",
        entityId: id,
      });
    });
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { saved: true };
}

/** Switches how voters see the choices, from the ballot editor. The rest of the page's settings stay as they are. */
export async function setChoiceLayoutAction(eventId: string, layout: string): Promise<EventActionState> {
  const access = await requireTenant("events:write");
  const parsed = pageSchema.shape.choiceLayout.safeParse(layout);
  if (!parsed.success) return { error: "Pick photo cards or a list." };
  try {
    const id = eventIdOf(eventId);
    await withTenant(access, async (tx) => {
      const event = await lockEvent(tx, access.organizationId, id);
      if (!event) throw new EventRuleError("That event no longer exists.");
      await tx.event.update({
        where: { organizationId_id: { organizationId: access.organizationId, id } },
        data: { page: { ...parsePage(event.page), choiceLayout: parsed.data } },
      });
      await recordAudit(tx, access, { action: "event.page_updated", entity: "event", entityId: id });
    });
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { saved: true };
}

/** Copies an event into a new draft and opens it in the editor. */
export async function duplicateEventAction(eventId: string, copyVoters: boolean): Promise<EventActionState> {
  const access = await requireTenant("events:write");
  let id: string;
  try {
    id = await duplicateEvent(access, eventIdOf(eventId), copyVoters === true);
  } catch (error) {
    return failure(error);
  }
  refresh();
  redirect(`/events/${id}/builder`);
}

/** Deleting is for mistakes: an event that has received a ballot is kept for the record. */
export async function deleteEventAction(eventId: string): Promise<EventActionState> {
  const access = await requireTenant("events:write");
  try {
    const id = eventIdOf(eventId);
    await withTenant(access, async (tx) => {
      const event = await lockEvent(tx, access.organizationId, id);
      if (!event) throw new EventRuleError("That event no longer exists.");
      if (event.state === "open" || event.state === "paused")
        throw new EventRuleError("Close voting before deleting this event.");
      const votes = await tx.participation.count({ where: { organizationId: access.organizationId, eventId: id } });
      if (votes > 0) throw new EventRuleError("This event has ballots, so it can only be archived.");
      await tx.event.update({
        where: { organizationId_id: { organizationId: access.organizationId, id } },
        data: { deletedAt: new Date() },
      });
      await recordAudit(tx, access, {
        action: "event.deleted",
        entity: "event",
        entityId: id,
        data: { name: event.name },
      });
    });
  } catch (error) {
    return failure(error);
  }
  refresh();
  redirect("/events");
}
