import "server-only";

import { cache } from "react";
import { notFound } from "next/navigation";

import { getEvent } from "@/features/events/repository/events";
import type { Permission } from "@/features/tenancy/rules/permissions";
import { requireTenant } from "@/lib/auth/dal";
import { idSchema } from "@/lib/input";

const read = cache(async (eventId: string) => {
  const access = await requireTenant("events:read");
  return idSchema.safeParse(eventId).success ? getEvent(access, eventId) : null;
});

/** The event a section is about, or a 404. The layout and its page share one read per request. */
export async function loadEvent(params: Promise<{ eventId: string }>, permission: Permission = "events:read") {
  const access = await requireTenant(permission);
  const event = await read((await params).eventId);
  if (!event) notFound();
  return { access, event };
}
