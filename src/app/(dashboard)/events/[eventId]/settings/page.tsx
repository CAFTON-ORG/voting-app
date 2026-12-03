import type { Metadata } from "next";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CopyEvent, DetailsForm, EligibilityForm, EventDanger } from "@/features/events/components/event-forms";
import { hasEnded, isEditable, isLive } from "@/features/events/rules/state";
import { can } from "@/features/tenancy/rules/permissions";
import { EraseVoterDetails } from "@/features/voters/components/erase-voter-details";
import { formatMoment } from "@/lib/time-zone";

import { loadEvent } from "../load";

export const metadata: Metadata = { title: "Event settings" };

export default async function EventSettingsPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { access, event } = await loadEvent(params, "events:write");
  const editable = isEditable(event.state);
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
          <CardDescription>What voters read about this event.</CardDescription>
        </CardHeader>
        <CardContent>
          {event.state === "finalized" ? (
            <p className="text-muted-foreground text-sm">Results are final, so the details cannot change.</p>
          ) : (
            <DetailsForm eventId={event.id} event={event} nameLocked={!editable} />
          )}
        </CardContent>
      </Card>
      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Eligibility</CardTitle>
            <CardDescription>Each eligible person can vote once.</CardDescription>
          </CardHeader>
          <CardContent>
            <EligibilityForm
              eventId={event.id}
              access={event.access}
              allowedDomains={event.allowedDomains}
              quorum={event.quorum}
              locked={!editable}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Run it again</CardTitle>
            <CardDescription>For the next round, term or year.</CardDescription>
          </CardHeader>
          <CardContent>
            <CopyEvent eventId={event.id} withVoters={event.access === "list" && event.voterCount > 0} />
          </CardContent>
        </Card>
        {event.state === "finalized" && can(access.role, "events:finalize") && (
          <Card>
            <CardHeader>
              <CardTitle>Voter privacy</CardTitle>
              <CardDescription>Keep names and emails only as long as you need them.</CardDescription>
            </CardHeader>
            <CardContent>
              {event.votersErasedAt ? (
                <p className="text-muted-foreground text-sm">
                  Erased {formatMoment(event.votersErasedAt, access.organization.timeZone)}.
                </p>
              ) : (
                <EraseVoterDetails eventId={event.id} />
              )}
            </CardContent>
          </Card>
        )}
        <Card>
          <CardHeader>
            <CardTitle>Archive or delete</CardTitle>
          </CardHeader>
          <CardContent>
            <EventDanger
              eventId={event.id}
              archived={event.archived}
              canArchive={hasEnded(event.state)}
              canDelete={!isLive(event.state) && event.ballots === 0}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
