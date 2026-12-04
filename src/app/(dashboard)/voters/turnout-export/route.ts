import { NextResponse, type NextRequest } from "next/server";

import { getEvent } from "@/features/events/repository/events";
import { recordAudit } from "@/features/tenancy/repository/audit";
import { listTurnoutForExport } from "@/features/voters/repository/voters";
import { requireTenant } from "@/lib/auth/dal";
import { toCsv } from "@/lib/csv";
import { idSchema } from "@/lib/input";
import { withTenant } from "@/server/tenant";

/**
 * Who voted in events without a voter list, as CSV: one event (`?event=`) or all of them. Names and addresses only,
 * never when or how. The download is recorded in the activity log.
 */
export async function GET(request: NextRequest) {
  const access = await requireTenant("voters:read");
  const eventId = request.nextUrl.searchParams.get("event") ?? "";
  const event = eventId && idSchema.safeParse(eventId).success ? await getEvent(access, eventId) : null;
  if (eventId && !event) return new NextResponse("Not found", { status: 404 });
  const rows = await listTurnoutForExport(access, event?.id);
  await withTenant(access, (tx) =>
    recordAudit(tx, access, {
      action: "voters.exported",
      entity: "voter",
      entityId: event?.id ?? access.organizationId,
      data: { list: "who voted" },
    }),
  );
  const csv = toCsv(
    ["Name", "Email", "Event"],
    rows.map((r) => [r.name ?? "", r.email, r.eventName]),
  );
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${event ? event.slug : "all-events"}-who-voted.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
