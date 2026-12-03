import { StatusBadge, type StatusTone } from "@/components/shared/status-badge";

import type { NominationStatus } from "../types/core";

const DISPLAY: Record<NominationStatus, { label: string; tone: StatusTone }> = {
  pending: { label: "Waiting", tone: "warning" },
  accepted: { label: "Accepted", tone: "success" },
  declined: { label: "Not accepted", tone: "neutral" },
};

export function NominationBadge({ status }: { status: NominationStatus }) {
  return <StatusBadge tone={DISPLAY[status].tone}>{DISPLAY[status].label}</StatusBadge>;
}
