import type { Metadata } from "next";

import { BackLink } from "@/components/shared/back-link";
import { PageHeader } from "@/components/shared/page-header";
import { CreateEventForm } from "@/features/events/components/create-event-form";
import { requireTenant } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "New event" };

export default async function NewEventPage({ searchParams }: { searchParams: Promise<{ start?: string }> }) {
  await requireTenant("events:write");
  return (
    <>
      <BackLink href="/events">Events</BackLink>
      <PageHeader title="New event" description="Start from the closest kind of vote. Everything can be changed." />
      <CreateEventForm start={(await searchParams).start} />
    </>
  );
}
