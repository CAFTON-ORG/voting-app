"use client";

import { BellRing, Send } from "lucide-react";

import { ConfirmButton } from "@/components/shared/confirm-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { EventState } from "@/features/events/types/core";

import { messageVotersAction } from "../actions/messages";
import type { MessageSummary } from "../repository/messages";
import { REMINDER_GAP_HOURS } from "../rules/message";

const people = (n: number) => (n === 1 ? "1 person" : `${n.toLocaleString("en-US")} people`);

/** Invitations and reminders for an event with a voter list: what has gone out, and the one button that fits now. */
export function NotifyVotersCard({
  eventId,
  state,
  summary,
  lastSent,
  configured,
}: {
  eventId: string;
  state: EventState;
  summary: MessageSummary;
  /** The time of the last email, already written in the organization's time zone. */
  lastSent: string | null;
  configured: boolean;
}) {
  const canInvite = state === "scheduled" || state === "open";
  const canRemind = state === "open";
  return (
    <Card>
      <CardHeader>
        <CardTitle>Email your voters</CardTitle>
        <CardDescription>
          {state === "draft"
            ? "Schedule or open voting first, so the link works."
            : `${people(summary.waiting)} on this list ${summary.waiting === 1 ? "has" : "have"} not voted yet.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <dl className="divide-y border-y">
          {[
            ["Sent", summary.sent],
            ["Waiting to send", summary.queued],
            ["Not delivered", summary.failed],
          ].map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-4 py-2">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {lastSent && <p className="text-muted-foreground text-sm">Last email sent {lastSent}.</p>}
        {!configured ? (
          <p className="text-muted-foreground text-sm">
            Email is not set up on this server, so share the voting link yourself. Setting <code>RESEND_API_KEY</code>{" "}
            and <code>MAIL_FROM</code> turns these buttons on.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            <ConfirmButton
              destructive={false}
              disabled={!canInvite || summary.toInvite === 0}
              title="Send invitations?"
              description={`${people(summary.toInvite)} who have not been invited get the voting link by email.`}
              confirmLabel="Send invitations"
              run={() => messageVotersAction(eventId, "invite")}
            >
              <Send aria-hidden="true" /> Invite {summary.toInvite > 0 ? summary.toInvite : ""}
            </ConfirmButton>
            <ConfirmButton
              variant="outline"
              destructive={false}
              disabled={!canRemind || summary.toRemind === 0}
              title="Send a reminder?"
              description={`${people(summary.toRemind)} who have not voted get a reminder. Nobody gets two within ${REMINDER_GAP_HOURS} hours.`}
              confirmLabel="Send reminder"
              run={() => messageVotersAction(eventId, "reminder")}
            >
              <BellRing aria-hidden="true" /> Remind non-voters
            </ConfirmButton>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
