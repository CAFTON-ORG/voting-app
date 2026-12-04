"use client";

import Link from "next/link";
import { Download, Vote } from "lucide-react";

import type { Column } from "@/components/data-table/data-table";
import type { FilterConfig } from "@/components/data-table/data-table-toolbar";
import { ResourceTable } from "@/components/data-table/resource-table";
import { useTableParams } from "@/components/data-table/use-table-params";
import { Person } from "@/components/shared/person";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import type { Page } from "@/lib/pagination";

import type { TurnoutRow } from "../repository/voters";
import { TURNOUT_TABLE } from "../rules/table";

/**
 * Who voted in events open to any account or to email domains, which have no voter list: the person's address and the
 * event. Never when, and never how.
 */
export function TurnoutTable({ page, events }: { page: Page<TurnoutRow>; events?: { id: string; name: string }[] }) {
  const table = useTableParams(TURNOUT_TABLE);
  const filters: FilterConfig[] = events
    ? [
        {
          id: "event",
          label: "Event",
          allLabel: "All events",
          options: events.map((e) => ({ value: e.id, label: e.name })),
        },
      ]
    : [];
  const columns: Column<TurnoutRow>[] = [
    {
      id: "email",
      header: "Voter",
      sortable: true,
      cell: (v) => <Person name={v.name ?? v.email} avatarUrl={v.avatarUrl} />,
    },
    {
      id: "address",
      header: "Email",
      hideBelow: "sm",
      cell: (v) => (
        <a
          href={`mailto:${v.email}`}
          className="text-muted-foreground hover:text-foreground break-all underline-offset-4 hover:underline"
        >
          {v.email}
        </a>
      ),
    },
    ...(events
      ? [
          {
            id: "event",
            header: "Event",
            hideBelow: "md" as const,
            cell: (v: TurnoutRow) => (
              <Link href={`/events/${v.eventId}`} className="hover:underline">
                {v.eventName}
              </Link>
            ),
          },
        ]
      : []),
    { id: "voted", header: "Voted", cell: () => <StatusBadge tone="success">Voted</StatusBadge> },
  ];
  return (
    <ResourceTable
      table={table}
      page={page}
      columns={columns}
      getRowId={(v) => v.id}
      caption="Who voted"
      searchLabel="Search who voted"
      searchPlaceholder="Email…"
      filters={filters}
      actions={
        page.total > 0 ? (
          <Button
            variant="outline"
            render={
              <a
                href={`/voters/turnout-export${table.params.filters.event ? `?event=${encodeURIComponent(table.params.filters.event)}` : ""}`}
                download
              >
                <Download aria-hidden="true" /> Download CSV
              </a>
            }
          />
        ) : undefined
      }
      emptyIcon={Vote}
      emptyTitle="Nobody has voted yet"
      emptyFilteredTitle="Nobody matches that search"
      emptyDescription="People who vote in events open to any account or to email domains show here."
    />
  );
}
