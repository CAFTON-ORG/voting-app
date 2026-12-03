import Link from "next/link";

import { StatusScreen } from "@/components/shared/status-screen";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <StatusScreen
      variant="missing"
      code="Error 404"
      title="That page isn't on the ballot"
      description="The link may be old, or the address mistyped. Nothing is lost: head back and pick up where you left off."
    >
      <Button size="lg" render={<Link href="/">Back to home</Link>} />
      <Button size="lg" variant="outline" render={<Link href="/dashboard">Go to my dashboard</Link>} />
    </StatusScreen>
  );
}
