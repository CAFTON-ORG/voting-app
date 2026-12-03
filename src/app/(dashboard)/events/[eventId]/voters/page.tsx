import type { Metadata } from "next";
import Link from "next/link";
import { Download, UsersRound } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ACCESS_INFO } from "@/features/events/rules/methods";
import { hasEnded, isEditable } from "@/features/events/rules/state";
import { can } from "@/features/tenancy/rules/permissions";
import { AddVotersForm } from "@/features/voters/components/add-voters-form";
import { NotifyVotersCard } from "@/features/voters/components/notify-voters-card";
import { VotersTable } from "@/features/voters/components/voters-table";
import { getMessageSummary } from "@/features/voters/repository/messages";
import { TurnoutTable } from "@/features/voters/components/turnout-table";
import { listTurnoutPage, listVotersPage } from "@/features/voters/repository/voters";
import { TURNOUT_TABLE, VOTERS_TABLE } from "@/features/voters/rules/table";
import { publicEventUrl } from "@/lib/public-url";
import { parseTableParams, searchParamsFromRecord } from "@/lib/table-params";
import { formatMoment } from "@/lib/time-zone";
import { cn } from "@/lib/utils";
import { isMailConfigured } from "@/server/mailer";

import { loadEvent } from "../load";

export const metadata: Metadata = { title: "Voters" };

export default async function EventVotersPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { access, event } = await loadEvent(params, "voters:read");
  if (event.access !== "list" && event.access !== "code") {
    const changeable = isEditable(event.state) && can(access.role, "events:write");
    // No list, but people have voted: show who, by address. Never when and never how.
    const turnout = await listTurnoutPage(
      access,
      parseTableParams(searchParamsFromRecord(await searchParams), TURNOUT_TABLE),
      event.id,
    );
    if (turnout.total > 0)
      return (
        <div className="grid gap-4">
          <p className="text-muted-foreground text-sm">
            Who may vote is set to “{ACCESS_INFO[event.access].label}”, so there is no list to manage. These are the
            people who voted, by address. Their choices are never linked to them.
          </p>
          <TurnoutTable page={turnout} />
        </div>
      );
    return (
      <Card>
        <EmptyState
          icon={UsersRound}
          title="This event has no voter list"
          description={`Who may vote is set to “${ACCESS_INFO[event.access].label}”, so there is nobody to list. ${
            changeable
              ? "To name your voters, change it to a voter list or access codes."
              : "It cannot be changed once voting has opened."
          }`}
          action={
            changeable ? (
              <Button render={<Link href={`/events/${event.id}/settings`}>Change who may vote</Link>} />
            ) : undefined
          }
        />
      </Card>
    );
  }
  const table = parseTableParams(searchParamsFromRecord(await searchParams), VOTERS_TABLE);
  const page = await listVotersPage(access, table, event.id);
  const canWrite = can(access.role, "voters:write");
  const mail =
    event.access === "list" && canWrite && !hasEnded(event.state) ? await getMessageSummary(access, event.id) : null;

  return (
    <div className="grid gap-6">
      {canWrite && !hasEnded(event.state) && (
        <div className={cn("grid items-start gap-6", mail && "xl:grid-cols-[minmax(0,1fr)_24rem]")}>
          <AddVotersForm
            eventId={event.id}
            eventName={event.name}
            byCode={event.access === "code"}
            address={publicEventUrl(event.slug)}
          />
          {mail && (
            <NotifyVotersCard
              eventId={event.id}
              state={event.state}
              summary={mail}
              lastSent={mail.lastSentAt ? formatMoment(mail.lastSentAt, access.organization.timeZone) : null}
              configured={isMailConfigured()}
            />
          )}
        </div>
      )}
      {event.votersErasedAt && (
        <p className="text-muted-foreground text-sm">
          Voter names and email addresses were erased {formatMoment(event.votersErasedAt, access.organization.timeZone)}
          .
        </p>
      )}
      <VotersTable
        page={page}
        powers={
          canWrite
            ? {
                edit: !hasEnded(event.state),
                newCode: event.access === "code" && !hasEnded(event.state),
                remove: isEditable(event.state),
              }
            : undefined
        }
        actions={
          event.voterCount > 0 && (
            <Button
              variant="outline"
              render={
                <a href={`/voters/export?event=${event.id}`}>
                  <Download aria-hidden="true" /> Download list (CSV)
                </a>
              }
            />
          )
        }
      />
    </div>
  );
}
