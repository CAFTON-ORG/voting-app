import type { TableParamsConfig } from "@/lib/table-params";

export const VOTERS_TABLE: TableParamsConfig = {
  filters: { status: ["voted", "waiting"] },
  free: ["event"],
  sortable: ["name", "added"],
  defaultSort: { sort: "added", dir: "desc" },
};
