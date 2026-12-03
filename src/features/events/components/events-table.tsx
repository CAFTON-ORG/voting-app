"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Vote } from "lucide-react";

import type { Column } from "@/components/data-table/data-table";
import type { FilterConfig } from "@/components/data-table/data-table-toolbar";
import { ResourceTable } from "@/components/data-table/resource-table";
import { useTableParams } from "@/components/data-table/use-table-params";
import { IconTile } from "@/components/shared/icon-tile";
import { Button } from "@/components/ui/button";
import type { Page } from "@/lib/pagination";
import { formatMoment } from "@/lib/time-zone";

import { ACCESS_INFO } from "../rules/methods";
import { STATE_DISPLAY } from "../rules/state";
import { EVENTS_TABLE } from "../rules/table";
import { EVENT_STATES, type EventSummary } from "../types/core";
import { EventBadge } from "./event-badge";

export const eventFilters: FilterConfig[] = [
  {
    id: "state",
    label: "Status",
    allLabel: "Any status",
    options: EVENT_STATES.map((value) => ({ value, label: STATE_DISPLAY[value].label })),
  },
  {
    id: "view",
    label: "Show",
    allLabel: "Current events",
    options: [{ value: "archived", label: "Archived" }],
  },
];

const columnsFor = (timeZone: string): Column<EventSummary>[] => [
  {
    id: "name",
    header: "Event",
    sortable: true,
    cell: (e) => (
      <Link href={`/events/${e.id}`} className="flex min-w-0 items-center gap-3 hover:underline">
        <IconTile icon={Vote} />
        <span className="min-w-0">
          <span className="block truncate font-medium">{e.name}</span>
          <span className="text-muted-foreground block truncate text-xs">
            {e.questions} question{e.questions === 1 ? "" : "s"}
            {/* On a phone the ballots column is hidden, so they are said here. */}
            <span className="sm:hidden"> · {e.ballots.toLocaleString("en-US")} cast</span>
            <span className="max-md:hidden"> · {ACCESS_INFO[e.access].label}</span>
          </span>
        </span>
      </Link>
    ),
  },
  { id: "state", header: "Status", cell: (e) => <EventBadge state={e.state} /> },
  {
    id: "closes",
    header: "Closes",
    sortable: true,
    hideBelow: "lg",
    cell: (e) =>
      e.closesAt ? (
        <time dateTime={e.closesAt.toISOString()} className="whitespace-nowrap tabular-nums">
          {formatMoment(e.closesAt, timeZone)}
        </time>
      ) : (
        <span className="text-muted-foreground">Not set</span>
      ),
  },
  { id: "ballots", header: "Ballots", align: "right", hideBelow: "sm", cell: (e) => e.ballots },
];

export function EventsTable({
  page,
  timeZone,
  canCreate,
  actions,
}: {
  page: Page<EventSummary>;
  timeZone: string;
  canCreate: boolean;
  /** Buttons at the end of the search row. */
  actions?: ReactNode;
}) {
  const table = useTableParams(EVENTS_TABLE);
  const create = canCreate ? <Button render={<Link href="/events/new">New event</Link>} /> : undefined;
  return (
    <ResourceTable
      table={table}
      page={page}
      columns={columnsFor(timeZone)}
      getRowId={(e) => e.id}
      caption="Events"
      searchLabel="Search events"
      searchPlaceholder="Search by name…"
      filters={eventFilters}
      actions={actions}
      emptyIcon={Vote}
      emptyTitle="No events yet"
      emptyFilteredTitle="No event matches those filters"
      emptyDescription="An election, an award, a resolution or a poll: each one is an event."
      emptyAction={create}
    />
  );
}
