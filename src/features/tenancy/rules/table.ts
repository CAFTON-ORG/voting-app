import type { TableParamsConfig } from "@/lib/table-params";

/** The activity log: newest first. */
export const ACTIVITY_TABLE: TableParamsConfig = {
  filters: { area: ["event", "contest", "option", "nomination", "voter", "organization", "member"] },
  sortable: ["when"],
  defaultSort: { sort: "when", dir: "desc" },
};
