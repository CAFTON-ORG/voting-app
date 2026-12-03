import "server-only";

import { randomBytes } from "node:crypto";

import { getPlan } from "@/features/plans/repository/usage";
import { checkLimit } from "@/features/plans/rules/plans";
import { assertFeature, assertWithinPlan } from "@/features/plans/services/limits";
import { recordAudit } from "@/features/tenancy/repository/audit";
import { slugify } from "@/features/tenancy/rules/slug";
import { withTenant } from "@/server/tenant";
import type { TenantContext } from "@/server/tenant-context";

import { countUsableVoters, loadContests, lockEvent } from "../repository/events";
import { isAdvancedMethod, minimumOptions, YES_NO_OPTIONS } from "../rules/methods";
import { DEFAULT_PAGE, parsePage } from "../rules/page";
import { readiness } from "../rules/readiness";
import { checkWindow, COMMANDS, type EventCommand } from "../rules/state";
import { templateOf } from "../rules/templates";
import type { AccessMode } from "../types/core";

/** A rule the person ran into. The message is safe to show them. */
export class EventRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EventRuleError";
  }
}

const isUniqueViolation = (error: unknown) =>
  typeof error === "object" && error !== null && (error as { code?: unknown }).code === "P2002";

/**
 * Runs `create` with a free address made from the name. Addresses are unique across the platform, and another
 * organization's rows cannot be read, so it tries and, if the address is taken, tries another.
 */
async function withFreeAddress<T>(name: string, create: (slug: string) => Promise<T>): Promise<T> {
  const base = slugify(name).slice(0, 48).replace(/-+$/, "") || "vote";
  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = attempt === 0 && base.length >= 3 ? base : `${base}-${randomBytes(3).toString("hex")}`.slice(0, 60);
    try {
      return await create(slug);
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  throw new EventRuleError("That address is taken. Try a different name.");
}

/** Creates an event from a starting point, copying its questions. The address is made from the name. */
export async function createEvent(ctx: TenantContext, name: string, templateId: string): Promise<string> {
  const template = templateOf(templateId);
  return withFreeAddress(name, (slug) =>
    withTenant(ctx, async (tx) => {
      await assertWithinPlan(tx, ctx, "activeEvents");
      if (template.contests.some((c) => isAdvancedMethod(c.method))) await assertFeature(tx, ctx, "advanced_methods");

      const event = await tx.event.create({
        data: {
          organizationId: ctx.organizationId,
          slug,
          name,
          template: template.id,
          // A domain rule cannot be saved without a domain, so it starts as "any account" until one is added.
          access: template.access === "domain" ? "account" : template.access,
          resultsVisibility: template.resultsVisibility,
          page: { ...DEFAULT_PAGE, optionWord: template.optionWord, choiceLayout: template.choiceLayout ?? "cards" },
          createdBy: ctx.userId,
        },
        select: { id: true },
      });
      for (const [position, contest] of template.contests.entries()) {
        const maxChoices = contest.method === "ranked" || contest.method === "score" ? 100 : (contest.maxChoices ?? 1);
        const created = await tx.contest.create({
          data: {
            organizationId: ctx.organizationId,
            eventId: event.id,
            title: contest.title,
            method: contest.method,
            minChoices: contest.minChoices ?? 1,
            maxChoices,
            maxScore: contest.maxScore ?? 5,
            allowAbstain: contest.allowAbstain ?? false,
            passRule: contest.passRule ?? "none",
            position,
          },
          select: { id: true },
        });
        if (contest.method === "yes_no") {
          await tx.option.createMany({
            data: YES_NO_OPTIONS.map((label, index) => ({
              organizationId: ctx.organizationId,
              eventId: event.id,
              contestId: created.id,
              name: label,
              position: index,
            })),
          });
        }
      }
      await recordAudit(tx, ctx, {
        action: "event.created",
        entity: "event",
        entityId: event.id,
        data: { name, template: template.id },
      });
      return event.id;
    }),
  );
}

/**
 * A new draft with the same ballot, rules and page: next year's election, or the next round. Times, ballots and
 * results are never copied. Photos are not copied either, since each file belongs to one choice, and access codes
 * cannot be, since only their hashes exist.
 */
export async function duplicateEvent(ctx: TenantContext, eventId: string, copyVoters: boolean): Promise<string> {
  const source = await withTenant(ctx, (tx) =>
    tx.event.findFirst({
      where: { organizationId: ctx.organizationId, id: eventId, deletedAt: null },
      select: { name: true },
    }),
  );
  if (!source) throw new EventRuleError("That event no longer exists.");
  const name = `${source.name.slice(0, 112)} (copy)`;

  return withFreeAddress(name, (slug) =>
    withTenant(ctx, async (tx) => {
      await assertWithinPlan(tx, ctx, "activeEvents");
      const organizationId = ctx.organizationId;
      const from = await tx.event.findFirstOrThrow({ where: { organizationId, id: eventId } });
      const contests = await loadContests(tx, organizationId, eventId);
      if (contests.some((c) => isAdvancedMethod(c.method))) await assertFeature(tx, ctx, "advanced_methods");
      const event = await tx.event.create({
        data: {
          organizationId,
          slug,
          name,
          summary: from.summary,
          description: from.description,
          template: from.template,
          access: from.access,
          allowedDomains: from.allowedDomains,
          resultsVisibility: from.resultsVisibility,
          showTurnout: from.showTurnout,
          quorum: from.quorum,
          // The cover's file belongs to the event it was uploaded for, like the choice photos.
          page: { ...parsePage(from.page), cover: "" },
          createdBy: ctx.userId,
        },
        select: { id: true },
      });
      for (const [position, contest] of contests.entries()) {
        const created = await tx.contest.create({
          data: {
            organizationId,
            eventId: event.id,
            position,
            title: contest.title,
            description: contest.description,
            method: contest.method,
            minChoices: contest.minChoices,
            maxChoices: contest.maxChoices,
            maxScore: contest.maxScore,
            allowAbstain: contest.allowAbstain,
            passRule: contest.passRule,
          },
          select: { id: true },
        });
        const standing = contest.options.filter((o) => !o.withdrawn);
        if (standing.length > 0)
          await tx.option.createMany({
            data: standing.map((o, index) => ({
              organizationId,
              eventId: event.id,
              contestId: created.id,
              name: o.name,
              subtitle: o.subtitle,
              description: o.description,
              position: index,
            })),
          });
      }
      let voters = 0;
      if (copyVoters && from.access === "list" && !from.votersErasedAt) {
        const rows = await tx.voter.findMany({
          where: { organizationId, eventId },
          select: { name: true, email: true, groupLabel: true },
          orderBy: { createdAt: "asc" },
        });
        const limit = checkLimit(await getPlan(tx, ctx), "votersPerEvent", 0, rows.length);
        if (!limit.ok) throw new EventRuleError(limit.error);
        voters = (
          await tx.voter.createMany({ data: rows.map((row) => ({ ...row, organizationId, eventId: event.id })) })
        ).count;
      }
      await recordAudit(tx, ctx, {
        action: "event.copied",
        entity: "event",
        entityId: event.id,
        data: { name, from: eventId, voters },
      });
      return event.id;
    }),
  );
}

const PAST: Record<EventCommand, string> = {
  open: "event.opened",
  pause: "event.paused",
  resume: "event.resumed",
  close: "event.closed",
  reopen: "event.reopened",
  finalize: "event.finalized",
  unschedule: "event.unscheduled",
};

/**
 * One change of state, checked and made in one transaction with its audit event. The caller has already checked the
 * permission the command needs.
 */
export async function runCommand(
  ctx: TenantContext,
  eventId: string,
  command: EventCommand,
  input: { closesAt?: Date; reason?: string } = {},
): Promise<void> {
  await withTenant(ctx, async (tx) => {
    const event = await lockEvent(tx, ctx.organizationId, eventId);
    if (!event) throw new EventRuleError("That event no longer exists.");
    if (!(COMMANDS[command].from as readonly string[]).includes(event.state))
      throw new EventRuleError("The event has already changed. Reload the page and try again.");
    if (event.archivedAt) throw new EventRuleError("This event is archived. Restore it first.");
    const now = new Date();
    const where = { organizationId_id: { organizationId: ctx.organizationId, id: eventId } };
    const note: Record<string, string> = {};

    if (command === "open") {
      const contests = await loadContests(tx, ctx.organizationId, eventId);
      const voterCount = await countUsableVoters(tx, ctx.organizationId, eventId, event.access);
      const check = readiness({
        contests,
        access: event.access as AccessMode,
        voterCount,
        closesAt: event.closesAt,
      });
      if (!check.ready) {
        const missing = check.items.filter((i) => !i.done && i.key !== "window").map((i) => i.label);
        throw new EventRuleError(`Not ready yet: ${missing.join("; ")}.`);
      }
      if (event.closesAt && event.closesAt <= now)
        throw new EventRuleError("The closing time has passed. Change it before opening voting.");
      // Opening early starts the window now, so the record says when voting really started.
      const opensAt = event.opensAt && event.opensAt <= now ? event.opensAt : now;
      // Voting has begun, so the ballot takes no more names.
      await tx.event.update({ where, data: { state: "open", opensAt, nominationsOpen: false } });
    } else if (command === "pause") {
      await tx.event.update({ where, data: { state: "paused" } });
    } else if (command === "resume") {
      await tx.event.update({ where, data: { state: "open" } });
    } else if (command === "close") {
      await tx.event.update({ where, data: { state: "closed" } });
      // Same transaction: voters have finished (they hold a shared lock while casting) and nothing can slip in.
      await tx.$executeRaw`SELECT seal_event(${eventId}::uuid)`;
    } else if (command === "unschedule") {
      await tx.event.update({ where, data: { state: "draft", opensAt: null, closesAt: null } });
    } else if (command === "reopen") {
      const reason = input.reason?.trim() ?? "";
      if (reason.length < 5) throw new EventRuleError("Say why voting is being reopened.");
      const window = checkWindow(now, input.closesAt ?? null, now);
      if (!window.ok) throw new EventRuleError(window.error);
      // A choice withdrawn after closing must not leave a question nobody can answer once voting is open again.
      const contests = await loadContests(tx, ctx.organizationId, eventId);
      if (contests.some((c) => c.options.filter((o) => !o.withdrawn).length < minimumOptions(c)))
        throw new EventRuleError("A question no longer has enough choices. Restore a withdrawn choice first.");
      await tx.event.update({ where, data: { state: "open", closesAt: input.closesAt, sealedAt: null } });
      note.reason = reason.slice(0, 300);
    } else if (command === "finalize") {
      await tx.$executeRaw`SELECT seal_event(${eventId}::uuid)`;
      await tx.event.update({ where, data: { state: "finalized", finalizedAt: now } });
    }

    await recordAudit(tx, ctx, { action: PAST[command], entity: "event", entityId: eventId, data: note });
  });
}

/** Sets or changes the voting window. While voting is live only the closing time moves, and a reason is kept. */
export async function setSchedule(
  ctx: TenantContext,
  eventId: string,
  input: { opensAt: Date; closesAt: Date; reason: string },
): Promise<void> {
  await withTenant(ctx, async (tx) => {
    const event = await lockEvent(tx, ctx.organizationId, eventId);
    if (!event) throw new EventRuleError("That event no longer exists.");
    const now = new Date();
    const live = event.state === "open" || event.state === "paused";
    if (!live && event.state !== "draft" && event.state !== "scheduled")
      throw new EventRuleError("Voting has ended, so the times cannot change. Reopen it instead.");
    const opensAt = live ? (event.opensAt ?? now) : input.opensAt;
    const window = checkWindow(opensAt, input.closesAt, now);
    if (!window.ok) throw new EventRuleError(window.error);
    const reason = input.reason.trim();
    // Setting a first closing time needs no explanation; moving one that voters already know does.
    if (live && event.closesAt && reason.length < 5) throw new EventRuleError("Say why the closing time is changing.");
    if (!live && opensAt <= now) throw new EventRuleError("Opening time must be in the future.");
    await tx.event.update({
      where: { organizationId_id: { organizationId: ctx.organizationId, id: eventId } },
      // Setting a time for voting ends nominations; they do not come back by themselves if the time is removed.
      data: { opensAt, closesAt: input.closesAt, ...(live ? {} : { state: "scheduled", nominationsOpen: false }) },
    });
    await recordAudit(tx, ctx, {
      action: event.state === "draft" ? "event.scheduled" : "event.rescheduled",
      entity: "event",
      entityId: eventId,
      data: {
        previousClose: event.closesAt?.toISOString() ?? null,
        closes: input.closesAt.toISOString(),
        ...(live ? { reason: reason.slice(0, 300) } : {}),
      },
    });
  });
}
