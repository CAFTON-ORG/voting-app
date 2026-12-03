"use client";

import { useEffect } from "react";
import Link from "next/link";

import { StatusScreen } from "@/components/shared/status-screen";
import { Button } from "@/components/ui/button";
import { reportError } from "@/lib/monitoring";

// Segment-level boundary: a crash in a dashboard page keeps the sidebar and
// layout alive instead of replacing the whole screen.
export default function DashboardError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    reportError(error, { digest: error.digest });
  }, [error]);

  return (
    <div role="alert">
      <StatusScreen
        compact
        variant="clash"
        title="This page hit a problem"
        description="Nothing you entered was lost on the server. Try again, or go back to the overview."
        detail={error.digest ? `Reference ${error.digest}` : undefined}
      >
        <Button onClick={() => retry()}>Try again</Button>
        <Button variant="outline" render={<Link href="/dashboard">Back to overview</Link>} />
      </StatusScreen>
    </div>
  );
}
