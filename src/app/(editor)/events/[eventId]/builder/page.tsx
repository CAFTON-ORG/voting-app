import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";

import { BallotEditor } from "@/features/events/components/ballot-editor/ballot-editor";
import { getEvent } from "@/features/events/repository/events";
import { parsePage } from "@/features/events/rules/page";
import { openingNotes, voterFacts } from "@/features/events/rules/readiness";
import { commandsFor, isEditable, isLive } from "@/features/events/rules/state";
import { planAllows } from "@/features/plans/rules/features";
import { PLANS, planOf } from "@/features/plans/rules/plans";
import { getLogoState } from "@/features/tenancy/repository/organizations";
import { can, permissionsFor } from "@/features/tenancy/rules/permissions";
import { requireTenant } from "@/lib/auth/dal";
import { idSchema } from "@/lib/input";
import { publicEventUrl } from "@/lib/public-url";
import { publicMediaUrl } from "@/lib/storage";
import { dateToZonedInput } from "@/lib/time-zone";

export const metadata: Metadata = { title: "Event editor" };

export default async function BuilderPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const access = await requireTenant("events:read");
  const { eventId } = await params;
  const event = idSchema.safeParse(eventId).success ? await getEvent(access, eventId) : null;
  if (!event) notFound();
  const logo = await getLogoState(access);
  const url = publicEventUrl(event.slug);
  const qr = await QRCode.toDataURL(url, { margin: 1, width: 480 });
  const { organization, role } = access;
  const canWrite = can(role, "events:write");
  const canSchedule = can(role, "events:run") && (isEditable(event.state) || isLive(event.state));

  return (
    <BallotEditor
      key={event.id}
      eventId={event.id}
      state={event.state}
      initialTab={(await searchParams).tab ?? "ballot"}
      logoUrl={publicMediaUrl(logo.path, logo.version)}
      showcase={{
        slug: event.slug,
        name: event.name,
        summary: event.summary,
        description: event.description,
        // The preview shows the page as voters meet it while voting is open.
        state: event.state === "draft" ? "open" : event.state,
        opensAt: event.opensAt,
        closesAt: event.closesAt,
        access: event.access,
        turnout: event.showTurnout ? event.ballots : null,
        resultsPublished: false,
        page: parsePage(event.page),
        contests: [],
        organization: { name: organization.name, timeZone: organization.timeZone },
      }}
      contests={event.contests}
      editable={isEditable(event.state) && canWrite}
      canWithdraw={event.state !== "finalized" && can(role, "events:run")}
      advancedAllowed={planAllows(organization.plan, "advanced_methods")}
      canWrite={canWrite}
      commands={commandsFor(event.state, permissionsFor(role))}
      notes={openingNotes({
        ...event,
        ...voterFacts(event),
        voterLimit: PLANS[planOf(organization.plan)].limits.votersPerEvent,
      })}
      voters={{
        allowedDomains: event.allowedDomains,
        quorum: event.quorum,
        count: event.voterCount,
        canSee: can(role, "voters:read"),
      }}
      details={{
        name: event.name,
        summary: event.summary,
        description: event.description,
        resultsVisibility: event.resultsVisibility,
        showTurnout: event.showTurnout,
      }}
      schedule={
        canSchedule
          ? {
              opensAt: dateToZonedInput(event.opensAt, organization.timeZone),
              closesAt: dateToZonedInput(event.closesAt, organization.timeZone),
              live: isLive(event.state),
              timeZone: organization.timeZone,
            }
          : null
      }
      share={{ url, qr }}
    />
  );
}
