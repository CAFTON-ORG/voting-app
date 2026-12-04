"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { isActiveLeaf, visibleNavGroups, type NavLeaf } from "@/config/navigation";
import { cn } from "@/lib/utils";

import { useShell } from "./shell-context";

function NavLink({
  item,
  active,
  collapsed,
  onNavigate,
}: {
  item: NavLeaf;
  active: boolean;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const { href, label, icon: Icon } = item;
  const { counts } = useShell();
  const count = item.badge ? counts[item.badge] : 0;
  const badgeText = count > 99 ? "99+" : String(count);

  const link = (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex items-center gap-3 rounded-md text-sm font-normal transition-colors",
        "focus-visible:ring-sidebar-ring focus-visible:ring-2 focus-visible:outline-none",
        collapsed ? "mx-auto size-10 justify-center" : "min-h-10 px-2 py-1.5",
        active
          ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
          : "text-sidebar-foreground/75 hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground",
      )}
    >
      {/* The icon in its own small tile: soft at rest, solid on the page you are on. */}
      <span
        aria-hidden="true"
        className={cn(
          "flex size-7 shrink-0 items-center justify-center rounded-lg transition-colors",
          active
            ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
            : "bg-sidebar-foreground/[0.06] text-sidebar-foreground/70",
        )}
      >
        <Icon className="size-4" />
      </span>
      <span className={cn("flex-1 truncate", collapsed && "sr-only")}>{label}</span>
      {count > 0 && (
        <>
          <span
            aria-hidden="true"
            className={cn(
              "bg-sidebar-primary text-sidebar-primary-foreground rounded-full px-1.5 text-[0.7rem] leading-5 font-semibold tabular-nums",
              collapsed && "absolute top-0 right-0 min-w-4 px-1 text-[0.6rem] leading-4",
            )}
          >
            {badgeText}
          </span>
          <span className="sr-only">{count} open</span>
        </>
      )}
    </Link>
  );

  if (!collapsed) return link;

  // The label is hidden when collapsed, so give sighted users a real tooltip (not just `title`).
  return (
    <Tooltip>
      <TooltipTrigger render={link} />
      <TooltipContent side="right">{count > 0 ? `${label} (${count})` : label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * The sidebar's pages, read from `config/navigation.ts` and filtered by the member's role. Groups are told apart by space
 * and a small heading, never by a rule. The pages about the account itself are not here; they are in the account menu.
 * Collapsed to icons the headings go and the groups keep a gap between them.
 */
export function NavLinks({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { permissions, platformAdmin } = useShell();
  const groups = visibleNavGroups(permissions, platformAdmin).filter((g) => g.placement !== "menu");

  return (
    <nav aria-label="Main" className={cn("flex flex-col", collapsed ? "gap-5" : "gap-6")}>
      {groups.map((group) => (
        <div
          key={group.label || "main"}
          role="group"
          aria-label={group.label || "General"}
          className="flex flex-col gap-0.5"
        >
          {!collapsed && group.label && (
            <p aria-hidden="true" className="text-muted-foreground px-3 pb-1 text-xs font-semibold">
              {group.label}
            </p>
          )}
          {group.items.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              active={isActiveLeaf(pathname, item)}
              collapsed={collapsed}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      ))}
    </nav>
  );
}
