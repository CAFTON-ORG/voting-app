import type { Metadata } from "next";
import type { ReactNode } from "react";

import { requireTenant } from "@/lib/auth/dal";

export const metadata: Metadata = { robots: { index: false, follow: false } };

// Editors are full-screen workspaces: no sidebar or top bar, so the work gets the whole window.
// Each page still proves membership with requireTenant() before it renders anything.
export const dynamic = "force-dynamic";

export default async function EditorLayout({ children }: { children: ReactNode }) {
  await requireTenant();
  return (
    <div id="main" className="bg-muted fixed inset-0 overscroll-contain md:p-3">
      <div className="bg-background h-full overflow-hidden md:rounded-2xl md:border">{children}</div>
    </div>
  );
}
