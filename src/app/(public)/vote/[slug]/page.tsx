import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PublicShell } from "@/features/public-voting/components/public-shell";
import { getPublicEvent } from "@/features/public-voting/repository/public";
import { EventShowcase } from "@/features/voting-page/components/event-showcase";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const event = await getPublicEvent((await params).slug);
  return event
    ? { title: { absolute: `${event.name} · ${event.organization.name}` }, description: event.summary || undefined }
    : { title: "Not found" };
}

export default async function VotingPage({ params }: Props) {
  const event = await getPublicEvent((await params).slug);
  if (!event) notFound();
  return (
    <PublicShell organization={event.organization} theme={event.page.theme}>
      <EventShowcase
        event={{ ...event, resultsPublished: event.state === "finalized" && event.resultsVisibility !== "private" }}
        footer={
          <p className="text-muted-foreground border-t pt-6 text-center text-sm">
            Already voted?{" "}
            <Link
              href={`/vote/${event.slug}/receipt`}
              className="text-primary font-medium underline underline-offset-4"
            >
              Check your receipt
            </Link>
          </p>
        }
      />
    </PublicShell>
  );
}
