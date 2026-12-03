"use client";

import { History } from "lucide-react";

import type { Column } from "@/components/data-table/data-table";
import type { FilterConfig } from "@/components/data-table/data-table-toolbar";
import { ResourceTable } from "@/components/data-table/resource-table";
import { useTableParams } from "@/components/data-table/use-table-params";
import { Person } from "@/components/shared/person";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatDate } from "@/lib/format";
import type { Page } from "@/lib/pagination";

import type { ActivityRow } from "../repository/audit";
import { describeAudit } from "../rules/audit-labels";
import { ACTIVITY_TABLE } from "../rules/table";

const AREA_LABEL: Record<string, string> = {
  event: "Events",
  contest: "Ballot",
  option: "Choices",
  nomination: "Nominations",
  voter: "Voters",
  organization: "Organization",
  member: "Members",
};

const filters: FilterConfig[] = [
  {
    id: "area",
    label: "Area",
    allLabel: "All areas",
    options: Object.entries(AREA_LABEL).map(([value, label]) => ({ value, label })),
  },
];

const columns: Column<ActivityRow>[] = [
  {
    id: "when",
    header: "When",
    sortable: true,
    cell: (row) => (
      // Date over time on a phone, so what happened has room beside it.
      <time dateTime={row.createdAt.toISOString()} className="grid whitespace-nowrap tabular-nums sm:flex sm:gap-2">
        <span>{formatDate(row.createdAt, { dateStyle: "medium" })}</span>
        <span className="text-muted-foreground">{formatDate(row.createdAt, { timeStyle: "short" })}</span>
      </time>
    ),
  },
  {
    id: "what",
    header: "What happened",
    className: "whitespace-normal",
    cell: (row) => (
      <span className="grid">
        <span className="font-medium">{describeAudit(row.action)}</span>
        <span className="text-muted-foreground text-xs md:hidden">{row.actorName ?? "System"}</span>
      </span>
    ),
  },
  {
    id: "area",
    header: "Area",
    hideBelow: "sm",
    cell: (row) => <StatusBadge tone="neutral">{AREA_LABEL[row.entity] ?? row.entity}</StatusBadge>,
  },
  {
    id: "who",
    header: "Who",
    hideBelow: "md",
    cell: (row) =>
      row.actorName ? (
        <Person name={row.actorName} email={row.actorEmail} avatarUrl={row.actorAvatarUrl} />
      ) : (
        <span className="text-muted-foreground">System</span>
      ),
  },
];

export function ActivityTable({ page }: { page: Page<ActivityRow> }) {
  const table = useTableParams(ACTIVITY_TABLE);
  return (
    <ResourceTable
      table={table}
      page={page}
      columns={columns}
      getRowId={(row) => row.id}
      caption="Activity log"
      searchLabel="Search activity"
      searchPlaceholder="Search, e.g. opened or voter…"
      filters={filters}
      emptyIcon={History}
      emptyTitle="No activity yet"
      emptyFilteredTitle="Nothing matches those filters"
      emptyDescription="Changes to events, voters and settings are recorded here."
    />
  );
}
