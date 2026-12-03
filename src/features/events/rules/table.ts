import type { TableParamsConfig } from "@/lib/table-params";

import { EVENT_STATES } from "../types/core";

export const EVENTS_TABLE: TableParamsConfig = {
  filters: { state: EVENT_STATES, view: ["active", "archived"] },
  sortable: ["name", "closes", "created"],
  defaultSort: { sort: "created", dir: "desc" },
};
