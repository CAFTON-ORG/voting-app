import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PublicShell } from "@/features/public-voting/components/public-shell";
import { ReceiptForm } from "@/features/public-voting/components/receipt-form";
import { getPublicEvent } from "@/features/public-voting/repository/public";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Check a receipt", robots: { index: false } };

export default async function ReceiptPage({ params }: { params: Promise<{ slug: string }> }) {
  const event = await getPublicEvent((await params).slug);
  if (!event) notFound();
  return (
    <PublicShell organization={event.organization} theme={event.page.theme}>
      <div className="mx-auto grid max-w-md gap-4 px-4 py-10">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Check your receipt</CardTitle>
            <CardDescription>
              {event.name}. This confirms your ballot is recorded. It never shows what anyone chose.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ReceiptForm slug={event.slug} />
          </CardContent>
        </Card>
        <p className="text-center text-sm">
          <Link href={`/vote/${event.slug}`} className="text-primary font-medium underline underline-offset-4">
            Back to the event
          </Link>
        </p>
      </div>
    </PublicShell>
  );
}
