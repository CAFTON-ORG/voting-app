"use client";

import Link from "next/link";
import { LayoutGrid, List, Vote } from "lucide-react";

import { DataTablePagination } from "@/components/data-table/data-table-pagination";
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar";
import { useTableParams } from "@/components/data-table/use-table-params";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLocalStorageFlag } from "@/hooks/use-local-storage-flag";
import type { Page } from "@/lib/pagination";
import { hasActiveFilters } from "@/lib/table-params";

import { EVENTS_TABLE } from "../rules/table";
import type { EventSummary } from "../types/core";
import { EventCard } from "./event-card";
import { eventFilters, EventsTable } from "./events-table";

/**
 * Events as cards, or as a table for someone comparing many. Both share the same search, filters and pages, and the
 * choice is remembered on this device.
 */
export function EventsGallery({
  page,
  timeZone,
  canCreate,
  activity = {},
}: {
  page: Page<EventSummary>;
  timeZone: string;
  canCreate: boolean;
  /** Ballots per day per event, for the cards' small trends. */
  activity?: Record<string, { day: string; ballots: number }[]>;
}) {
  const table = useTableParams(EVENTS_TABLE);
  const [asTable, setAsTable] = useLocalStorageFlag("events-table-view");
  const filtered = hasActiveFilters(table.params);
  const toggle = (
    <Tabs value={asTable ? "table" : "cards"} onValueChange={(value) => setAsTable(value === "table")}>
      <TabsList aria-label="Show events as">
        <TabsTrigger value="cards" className="gap-1.5 px-3">
          <LayoutGrid aria-hidden="true" /> Cards
        </TabsTrigger>
        <TabsTrigger value="table" className="gap-1.5 px-3">
          <List aria-hidden="true" /> Table
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );

  if (asTable) return <EventsTable page={page} timeZone={timeZone} canCreate={canCreate} actions={toggle} />;

  return (
    <div className="grid gap-4">
      <Card className="gap-0 overflow-hidden p-0">
        <DataTableToolbar
          search={table.params.q}
          onSearchChange={table.setSearch}
          searchLabel="Search events"
          searchPlaceholder="Search by name…"
          filters={eventFilters}
          filterValues={table.params.filters}
          onFilterChange={table.setFilter}
          canClear={filtered}
          onClear={table.clear}
          actions={toggle}
        />
      </Card>
      {page.items.length === 0 ? (
        <Card>
          <EmptyState
            icon={Vote}
            title={filtered ? "No event matches those filters" : "No events yet"}
            description={
              filtered
                ? "Try a different search or clear the filters."
                : "An election, an award, a resolution or a poll: each one is an event."
            }
            action={
              filtered ? (
                <Button variant="outline" onClick={table.clear}>
                  Clear filters
                </Button>
              ) : canCreate ? (
                <Button render={<Link href="/events/new">New event</Link>} />
              ) : undefined
            }
          />
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          {page.items.map((event) => (
            <li key={event.id} className="grid">
              <EventCard event={event} activity={activity[event.id]} />
            </li>
          ))}
        </ul>
      )}
      {page.total > 0 && (
        <Card className="gap-0 overflow-hidden p-0">
          <DataTablePagination page={page} onPageChange={table.setPage} onPageSizeChange={table.setPageSize} />
        </Card>
      )}
    </div>
  );
}
