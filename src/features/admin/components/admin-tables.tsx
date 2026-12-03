"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Building2, Download, PauseCircle, PlayCircle, Users } from "lucide-react";

import type { Column } from "@/components/data-table/data-table";
import type { FilterConfig } from "@/components/data-table/data-table-toolbar";
import { ResourceTable } from "@/components/data-table/resource-table";
import { useTableParams } from "@/components/data-table/use-table-params";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { notify } from "@/components/shared/form-feedback";
import { Person } from "@/components/shared/person";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { downloadCsv } from "@/lib/download-csv";
import { StatusBadge } from "@/components/shared/status-badge";
import { PlanSelect } from "@/features/plans/components/plan-select";
import { bulkPlanAction, bulkSuspendAction } from "../actions/admin";
import { PLAN_IDS, PLANS } from "@/features/plans/rules/plans";
import { formatDate } from "@/lib/format";
import type { Page } from "@/lib/pagination";

import type { AdminOrganization, AdminUser } from "../repository/admin";
import { ADMIN_ORGANIZATIONS_TABLE, ADMIN_USERS_TABLE } from "../rules/table";

const organizationFilters: FilterConfig[] = [
  {
    id: "plan",
    label: "Plan",
    allLabel: "All plans",
    options: PLAN_IDS.map((value) => ({ value, label: PLANS[value].label })),
  },
  {
    id: "status",
    label: "Status",
    allLabel: "Any status",
    options: [
      { value: "active", label: "Active" },
      { value: "suspended", label: "Suspended" },
    ],
  },
];

const organizationColumns: Column<AdminOrganization>[] = [
  {
    id: "name",
    header: "Organization",
    sortable: true,
    cell: (b) => (
      <Link href={`/admin/organizations/${b.id}`} className="flex min-w-0 items-center gap-3 hover:underline">
        <UserAvatar name={b.name} src={b.logoUrl} size="lg" />
        <span className="min-w-0">
          <span className="block truncate font-medium">{b.name}</span>
          <span className="text-muted-foreground block truncate font-mono text-xs">/{b.slug}</span>
        </span>
      </Link>
    ),
  },
  {
    id: "status",
    header: "Status",
    hideBelow: "sm",
    cell: (b) =>
      b.suspendedAt ? (
        <StatusBadge tone="danger">Suspended</StatusBadge>
      ) : (
        <StatusBadge tone="success">Active</StatusBadge>
      ),
  },
  { id: "members", header: "Team", sortable: true, align: "right", hideBelow: "md", cell: (b) => b.members },
  {
    id: "ballots",
    header: "Ballots this month",
    sortable: true,
    align: "right",
    hideBelow: "lg",
    cell: (b) => b.ballotsThisMonth,
  },
  { id: "created", header: "Created", sortable: true, hideBelow: "xl", cell: (b) => formatDate(b.createdAt) },
  {
    id: "plan",
    header: "Plan",
    align: "right",
    cell: (b) => <PlanSelect organizationId={b.id} name={b.name} plan={b.plan} />,
  },
];

export function AdminOrganizationsTable({ page }: { page: Page<AdminOrganization> }) {
  const table = useTableParams(ADMIN_ORGANIZATIONS_TABLE);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [suspending, setSuspending] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const chosen = page.items.filter((b) => selected.has(b.id));
  const many = `${selected.size} organization${selected.size === 1 ? "" : "es"}`;
  const done = (result: { error?: string; message?: string }) => {
    notify(result);
    if (!result.error) setSelected(new Set());
  };
  return (
    <>
      <ResourceTable
        table={table}
        selection={{ selected, onChange: setSelected }}
        bulkBar={
          <>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                downloadCsv(
                  "organizations.csv",
                  ["Organization", "Address", "Plan", "Status", "Team", "Ballots this month", "Created"],
                  chosen.map((b) => [
                    b.name,
                    b.slug,
                    b.plan,
                    b.suspendedAt ? "Suspended" : "Active",
                    b.members,
                    b.ballotsThisMonth,
                    formatDate(b.createdAt),
                  ]),
                )
              }
            >
              <Download aria-hidden="true" /> Export CSV
            </Button>
            {PLAN_IDS.map((plan) => (
              <ConfirmButton
                key={plan}
                size="sm"
                variant="outline"
                destructive={false}
                title={`Move ${many} to ${PLANS[plan].label}?`}
                description="Their limits and features change at once. Each change is recorded in the platform log."
                confirmLabel={`Move to ${PLANS[plan].label}`}
                run={async () => {
                  const result = await bulkPlanAction([...selected], plan);
                  done(result);
                  return result;
                }}
              >
                {PLANS[plan].label}
              </ConfirmButton>
            ))}
            <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => setSuspending(true)}>
              <PauseCircle aria-hidden="true" /> Suspend
            </Button>
            <ConfirmButton
              size="sm"
              variant="outline"
              destructive={false}
              title={`Reactivate ${many}?`}
              description="Their dashboards and voting pages open again."
              confirmLabel="Reactivate"
              run={async () => {
                const result = await bulkSuspendAction([...selected], false, "");
                done(result);
                return result;
              }}
            >
              <PlayCircle aria-hidden="true" /> Reactivate
            </ConfirmButton>
          </>
        }
        page={page}
        columns={organizationColumns}
        getRowId={(b) => b.id}
        caption="Organizations"
        searchLabel="Search organizations"
        searchPlaceholder="Name or web address…"
        filters={organizationFilters}
        emptyIcon={Building2}
        emptyTitle="No organizations yet"
        emptyFilteredTitle="No organization matches those filters"
        emptyDescription="Organizations appear here when someone signs up and creates one."
      />
      <ConfirmDialog
        open={suspending}
        onOpenChange={setSuspending}
        title={`Suspend ${many}?`}
        description={
          <span className="grid gap-3">
            <span>
              Their dashboards and public voting pages are blocked until you reactivate them. Nothing is deleted.
            </span>
            <Textarea
              aria-label="Why they are suspended"
              placeholder="Why? For example: payment dispute, abuse report"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={300}
            />
          </span>
        }
        confirmLabel="Suspend"
        destructive
        pending={pending}
        onConfirm={() =>
          start(async () => {
            const result = await bulkSuspendAction([...selected], true, reason);
            done(result);
            if (!result.error) {
              setSuspending(false);
              setReason("");
            }
          })
        }
      />
    </>
  );
}

const userFilters: FilterConfig[] = [
  {
    id: "memberships",
    label: "Organizations",
    allLabel: "Everyone",
    options: [
      { value: "some", label: "In an organization" },
      { value: "none", label: "In no organization" },
    ],
  },
  {
    id: "role",
    label: "Role",
    allLabel: "Any role",
    options: [
      { value: "owner", label: "Owner" },
      { value: "manager", label: "Manager" },
      { value: "staff", label: "Staff" },
      { value: "viewer", label: "Viewer" },
    ],
  },
];

const userColumns: Column<AdminUser>[] = [
  {
    id: "name",
    header: "User",
    sortable: true,
    cell: (u) => (
      <Person
        name={u.fullName ?? u.email}
        email={u.email}
        avatarUrl={u.avatarUrl}
        size="lg"
        secondary={u.fullName ? u.email : undefined}
      />
    ),
  },
  {
    id: "organizations",
    header: "Organizations",
    hideBelow: "sm",
    cell: (u) =>
      u.organizations.length === 0 ? (
        <span className="text-muted-foreground">None</span>
      ) : (
        <span className="flex flex-wrap gap-x-3 gap-y-1">
          {u.organizations.map((b) => (
            <Link key={b.id} href={`/admin/organizations/${b.id}`} className="text-sm hover:underline">
              {b.name} <span className="text-muted-foreground text-xs capitalize">({b.role})</span>
            </Link>
          ))}
        </span>
      ),
  },
  { id: "created", header: "Joined", sortable: true, hideBelow: "md", cell: (u) => formatDate(u.createdAt) },
];

export function AdminUsersTable({ page }: { page: Page<AdminUser> }) {
  const table = useTableParams(ADMIN_USERS_TABLE);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const chosen = page.items.filter((u) => selected.has(u.id));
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
              "users.csv",
              ["Name", "Email", "Organizations", "Joined"],
              chosen.map((u) => [
                u.fullName,
                u.email,
                u.organizations.map((b) => `${b.name} (${b.role})`).join("; "),
                formatDate(u.createdAt),
              ]),
            )
          }
        >
          <Download aria-hidden="true" /> Export CSV
        </Button>
      }
      page={page}
      columns={userColumns}
      getRowId={(u) => u.id}
      caption="Users"
      searchLabel="Search users"
      searchPlaceholder="Name, email or organization…"
      filters={userFilters}
      emptyIcon={Users}
      emptyTitle="No users yet"
      emptyFilteredTitle="No one matches that search"
      emptyDescription="People appear here once they have signed in and used the app."
    />
  );
}
