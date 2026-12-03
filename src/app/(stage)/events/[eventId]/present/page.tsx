import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { themeOf } from "@/config/themes";
import { getEvent } from "@/features/events/repository/events";
import { parsePage } from "@/features/events/rules/page";
import { Presentation } from "@/features/results/components/presentation";
import { getResults } from "@/features/results/repository/results";
import { buildSlides } from "@/features/results/rules/slides";
import { requireTenant } from "@/lib/auth/dal";
import { idSchema } from "@/lib/input";

export const metadata: Metadata = { title: "Announce results", robots: { index: false } };
export const dynamic = "force-dynamic";

/** The results as an announcement, for a projector. Only once they are final, and only for the team. */
export default async function PresentPage({ params }: { params: Promise<{ eventId: string }> }) {
  const access = await requireTenant("results:read");
  const { eventId } = await params;
  const event = idSchema.safeParse(eventId).success ? await getEvent(access, eventId) : null;
  if (!event || event.state !== "finalized") notFound();
  const results = await getResults(access, event.id);
  if (!results) notFound();

  return (
    <Presentation
      slides={buildSlides(results)}
      eventName={event.name}
      organizationName={access.organization.name}
      color={themeOf(parsePage(event.page).theme).primary}
      backHref={`/events/${event.id}/results`}
    />
  );
}
