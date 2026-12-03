import type { Metadata } from "next";
import Link from "next/link";

import { StatusScreen } from "@/components/shared/status-screen";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Back soon", robots: { index: false, follow: false } };

/** What visitors see while the site is switched into maintenance (see proxy.ts). Plain, honest and calm. */
export default function MaintenancePage() {
  return (
    <StatusScreen
      variant="paused"
      code="Scheduled maintenance"
      title="We're tuning things up"
      description="Voting and the dashboard are paused for a short while. Your data is safe, and everything returns the moment we are done."
    >
      <Button
        size="lg"
        render={
          <Link href="/" prefetch={false}>
            Check again
          </Link>
        }
      />
    </StatusScreen>
  );
}
