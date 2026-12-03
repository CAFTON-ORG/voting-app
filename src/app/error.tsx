"use client";

import { useEffect } from "react";
import Link from "next/link";

import { StatusScreen } from "@/components/shared/status-screen";
import { Button } from "@/components/ui/button";
import { reportError } from "@/lib/monitoring";

export default function RootError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    reportError(error, { digest: error.digest });
  }, [error]);

  return (
    <StatusScreen
      variant="clash"
      code="Error"
      title="Something went off schedule"
      description="An unexpected error got in the way. Try again, and if it keeps happening, tell us what you were doing."
      detail={error.digest ? `Reference ${error.digest}` : undefined}
    >
      <Button size="lg" onClick={() => retry()}>
        Try again
      </Button>
      <Button size="lg" variant="outline" render={<Link href="/">Back to home</Link>} />
    </StatusScreen>
  );
}
