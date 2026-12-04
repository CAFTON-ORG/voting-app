import Link from "next/link";
import type { LucideIcon } from "lucide-react";

import { CenterCurrentTab } from "@/components/shared/center-current-tab";
import { TabCount } from "@/components/shared/tab-count";
import { cn } from "@/lib/utils";

export type SegmentedItem = {
  href: string;
  label: string;
  icon?: LucideIcon;
  active: boolean;
  /** A number shown after the label as a badge (hidden at zero). */
  count?: number;
};

/**
 * The dashboard's one tab style: a muted track with the selected tab raised on it, like Board | Table
 * or All | Draft | Overdue. They are real links, so the view lives in the URL (shareable, Back works)
 * and they work before the page is interactive. The inactive text is deliberately darker than `text-muted-foreground`,
 * which fails WCAG AA on the muted track in light mode. A long set scrolls sideways on a phone, with the current tab
 * brought into view so it is never cut off at the edge.
 */
export function SegmentedNav({
  label,
  items,
  scroll,
}: {
  label: string;
  items: SegmentedItem[];
  /** Pass false when the tabs are sections of one page, so choosing one does not jump the page to the top. */
  scroll?: boolean;
}) {
  return (
    <nav
      aria-label={label}
      className="bg-muted inline-flex max-w-full [scrollbar-width:none] overflow-x-auto rounded-lg p-0.5 [&::-webkit-scrollbar]:hidden"
    >
      {items.map(({ href, label: text, icon: Icon, active, count }) => (
        <Link
          key={href}
          href={href}
          scroll={scroll}
          aria-current={active ? "page" : undefined}
          className={cn(
            "focus-visible:ring-ring inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none sm:px-2.5",
            active ? "bg-background text-foreground shadow-xs" : "text-foreground/70 hover:text-foreground",
          )}
        >
          {Icon && <Icon className="size-4" aria-hidden="true" />}
          {text}
          {count !== undefined && <TabCount n={count} />}
        </Link>
      ))}
      <CenterCurrentTab current={items.findIndex((item) => item.active)} />
    </nav>
  );
}
