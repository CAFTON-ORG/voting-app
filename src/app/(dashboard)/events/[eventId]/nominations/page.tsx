import type { Metadata } from "next";

import { CopyLink } from "@/components/shared/copy-link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isEditable } from "@/features/events/rules/state";
import { NominationSettings } from "@/features/nominations/components/nomination-settings";
import { NominationsTable } from "@/features/nominations/components/nominations-table";
import { listNominations } from "@/features/nominations/repository/nominations";
import { nominable, nominationStanding } from "@/features/nominations/rules/nomination";
import { publicEventUrl } from "@/lib/public-url";
import { dateToZonedInput } from "@/lib/time-zone";

import { loadEvent } from "../load";

export const metadata: Metadata = { title: "Nominations" };

export default async function NominationsPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { access, event } = await loadEvent(params, "events:write");
  const rows = await listNominations(access, event.id);
  const standing = nominationStanding(event);
  const zone = access.organization.timeZone;
  const questions = nominable(event.contests).length;

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="order-last grid gap-3 xl:order-first">
        <NominationsTable eventId={event.id} rows={rows} canDecide={isEditable(event.state)} />
        {rows.length > 0 && (
          <p className="text-muted-foreground text-sm">
            An accepted name is added to the ballot, where you can add a photo or change its wording.
          </p>
        )}
      </div>
      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Taking names</CardTitle>
            <CardDescription>Before the ballot is fixed.</CardDescription>
          </CardHeader>
          <CardContent>
            {standing === "past" ? (
              <p className="text-muted-foreground text-sm">
                Nominations ended when voting was scheduled or opened. They are taken while an event is a draft.
              </p>
            ) : standing === "unavailable" ? (
              <p className="text-muted-foreground text-sm">
                With access codes nobody signs in, so nominations cannot be checked. Change who may vote in Settings to
                use them.
              </p>
            ) : (
              <NominationSettings
                key={`${event.nominationsOpen}-${event.nominationsCloseAt?.getTime()}`}
                eventId={event.id}
                open={event.nominationsOpen}
                closesAt={dateToZonedInput(event.nominationsCloseAt, zone)}
                timeZone={zone}
              />
            )}
          </CardContent>
        </Card>
        {(standing === "open" || standing === "ended") && (
          <Card>
            <CardHeader>
              <CardTitle>Share the form</CardTitle>
              <CardDescription>
                {standing === "ended"
                  ? "The closing time has passed, so the form takes no more names."
                  : questions === 0
                    ? "Add a question to the ballot first: there is nothing to nominate for yet."
                    : "Send this address to the people who may nominate. Your website lists it too."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CopyLink url={`${publicEventUrl(event.slug)}/nominate`} label="Open form" />
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
