import type { Metadata } from "next";
import type { ReactNode } from "react";

import { FRAME_GROUND, FRAME_PANEL } from "@/components/layout/frame";
import { AppBar } from "@/components/layout/app-bar";
import { MainScroll } from "@/components/layout/main-scroll";
import { ShellProvider } from "@/components/layout/shell-context";
import { Sidebar } from "@/components/layout/sidebar";
import { SidebarProvider } from "@/components/layout/sidebar-context";
import { countOpenEvents } from "@/features/events/repository/events";
import { can, permissionsFor } from "@/features/tenancy/rules/permissions";
import { requireTenant, requireUser } from "@/lib/auth/dal";
import { cn } from "@/lib/utils";
import { isPlatformAdmin } from "@/lib/auth/is-platform-admin";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

// Every dashboard page runs inside a verified organization: requireTenant() signs the person in,
// picks their organization, and proves they are a member before anything renders.
export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const [user, access] = await Promise.all([requireUser(), requireTenant()]);
  const [openEvents, platformAdmin] = await Promise.all([
    can(access.role, "events:read") ? countOpenEvents(access) : 0,
    isPlatformAdmin(user.email),
  ]);

  return (
    <ShellProvider
      value={{
        userName: user.name,
        userEmail: user.email,
        userAvatarUrl: user.avatarUrl,
        organizationName: access.organization.name,
        organizationSlug: access.organization.slug,
        role: access.role,
        permissions: permissionsFor(access.role),
        counts: { openEvents },
        plan: access.organization.plan,
        platformAdmin,
      }}
    >
      <SidebarProvider>
        {/* One screen tall: the page never scrolls, only <main> does (see MainScroll). The sidebar and the page are two
            rounded panels set into a soft ground, so the two read as one family. */}
        <div className={cn("relative flex h-dvh overflow-hidden", FRAME_GROUND)}>
          <Sidebar />
          <div className={cn("flex h-full min-h-0 min-w-0 flex-1 flex-col", FRAME_PANEL)}>
            <AppBar />
            <MainScroll>{children}</MainScroll>
          </div>
        </div>
      </SidebarProvider>
    </ShellProvider>
  );
}
