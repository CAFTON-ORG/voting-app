"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { UsersRound } from "lucide-react";

import type { Column } from "@/components/data-table/data-table";
import type { FilterConfig } from "@/components/data-table/data-table-toolbar";
import { ResourceTable } from "@/components/data-table/resource-table";
import { useTableParams } from "@/components/data-table/use-table-params";
import { Person } from "@/components/shared/person";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import type { Page } from "@/lib/pagination";

import type { VoterRow } from "../repository/voters";
import { VOTERS_TABLE } from "../rules/table";
import { VoterActions, type VoterPowers } from "./voter-actions";

/**
 * The voter list: who is on it and whether they have voted. Never when, and never how. With `events`, it spans the
 * organization and can be filtered by event.
 */
export function VotersTable({
  page,
  events,
  powers,
  actions,
}: {
  /** Buttons at the end of the search row. */
  actions?: ReactNode;
  page: Page<VoterRow>;
  events?: { id: string; name: string }[];
  /** What the person looking may do to a voter. Left out where the list spans events. */
  powers?: VoterPowers;
}) {
  const table = useTableParams(VOTERS_TABLE);
  const filters: FilterConfig[] = [
    ...(events
      ? [
          {
            id: "event",
            label: "Event",
            allLabel: "All events",
            options: events.map((e) => ({ value: e.id, label: e.name })),
          },
        ]
      : []),
    {
      id: "status",
      label: "Voted",
      allLabel: "Everyone",
      options: [
        { value: "voted", label: "Voted" },
        { value: "waiting", label: "Not yet" },
      ],
    },
  ];
  const columns: Column<VoterRow>[] = [
    {
      id: "name",
      header: "Voter",
      sortable: true,
      cell: (v) => (
        <Person
          name={v.name || v.email || (v.codeHint ? `Code ending ${v.codeHint}` : "Voter")}
          email={v.name ? v.email : v.codeHint && v.email ? v.email : null}
        />
      ),
    },
    { id: "group", header: "Group", hideBelow: "md", cell: (v) => v.group || "—" },
    ...(events
      ? [
          {
            id: "event",
            header: "Event",
            hideBelow: "lg" as const,
            cell: (v: VoterRow) => (
              <Link href={`/events/${v.eventId}/voters`} className="hover:underline">
                {v.eventName}
              </Link>
            ),
          },
        ]
      : []),
    {
      id: "code",
      header: "Code",
      hideBelow: "xl",
      cell: (v) => (v.codeHint ? <code className="text-xs">…{v.codeHint}</code> : "—"),
    },
    {
      id: "voted",
      header: "Voted",
      cell: (v) =>
        v.voted ? <StatusBadge tone="success">Voted</StatusBadge> : <StatusBadge tone="neutral">Not yet</StatusBadge>,
    },
    ...(powers
      ? [
          {
            id: "actions",
            header: "",
            align: "right" as const,
            cell: (v: VoterRow) => <VoterActions voter={v} powers={powers} />,
          },
        ]
      : []),
  ];
  return (
    <ResourceTable
      table={table}
      page={page}
      columns={columns}
      getRowId={(v) => v.id}
      caption="Voters"
      searchLabel="Search voters"
      searchPlaceholder="Name, email or group…"
      filters={filters}
      actions={actions}
      emptyAction={events && <Button variant="outline" render={<Link href="/events">Go to events</Link>} />}
      emptyIcon={UsersRound}
      emptyTitle="No voters yet"
      emptyFilteredTitle="No voter matches those filters"
      emptyDescription="Events that use a voter list or access codes show their voters here."
    />
  );
}
