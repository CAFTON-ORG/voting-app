import type { TableParamsConfig } from "@/lib/table-params";

/** Organizations in the platform admin: filter by plan or status, sort by what an admin checks first. */
export const ADMIN_ORGANIZATIONS_TABLE: TableParamsConfig = {
  filters: { plan: ["free", "starter", "pro"], status: ["active", "suspended"] },
  sortable: ["name", "created", "members", "ballots"],
  defaultSort: { sort: "created", dir: "desc" },
};

export const ADMIN_USERS_TABLE: TableParamsConfig = {
  filters: { memberships: ["none", "some"], role: ["owner", "manager", "officer", "auditor"] },
  sortable: ["name", "created"],
  defaultSort: { sort: "created", dir: "desc" },
};

/** What the platform team did: filter by the kind of change, newest first. */
export const ADMIN_ACTIVITY_TABLE: TableParamsConfig = {
  filters: { action: ["plan.changed", "organization.suspended", "organization.unsuspended"] },
  sortable: ["created"],
  defaultSort: { sort: "created", dir: "desc" },
};
