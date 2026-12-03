"use client";

import type { ReactNode } from "react";

import { Breadcrumbs } from "./breadcrumbs";
import { CommandPalette } from "./command-palette";
import { MobileNav } from "./mobile-nav";
import { SidebarTrigger } from "./sidebar-trigger";
import { A11yMenu } from "@/components/shared/a11y-menu";
import { ThemeToggle } from "@/components/shared/theme-toggle";

/** The top bar: sidebar control, where-you-are, then search and theme. */
export function AppBar({ bell }: { bell?: ReactNode }) {
  return (
    <header className="bg-background z-30 flex h-14 shrink-0 items-center gap-2 border-b px-4 sm:px-6">
      <MobileNav />
      <SidebarTrigger />
      <div className="min-w-0 flex-1">
        <Breadcrumbs />
      </div>
      <CommandPalette />
      {bell}
      <A11yMenu />
      <ThemeToggle />
    </header>
  );
}
