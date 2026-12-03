import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import { signOutAction } from "@/features/session/actions/session";
import { AuthShell } from "@/features/session/components/auth-shell";
import { listMyOrganizations } from "@/features/tenancy/repository/organizations";
import { requireUser } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Account suspended", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Where the team of a suspended organization lands. They keep their account; the organization is closed until the platform team lifts it. */
export default async function SuspendedPage() {
  const user = await requireUser();
  const suspended = (await listMyOrganizations(user.id)).find((org) => org.suspended);
  if (!suspended) redirect("/dashboard");
  return (
    <AuthShell
      title="This organization is suspended"
      description={`${suspended.name} is closed for now, so its dashboard and voting pages are unavailable. Your data is safe and nothing was deleted.`}
    >
      <div className="grid gap-4">
        {suspended.suspended?.reason && (
          <p className="bg-muted/50 rounded-lg p-3 text-sm">
            <span className="text-muted-foreground block text-xs">Reason given</span>
            {suspended.suspended.reason}
          </p>
        )}
        <p className="text-muted-foreground text-sm">To get it reopened, contact the Cafton team.</p>
        <form action={signOutAction}>
          <Button type="submit" variant="outline" className="w-full">
            Sign out
          </Button>
        </form>
      </div>
    </AuthShell>
  );
}
