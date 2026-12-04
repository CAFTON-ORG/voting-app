import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";

import { STATUS_TONES } from "@/components/shared/status-badge";
import { cn } from "@/lib/utils";

import { percentChange } from "../rules/insights";

/**
 * The change against the period before, as a small pill: green up, red down, grey level, in the StatusBadge tones. The
 * sign and the words carry the meaning; the color only draws the eye.
 */
export function Delta({ now, before, period }: { now: number; before: number; period: string }) {
  const change = percentChange(now, before);
  const Icon = change === null || change > 0 ? ArrowUpRight : change < 0 ? ArrowDownRight : ArrowRight;
  const tone = change === null || change > 0 ? "success" : change < 0 ? "danger" : "neutral";
  return (
    <span className="text-muted-foreground inline-flex flex-wrap items-center gap-1.5 text-xs">
      <span
        className={cn(
          "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium tabular-nums",
          STATUS_TONES[tone],
        )}
      >
        <Icon className="size-3" aria-hidden="true" />
        {change === null ? "New" : `${change > 0 ? "+" : ""}${change}%`}
      </span>
      <span>vs {period}</span>
    </span>
  );
}
