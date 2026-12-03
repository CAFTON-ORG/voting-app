import "server-only";

import { withSystem, withTenant } from "@/server/tenant";
import type { TenantContext, Tx } from "@/server/tenant-context";

import { REMINDER_GAP_HOURS, type MessageKind } from "../rules/message";

/** People who have an address that can be written to and have not voted. */
const reachable = (organizationId: string, eventId: string) => ({
  organizationId,
  eventId,
  email: { not: null },
  NOT: { email: { endsWith: "@erased.invalid" } },
  participations: { none: {} },
});

/**
 * Who a message of this kind would go to now: never an invitation or the results twice, never two reminders close
 * together. The results go to people who have voted too; when only voters may read them, to those alone.
 */
const recipients = (organizationId: string, eventId: string, kind: MessageKind, now: Date, votersOnly = false) => ({
  ...reachable(organizationId, eventId),
  ...(kind === "results" ? { participations: votersOnly ? { some: {} } : undefined } : {}),
  messages: {
    none:
      kind !== "reminder"
        ? { kind, status: { in: ["queued", "sending", "sent"] } }
        : {
            kind,
            OR: [
              { status: { in: ["queued", "sending"] } },
              { status: "sent", sentAt: { gt: new Date(now.getTime() - REMINDER_GAP_HOURS * 3_600_000) } },
            ],
          },
  },
});

async function onlyVotersSee(tx: Tx, organizationId: string, eventId: string) {
  const event = await tx.event.findFirst({
    where: { organizationId, id: eventId },
    select: { resultsVisibility: true },
  });
  return event?.resultsVisibility === "voters";
}

export interface MessageSummary {
  /** Listed voters with an address who have not voted. */
  waiting: number;
  /** How many each button would email now. */
  toInvite: number;
  toRemind: number;
  toAnnounce: number;
  sent: number;
  queued: number;
  failed: number;
  lastSentAt: Date | null;
}

export async function getMessageSummary(ctx: TenantContext, eventId: string): Promise<MessageSummary> {
  return withTenant(ctx, async (tx) => {
    const organizationId = ctx.organizationId;
    const now = new Date();
    const waiting = await tx.voter.count({ where: reachable(organizationId, eventId) });
    const toInvite = await tx.voter.count({ where: recipients(organizationId, eventId, "invite", now) });
    const toRemind = await tx.voter.count({ where: recipients(organizationId, eventId, "reminder", now) });
    const votersOnly = await onlyVotersSee(tx, organizationId, eventId);
    const toAnnounce = await tx.voter.count({
      where: recipients(organizationId, eventId, "results", now, votersOnly),
    });
    const states = await tx.voterMessage.groupBy({
      by: ["status"],
      where: { organizationId, eventId },
      _count: { _all: true },
      _max: { sentAt: true },
    });
    const of = (...names: string[]) =>
      states.filter((s) => names.includes(s.status)).reduce((sum, s) => sum + s._count._all, 0);
    return {
      waiting,
      toInvite,
      toRemind,
      toAnnounce,
      sent: of("sent"),
      queued: of("queued", "sending"),
      failed: of("failed"),
      lastSentAt: states.find((s) => s.status === "sent")?._max.sentAt ?? null,
    };
  });
}

/** Adds one message for everyone due one. Returns how many. Call inside the transaction that records it. */
export async function queueMessages(
  tx: Tx,
  organizationId: string,
  eventId: string,
  kind: MessageKind,
): Promise<number> {
  const due = await tx.voter.findMany({
    where: recipients(
      organizationId,
      eventId,
      kind,
      new Date(),
      kind === "results" && (await onlyVotersSee(tx, organizationId, eventId)),
    ),
    select: { id: true },
  });
  if (due.length === 0) return 0;
  const added = await tx.voterMessage.createMany({
    data: due.map((voter) => ({ organizationId, eventId, voterId: voter.id, kind })),
    // Someone pressing the button at the same moment has already queued these.
    skipDuplicates: true,
  });
  return added.count;
}

export interface ClaimedMessage {
  message_id: string;
  org_id: string;
  message_kind: string;
  email: string;
  voter_name: string;
  organization_name: string;
  time_zone: string;
  event_name: string;
  event_slug: string;
  event_state: string;
  opens_at: Date | null;
  closes_at: Date | null;
}

/** The next messages to send, from any organization, marked as being sent. For the sender only. */
export async function claimMessages(limit: number): Promise<ClaimedMessage[]> {
  return withSystem((tx) => tx.$queryRaw<ClaimedMessage[]>`SELECT * FROM claim_voter_messages(${limit}::integer)`);
}

export async function finishMessage(
  organizationId: string,
  messageId: string,
  result: { sent: boolean; retry: boolean; error: string | null },
): Promise<void> {
  await withSystem(
    (tx) => tx.$executeRaw`SELECT finish_voter_message(
      ${organizationId}::uuid, ${messageId}::uuid, ${result.sent}, ${result.retry}, ${result.error})`,
  );
}
