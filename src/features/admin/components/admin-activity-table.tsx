"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, History } from "lucide-react";

import type { Column } from "@/components/data-table/data-table";
import type { FilterConfig } from "@/components/data-table/data-table-toolbar";
import { ResourceTable } from "@/components/data-table/resource-table";
import { useTableParams } from "@/components/data-table/use-table-params";
import { Person } from "@/components/shared/person";
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { downloadCsv } from "@/lib/download-csv";
import { formatDate } from "@/lib/format";
import type { Page } from "@/lib/pagination";

import type { AuditRow } from "../repository/admin";
import { ADMIN_ACTIVITY_TABLE } from "../rules/table";

const ACTION: Record<string, { label: string; tone: StatusTone }> = {
  "plan.changed": { label: "Plan changed", tone: "info" },
  "organization.suspended": { label: "Suspended", tone: "danger" },
  "organization.unsuspended": { label: "Reactivated", tone: "success" },
};

const detail = (a: AuditRow) =>
  a.action === "plan.changed"
    ? `${String(a.data.from)} to ${String(a.data.to)}`
    : a.action === "organization.suspended" && a.data.reason
      ? String(a.data.reason)
      : "";

const filters: FilterConfig[] = [
  {
    id: "action",
    label: "Action",
    allLabel: "All actions",
    options: Object.entries(ACTION).map(([value, { label }]) => ({ value, label })),
  },
];

const columns: Column<AuditRow>[] = [
  {
    id: "created",
    header: "When",
    sortable: true,
    cell: (a) => (
      <time dateTime={a.createdAt.toISOString()} className="text-sm tabular-nums">
        {formatDate(a.createdAt, { dateStyle: "medium", timeStyle: "short" })}
      </time>
    ),
  },
  {
    id: "action",
    header: "Action",
    cell: (a) => {
      const info = ACTION[a.action] ?? { label: a.action, tone: "neutral" as StatusTone };
      return <StatusBadge tone={info.tone}>{info.label}</StatusBadge>;
    },
  },
  {
    id: "organization",
    header: "Organization",
    cell: (a) =>
      a.organizationId ? (
        <Link href={`/admin/organizations/${a.organizationId}`} className="hover:underline">
          {a.organizationName ?? "An organization"}
        </Link>
      ) : (
        "—"
      ),
  },
  {
    id: "by",
    header: "By",
    hideBelow: "md",
    cell: (a) => (
      <Person
        name={a.adminName ?? a.adminEmail}
        email={a.adminEmail}
        avatarUrl={a.adminAvatarUrl}
        secondary={a.adminName ? a.adminEmail : undefined}
      />
    ),
  },
  {
    id: "detail",
    header: "Details",
    hideBelow: "lg",
    cell: (a) => <span className="text-muted-foreground line-clamp-1 max-w-xs text-sm">{detail(a)}</span>,
  },
];

export function AdminActivityTable({ page }: { page: Page<AuditRow> }) {
  const table = useTableParams(ADMIN_ACTIVITY_TABLE);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const key = (a: AuditRow) => `${a.createdAt.getTime()}-${a.adminEmail}-${a.organizationId ?? ""}-${a.action}`;
  const chosen = page.items.filter((a) => selected.has(key(a)));
  return (
    <ResourceTable
      table={table}
      selection={{ selected, onChange: setSelected }}
      bulkBar={
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() =>
            downloadCsv(
              "platform-activity.csv",
              ["When", "Action", "Organization", "By", "Details"],
              chosen.map((a) => [
                a.createdAt.toISOString(),
                ACTION[a.action]?.label ?? a.action,
                a.organizationName,
                a.adminEmail,
                detail(a),
              ]),
            )
          }
        >
          <Download aria-hidden="true" /> Export CSV
        </Button>
      }
      page={page}
      columns={columns}
      getRowId={key}
      caption="Platform activity"
      searchLabel="Search activity"
      searchPlaceholder="Organization, admin or reason…"
      filters={filters}
      emptyIcon={History}
      emptyTitle="No admin actions yet"
      emptyFilteredTitle="No actions match those filters"
      emptyDescription="Plan changes and suspensions made by the platform team show up here."
    />
  );
}
