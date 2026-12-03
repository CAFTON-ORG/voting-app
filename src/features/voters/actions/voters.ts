"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { lockEvent } from "@/features/events/repository/events";
import { getPlan } from "@/features/plans/repository/usage";
import { checkLimit } from "@/features/plans/rules/plans";
import { recordAudit } from "@/features/tenancy/repository/audit";
import { requireTenant } from "@/lib/auth/dal";
import { idSchema } from "@/lib/input";
import { withTenant } from "@/server/tenant";
import type { Tx } from "@/server/tenant-context";

import { eraseVoterDetails, setCodes } from "../repository/voters";
import { formatCode } from "../rules/codes";
import { MAX_ROWS_PER_IMPORT, parseVoters, type VoterInput } from "../rules/import";
import { hashCode, newAccessCode } from "../services/codes";

export interface IssuedCode {
  name: string;
  email: string | null;
  code: string;
}

export interface VotersState {
  saved?: true;
  error?: string;
  message?: string;
  /** Shown once, straight after they are made: only their hashes are stored. */
  codes?: IssuedCode[];
}

class VoterRuleError extends Error {}

const refresh = () => {
  revalidatePath("/events", "layout");
  revalidatePath("/voters");
  revalidatePath("/dashboard");
};

/**
 * Adds voters to an event: pasted lines, or a number of unnamed access codes. Voters may be added while voting is
 * open (late registration), never after it ends.
 */
export async function addVotersAction(
  eventId: string,
  _previous: VotersState,
  formData: FormData,
): Promise<VotersState> {
  const access = await requireTenant("voters:write");
  if (!idSchema.safeParse(eventId).success) return { error: "That event no longer exists." };
  const text = String(formData.get("voters") ?? "").slice(0, 600_000);
  const blankCount = Number(formData.get("count") ?? 0);
  try {
    const result = await withTenant(access, async (tx) => {
      const event = await lockEvent(tx, access.organizationId, eventId);
      if (!event) throw new VoterRuleError("That event no longer exists.");
      if (event.state === "closed" || event.state === "finalized")
        throw new VoterRuleError("Voting has ended, so voters can no longer be added.");
      if (event.access !== "list" && event.access !== "code")
        throw new VoterRuleError("This event does not use a voter list. Change who may vote in its settings.");
      const byCode = event.access === "code";

      let rows: VoterInput[];
      if (byCode && Number.isInteger(blankCount) && blankCount > 0) {
        if (blankCount > MAX_ROWS_PER_IMPORT)
          throw new VoterRuleError(`Make at most ${MAX_ROWS_PER_IMPORT} codes at a time.`);
        rows = Array.from({ length: blankCount }, () => ({ name: "", email: null, group: "" }));
      } else {
        const parsed = parseVoters(text, !byCode);
        if (parsed.problems.length > 0) throw new VoterRuleError(parsed.problems.slice(0, 3).join(" "));
        rows = parsed.rows;
      }
      if (rows.length === 0) throw new VoterRuleError("Add at least one voter.");

      // People already on the list are left as they are.
      const emails = rows.flatMap((r) => (r.email ? [r.email] : []));
      const existing = new Set(
        (
          await tx.voter.findMany({
            where: { organizationId: access.organizationId, eventId, email: { in: emails } },
            select: { email: true },
          })
        ).map((r) => r.email),
      );
      const fresh = rows.filter((r) => !r.email || !existing.has(r.email));
      if (fresh.length === 0) throw new VoterRuleError("Everyone on that list is already a voter.");

      const current = await tx.voter.count({ where: { organizationId: access.organizationId, eventId } });
      const limit = checkLimit(await getPlan(tx, access), "votersPerEvent", current, fresh.length);
      if (!limit.ok) throw new VoterRuleError(limit.error);

      const codes: IssuedCode[] = [];
      const data = fresh.map((row) => {
        const code = byCode ? newAccessCode() : null;
        if (code) codes.push({ name: row.name, email: row.email, code: formatCode(code) });
        return {
          organizationId: access.organizationId,
          eventId,
          name: row.name,
          email: row.email,
          groupLabel: row.group,
          codeHash: code ? hashCode(eventId, code) : null,
          codeHint: code ? code.slice(-3) : null,
        };
      });
      await tx.voter.createMany({ data });
      await recordAudit(tx, access, {
        action: "voters.added",
        entity: "voter",
        entityId: eventId,
        data: { added: fresh.length, skipped: rows.length - fresh.length },
      });
      return { added: fresh.length, skipped: rows.length - fresh.length, codes };
    });
    refresh();
    const skipped = result.skipped ? ` ${result.skipped} already on the list.` : "";
    return {
      saved: true,
      message: `${result.added} voter${result.added === 1 ? "" : "s"} added.${skipped}`,
      ...(result.codes.length > 0 ? { codes: result.codes } : {}),
    };
  } catch (error) {
    if (error instanceof VoterRuleError) return { error: error.message };
    throw error;
  }
}

export async function removeVoterAction(eventId: string, voterId: string): Promise<VotersState> {
  const access = await requireTenant("voters:write");
  if (!idSchema.safeParse(eventId).success || !idSchema.safeParse(voterId).success)
    return { error: "That voter no longer exists." };
  try {
    await withTenant(access, async (tx) => {
      const event = await lockEvent(tx, access.organizationId, eventId);
      if (!event) throw new VoterRuleError("That event no longer exists.");
      if (event.state !== "draft" && event.state !== "scheduled")
        throw new VoterRuleError("Voters cannot be removed once voting has opened.");
      const where = { organizationId: access.organizationId, eventId, id: voterId };
      const voter = await tx.voter.findFirst({ where, select: { email: true, name: true } });
      if (!voter) throw new VoterRuleError("That voter no longer exists.");
      await tx.voter.deleteMany({ where });
      await recordAudit(tx, access, { action: "voter.removed", entity: "voter", entityId: voterId });
    });
  } catch (error) {
    if (error instanceof VoterRuleError) return { error: error.message };
    throw error;
  }
  refresh();
  return { saved: true };
}

/** Replaces the codes of everyone who has not voted, for lost or leaked code sheets. The old codes stop working. */
export async function reissueCodesAction(eventId: string): Promise<VotersState> {
  const access = await requireTenant("voters:write");
  if (!idSchema.safeParse(eventId).success) return { error: "That event no longer exists." };
  try {
    const codes = await withTenant(access, async (tx) => {
      const event = await lockEvent(tx, access.organizationId, eventId);
      if (!event || event.access !== "code") throw new VoterRuleError("This event does not use access codes.");
      if (event.state === "closed" || event.state === "finalized")
        throw new VoterRuleError("Voting has ended, so new codes would not work.");
      const waiting = await tx.voter.findMany({
        where: { organizationId: access.organizationId, eventId, participations: { none: {} } },
        select: { id: true, name: true, email: true },
        orderBy: { createdAt: "asc" },
      });
      if (waiting.length === 0) throw new VoterRuleError("Everyone on the list has already voted.");
      const fresh = waiting.map((voter) => ({ ...voter, code: newAccessCode() }));
      await setCodes(
        tx,
        access.organizationId,
        fresh.map(({ id, code }) => ({ id, codeHash: hashCode(eventId, code), codeHint: code.slice(-3) })),
      );
      const issued: IssuedCode[] = fresh.map(({ name, email, code }) => ({ name, email, code: formatCode(code) }));
      await recordAudit(tx, access, {
        action: "voters.codes_issued",
        entity: "voter",
        entityId: eventId,
        data: { count: issued.length },
      });
      return issued;
    });
    refresh();
    return { saved: true, message: `${codes.length} new codes made.`, codes };
  } catch (error) {
    if (error instanceof VoterRuleError) return { error: error.message };
    throw error;
  }
}

/** Erases voters' names and email addresses from an event whose results are final. It cannot be undone. */
export async function eraseVoterDetailsAction(eventId: string): Promise<VotersState> {
  const access = await requireTenant("events:finalize");
  if (!idSchema.safeParse(eventId).success) return { error: "That event no longer exists." };
  try {
    await withTenant(access, async (tx) => {
      const erased = await eraseVoterDetails(tx, eventId);
      if (erased < 0) throw new VoterRuleError("Details can be erased once, after the results are final.");
      await recordAudit(tx, access, { action: "voters.details_erased", entity: "voter", entityId: eventId });
    });
  } catch (error) {
    if (error instanceof VoterRuleError) return { error: error.message };
    throw error;
  }
  refresh();
  return { saved: true, message: "Voter details erased." };
}

const voterDetails = z.object({
  name: z.string().trim().max(120, "Keep the name under 120 characters."),
  email: z.union([z.literal(""), z.email("Enter a valid email address.").max(254)]),
  group: z.string().trim().max(60, "Keep the group under 60 characters."),
});

/** A voter who may still be changed: the event has not ended and they have not voted. Locks the event. */
async function changeableVoter(tx: Tx, organizationId: string, eventId: string, voterId: string) {
  const event = await lockEvent(tx, organizationId, eventId);
  if (!event) throw new VoterRuleError("That event no longer exists.");
  if (event.state === "closed" || event.state === "finalized")
    throw new VoterRuleError("Voting has ended, so the list can no longer change.");
  const voter = await tx.voter.findFirst({
    where: { organizationId, eventId, id: voterId },
    select: { name: true, email: true, _count: { select: { participations: true } } },
  });
  if (!voter) throw new VoterRuleError("That voter no longer exists.");
  if (voter._count.participations > 0)
    throw new VoterRuleError("This person has voted, so their entry stays as it was.");
  return { event, voter };
}

/** Corrects one voter's name, email or group. */
export async function updateVoterAction(
  eventId: string,
  voterId: string,
  _previous: VotersState,
  formData: FormData,
): Promise<VotersState> {
  const access = await requireTenant("voters:write");
  if (!idSchema.safeParse(eventId).success || !idSchema.safeParse(voterId).success)
    return { error: "That voter no longer exists." };
  const parsed = voterDetails.safeParse({
    name: formData.get("name") ?? "",
    email: String(formData.get("email") ?? "").trim(),
    group: formData.get("group") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };
  const email = parsed.data.email.toLowerCase() || null;
  try {
    await withTenant(access, async (tx) => {
      const organizationId = access.organizationId;
      const { event, voter } = await changeableVoter(tx, organizationId, eventId, voterId);
      if (event.access === "list" && !email) throw new VoterRuleError("A voter list needs an email for everyone.");
      // Once ballots are arriving, a new address would hand this person's vote to someone else.
      const live = event.state === "open" || event.state === "paused";
      if (live && event.access === "list" && email !== voter.email)
        throw new VoterRuleError(
          "Addresses are fixed once voting has opened. Names and groups can still be corrected.",
        );
      if (email) {
        const taken = await tx.voter.findFirst({
          where: { organizationId, eventId, email, id: { not: voterId } },
          select: { id: true },
        });
        if (taken) throw new VoterRuleError("Another voter on this list already has that email.");
      }
      await tx.voter.updateMany({
        where: { organizationId, id: voterId },
        data: { name: parsed.data.name, email, groupLabel: parsed.data.group },
      });
      await recordAudit(tx, access, {
        action: "voter.updated",
        entity: "voter",
        entityId: voterId,
        data: { fromName: voter.name, fromEmail: voter.email, toName: parsed.data.name, toEmail: email },
      });
    });
  } catch (error) {
    if (error instanceof VoterRuleError) return { error: error.message };
    throw error;
  }
  refresh();
  return { saved: true, message: "Voter updated." };
}

/** A new code for one person, for a lost or shared slip. Their old code stops working; nobody else's changes. */
export async function renewCodeAction(eventId: string, voterId: string): Promise<VotersState> {
  const access = await requireTenant("voters:write");
  if (!idSchema.safeParse(eventId).success || !idSchema.safeParse(voterId).success)
    return { error: "That voter no longer exists." };
  try {
    const issued = await withTenant(access, async (tx) => {
      const { event, voter } = await changeableVoter(tx, access.organizationId, eventId, voterId);
      if (event.access !== "code") throw new VoterRuleError("This event does not use access codes.");
      const code = newAccessCode();
      await setCodes(tx, access.organizationId, [
        { id: voterId, codeHash: hashCode(eventId, code), codeHint: code.slice(-3) },
      ]);
      await recordAudit(tx, access, {
        action: "voters.codes_issued",
        entity: "voter",
        entityId: eventId,
        data: { count: 1 },
      });
      return { name: voter.name, email: voter.email, code: formatCode(code) };
    });
    refresh();
    return { saved: true, codes: [issued] };
  } catch (error) {
    if (error instanceof VoterRuleError) return { error: error.message };
    throw error;
  }
}
