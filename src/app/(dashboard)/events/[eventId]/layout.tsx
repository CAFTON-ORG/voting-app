import type { ReactNode } from "react";

import { BackLink } from "@/components/shared/back-link";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { EventBadge } from "@/features/events/components/event-badge";
import { EventTabs } from "@/features/events/components/event-tabs";
import { StateActions } from "@/features/events/components/state-actions";
import { openingNotes, voterFacts } from "@/features/events/rules/readiness";
import { commandsFor } from "@/features/events/rules/state";
import { PLANS, planOf } from "@/features/plans/rules/plans";
import { permissionsFor } from "@/features/tenancy/rules/permissions";
import { publicEventPath } from "@/lib/public-url";

import { loadEvent } from "./load";

export default async function EventLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ eventId: string }>;
}) {
  const { access, event } = await loadEvent(params);
  const commands = commandsFor(event.state, permissionsFor(access.role));
  const notes = openingNotes({
    ...event,
    ...voterFacts(event),
    voterLimit: PLANS[planOf(access.organization.plan)].limits.votersPerEvent,
  });
  return (
    <>
      <BackLink href="/events">Events</BackLink>
      <PageHeader
        title={event.name}
        description={event.summary || undefined}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <EventBadge state={event.state} />
            {event.state !== "draft" && (
              <Button
                variant="ghost"
                render={
                  <a href={publicEventPath(event.slug)} target="_blank" rel="noopener noreferrer">
                    View page<span className="sr-only"> (opens in a new tab)</span>
                  </a>
                }
              />
            )}
            <StateActions eventId={event.id} commands={commands} notes={notes} />
          </div>
        }
      />
      <div className="mb-6">
        <EventTabs
          eventId={event.id}
          nominations={
            event.state === "draft" || event.nominations > 0 ? { pending: event.pendingNominations } : undefined
          }
        />
      </div>
      {children}
    </>
  );
}
