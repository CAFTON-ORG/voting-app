import { CircleDot, Gauge, ListChecks, ListOrdered, ThumbsUp, type LucideIcon } from "lucide-react";

import type { Method } from "../../types/core";

/** One icon per kind of question, so a kind is recognised before its name is read. */
export const METHOD_LOOK: Record<Method, { icon: LucideIcon; tint: string }> = {
  single: { icon: CircleDot, tint: "bg-muted text-foreground" },
  multiple: { icon: ListChecks, tint: "bg-muted text-foreground" },
  yes_no: { icon: ThumbsUp, tint: "bg-muted text-foreground" },
  ranked: { icon: ListOrdered, tint: "bg-muted text-foreground" },
  score: { icon: Gauge, tint: "bg-muted text-foreground" },
};
