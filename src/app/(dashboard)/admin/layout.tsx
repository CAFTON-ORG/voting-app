import type { ReactNode } from "react";

import { PageHeader } from "@/components/shared/page-header";
import { AdminNav } from "@/features/admin/components/admin-nav";
import { requirePlatformAdmin } from "@/lib/auth/platform-admin";

export const dynamic = "force-dynamic";

/** Everything under /admin is for the Cafton team only; anyone else gets a 404 before anything renders. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requirePlatformAdmin();
  return (
    <>
      <PageHeader
        title="Platform admin"
        description="Every organization and user on the platform. Actions here are recorded."
      />
      <AdminNav />
      {children}
    </>
  );
}
