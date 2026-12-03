import { StatusBadge } from "@/components/shared/status-badge";

import { STATE_DISPLAY } from "../rules/state";
import type { EventState } from "../types/core";

export function EventBadge({ state }: { state: EventState }) {
  const { label, tone } = STATE_DISPLAY[state];
  return <StatusBadge tone={tone}>{label}</StatusBadge>;
}
