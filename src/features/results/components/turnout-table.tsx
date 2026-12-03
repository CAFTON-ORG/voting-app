"use client";

import Link from "next/link";
import { Download } from "lucide-react";

import { DataTable, type Column } from "@/components/data-table/data-table";
import { Button } from "@/components/ui/button";
import { EventBadge } from "@/features/events/components/event-badge";
import type { EventState } from "@/features/events/types/core";
import { formatNumber } from "@/lib/format";

export interface TurnoutRow {
  id: string;
  name: string;
  state: EventState;
  ballots: number;
  /** People on the event's voter list; zero when it has none. */
  listed: number;
}

const share = (row: TurnoutRow) => (row.listed > 0 ? `${Math.round((row.ballots / row.listed) * 100)}%` : null);

/**
 * Every event that has had voting, with its ballots drawn to the same scale so they can be compared at a glance. On a
 * phone the status moves under the name, so nothing is cut off at the side.
 */
export function TurnoutTable({ rows, canExport }: { rows: TurnoutRow[]; canExport: boolean }) {
  const most = Math.max(...rows.map((row) => row.ballots), 1);
  const columns: Column<TurnoutRow>[] = [
    {
      id: "event",
      header: "Event",
      className: "whitespace-normal",
      cell: (row) => (
        <div className="grid justify-items-start gap-1">
          <Link href={`/events/${row.id}`} className="font-medium hover:underline">
            {row.name}
          </Link>
          <span className="flex flex-wrap items-center gap-2 sm:hidden">
            <EventBadge state={row.state} />
            {share(row) && <span className="text-muted-foreground text-xs">{share(row)} of the list</span>}
          </span>
        </div>
      ),
    },
    { id: "state", header: "Status", hideBelow: "sm", cell: (row) => <EventBadge state={row.state} /> },
    {
      id: "ballots",
      header: "Ballots",
      className: "md:w-2/5",
      cell: (row) => (
        <span className="flex items-center gap-3">
          <span className="w-12 shrink-0 text-right font-medium tabular-nums">{formatNumber(row.ballots)}</span>
          <span className="bg-muted h-2 flex-1 overflow-hidden rounded-sm max-md:hidden" aria-hidden="true">
            <span className="bg-primary block h-full" style={{ width: `${(row.ballots / most) * 100}%` }} />
          </span>
        </span>
      ),
    },
    { id: "listed", header: "Of list", align: "right", hideBelow: "sm", cell: (row) => share(row) ?? "—" },
    {
      id: "actions",
      header: "",
      align: "right",
      cell: (row) =>
        (row.state === "closed" || row.state === "finalized") && (
          <span className="inline-flex items-center gap-1">
            <Button size="sm" variant="ghost" render={<Link href={`/events/${row.id}/results`}>Results</Link>} />
            {canExport && (
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Download results of ${row.name}`}
                render={
                  <a href={`/reports/export?event=${row.id}`}>
                    <Download aria-hidden="true" />
                  </a>
                }
              />
            )}
          </span>
        ),
    },
  ];
  return <DataTable columns={columns} rows={rows} getRowId={(row) => row.id} caption="Turnout by event" />;
}
