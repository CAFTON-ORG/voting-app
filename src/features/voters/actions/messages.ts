"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";

import { lockEvent } from "@/features/events/repository/events";
import { recordAudit } from "@/features/tenancy/repository/audit";
import { requireTenant } from "@/lib/auth/dal";
import { idSchema } from "@/lib/input";
import { isMailConfigured } from "@/server/mailer";
import { rateLimit } from "@/server/rate-limit";
import { withTenant } from "@/server/tenant";

import { queueMessages } from "../repository/messages";
import { isMessageKind, type MessageKind } from "../rules/message";
import { deliverVoterMessages } from "../services/deliver";

export interface MessageState {
  saved?: true;
  error?: string;
  message?: string;
}

class MessageRuleError extends Error {}

/** When each email makes sense, and what to say when it does not. */
const WHEN: Record<MessageKind, { states: string[]; otherwise: string; nobody: string }> = {
  invite: {
    states: ["scheduled", "open"],
    otherwise: "Invitations can be sent once voting is scheduled or open.",
    nobody: "Everyone waiting has already been invited.",
  },
  reminder: {
    states: ["open"],
    otherwise: "Reminders can be sent while voting is open.",
    nobody: "Everyone due a reminder has had one.",
  },
  results: {
    states: ["finalized"],
    otherwise: "Results can be sent once they are final.",
    nobody: "Everyone due the results has been sent them.",
  },
};

/**
 * Queues an invitation, a reminder or the results for the listed voters who are due one, and starts sending after the
 * answer has gone back. The scheduled job sends whatever is left.
 */
export async function messageVotersAction(eventId: string, kind: string): Promise<MessageState> {
  const access = await requireTenant("voters:write");
  if (!idSchema.safeParse(eventId).success) return { error: "That event no longer exists." };
  if (!isMessageKind(kind)) return { error: "Unknown message." };
  if (!isMailConfigured()) return { error: "Email is not set up on this server yet." };
  const limit = await rateLimit(`voter-mail:${access.organizationId}`, { limit: 10, windowMs: 60 * 60_000 });
  if (!limit.allowed) return { error: "Too many emails were started in the last hour. Please try again later." };

  let queued: number;
  try {
    queued = await withTenant(access, async (tx) => {
      const event = await lockEvent(tx, access.organizationId, eventId);
      if (!event) throw new MessageRuleError("That event no longer exists.");
      if (event.access !== "list")
        throw new MessageRuleError("Emails go to a voter list. This event does not use one.");
      if (!WHEN[kind].states.includes(event.state)) throw new MessageRuleError(WHEN[kind].otherwise);
      if (kind === "results" && event.resultsVisibility === "private")
        throw new MessageRuleError("Results are set to your team only. Change who can see them first.");
      const added = await queueMessages(tx, access.organizationId, eventId, kind);
      if (added === 0) throw new MessageRuleError(WHEN[kind].nobody);
      await recordAudit(tx, access, {
        action: "voters.messaged",
        entity: "voter",
        entityId: eventId,
        data: { kind, queued: added },
      });
      return added;
    });
  } catch (error) {
    if (error instanceof MessageRuleError) return { error: error.message };
    throw error;
  }
  after(() => deliverVoterMessages().catch((error) => console.error("Sending voter emails failed:", error)));
  revalidatePath("/events", "layout");
  return { saved: true, message: `Sending ${queued} email${queued === 1 ? "" : "s"}.` };
}
