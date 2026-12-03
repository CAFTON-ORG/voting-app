import { cn } from "@/lib/utils";

import { PLANS, type PlanId } from "../rules/plans";

/** One color per plan so the tier reads at a glance. Small enough to sit beside a business name. */
const TIER: Record<PlanId, string> = {
  free: "bg-muted text-muted-foreground",
  starter: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  pro: "bg-primary text-primary-foreground",
};

/** The same tiers in the sidebar's own colors, so the badge belongs to the panel it sits on. */
const ON_SIDEBAR: Record<PlanId, string> = {
  free: "bg-sidebar-accent text-sidebar-foreground/80",
  starter: "bg-sidebar-primary/20 text-sidebar-primary",
  pro: "bg-sidebar-primary text-sidebar-primary-foreground",
};

export function PlanBadge({
  plan,
  className,
  onSidebar = false,
}: {
  plan: PlanId;
  className?: string;
  /** Wear the sidebar's colors instead of the page's. */
  onSidebar?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-sm px-1.5 py-px text-[0.75rem] leading-4 font-semibold tracking-wide uppercase",
        onSidebar ? ON_SIDEBAR[plan] : TIER[plan],
        className,
      )}
    >
      {PLANS[plan].label}
    </span>
  );
}
