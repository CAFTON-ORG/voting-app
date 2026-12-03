"use client";

import Link from "next/link";
import { NAV_ICONS } from "@/components/shared/nav-icons";

import { Brand, WORKSPACE_LABEL } from "@/components/shared/brand";
import { cn } from "@/lib/utils";

import { NavLinks } from "./nav-links";
import { useShell } from "./shell-context";
import { useSidebar } from "./sidebar-context";
import { SidebarUserMenu } from "./sidebar-user-menu";

/**
 * The desktop sidebar: a light column down the page's edge, separated by one rule. The brand on top, the pages in the middle, and at the foot the plan (when there is more to unlock) and the account menu.
 * It collapses to an icon rail with the trigger in the app bar or Ctrl/⌘+B; below `md` it is hidden and the same
 * navigation lives in the app bar's drawer (see `mobile-nav.tsx`).
 */
export function Sidebar() {
  const { collapsed } = useSidebar();
  const { plan } = useShell();

  return (
    <aside
      className={cn(
        "border-sidebar-border hidden h-full shrink-0 border-r transition-[width] duration-200 motion-reduce:transition-none md:flex",
        collapsed ? "w-[4.5rem]" : "w-64",
      )}
    >
      <div className="bg-sidebar text-sidebar-foreground flex min-h-0 w-full flex-col">
        <div className={cn("flex h-16 shrink-0 items-center px-5", collapsed && "justify-center px-0")}>
          <Link href="/dashboard" className="rounded-md focus-visible:ring-2 focus-visible:outline-none">
            <Brand showName={!collapsed} subtitle={WORKSPACE_LABEL} />
          </Link>
        </div>

        <div className="flex-1 [scrollbar-width:none] overflow-y-auto px-3 py-2 [&::-webkit-scrollbar]:hidden">
          <NavLinks collapsed={collapsed} />
        </div>

        <div className="grid gap-1 p-3">
          {plan !== "pro" && (
            <Link
              href="/plans"
              aria-label={collapsed ? "Upgrade your plan" : undefined}
              className={cn(
                "bg-sidebar-accent/60 hover:bg-sidebar-accent text-sidebar-accent-foreground focus-visible:ring-sidebar-ring mb-1 flex items-center justify-center gap-2 rounded-xl text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none",
                collapsed ? "mx-auto size-10" : "h-10",
              )}
            >
              <NAV_ICONS.upgrade className="text-sidebar-primary size-4" aria-hidden="true" />
              {!collapsed && "Upgrade plan"}
            </Link>
          )}
          <SidebarUserMenu collapsed={collapsed} />
        </div>
      </div>
    </aside>
  );
}
