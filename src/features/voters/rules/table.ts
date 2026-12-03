import type { TableParamsConfig } from "@/lib/table-params";

export const VOTERS_TABLE: TableParamsConfig = {
  filters: { status: ["voted", "waiting"] },
  free: ["event"],
  sortable: ["name", "added"],
  defaultSort: { sort: "added", dir: "desc" },
};

/** Who voted in events without a voter list: by address, filtered by event. */
export const TURNOUT_TABLE: TableParamsConfig = {
  free: ["event"],
  sortable: ["email"],
  defaultSort: { sort: "email", dir: "asc" },
};
