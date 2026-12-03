"use client";

import { usePathname } from "next/navigation";

import { SegmentedNav } from "@/components/shared/segmented-nav";
import { useCan } from "@/components/layout/shell-context";

/** The sections of one event. Each is its own address, so it can be bookmarked and Back works. */
export function EventTabs({
  eventId,
  nominations,
}: {
  eventId: string;
  /** Left out once there is nothing to take or review: how many names are waiting. */
  nominations?: { pending: number };
}) {
  const path = usePathname();
  const seesVoters = useCan("voters:read");
  const seesResults = useCan("results:read");
  const writes = useCan("events:write");
  const base = `/events/${eventId}`;
  const tabs = [
    { href: base, label: "Overview", show: true },
    { href: `${base}/builder`, label: "Editor", show: true },
    {
      href: `${base}/nominations`,
      label: "Nominations",
      show: writes && nominations !== undefined,
      count: nominations?.pending,
    },
    { href: `${base}/voters`, label: "Voters", show: seesVoters },
    { href: `${base}/results`, label: "Results", show: seesResults },
    { href: `${base}/settings`, label: "Settings", show: writes },
  ];
  return (
    <SegmentedNav
      label="Event sections"
      items={tabs
        .filter((t) => t.show)
        .map((t) => ({ href: t.href, label: t.label, count: t.count, active: path === t.href }))}
    />
  );
}
