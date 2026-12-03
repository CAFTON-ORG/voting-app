import Link from "next/link";

import { StatusScreen } from "@/components/shared/status-screen";
import { Button } from "@/components/ui/button";

/** For a voter who followed a link that no longer leads anywhere. They have no dashboard to go back to. */
export default function PublicNotFound() {
  return (
    <StatusScreen
      variant="missing"
      code="Error 404"
      title="This vote could not be found"
      description="The link may be old or mistyped, or the vote may not be public yet. Ask whoever sent it for the current link."
    >
      <Button size="lg" render={<Link href="/">Go to the home page</Link>} />
    </StatusScreen>
  );
}
