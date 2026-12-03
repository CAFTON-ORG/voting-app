import { NextResponse, type NextRequest } from "next/server";

import { getEvent } from "@/features/events/repository/events";
import { recordAudit } from "@/features/tenancy/repository/audit";
import { listVotersForExport } from "@/features/voters/repository/voters";
import { requireTenant } from "@/lib/auth/dal";
import { toCsv } from "@/lib/csv";
import { idSchema } from "@/lib/input";
import { withTenant } from "@/server/tenant";

/** One event's voter list as CSV, with who has voted. The download is recorded in the activity log. */
export async function GET(request: NextRequest) {
  const access = await requireTenant("voters:read");
  const eventId = request.nextUrl.searchParams.get("event") ?? "";
  const event = idSchema.safeParse(eventId).success ? await getEvent(access, eventId) : null;
  if (!event) return new NextResponse("Not found", { status: 404 });
  const voters = await listVotersForExport(access, event.id);
  await withTenant(access, (tx) =>
    recordAudit(tx, access, { action: "voters.exported", entity: "voter", entityId: event.id }),
  );
  const csv = toCsv(
    ["Name", "Email", "Group", "Code ending", "Voted"],
    voters.map((v) => [v.name, v.email, v.group, v.codeHint, v.voted ? "yes" : "no"]),
  );
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${event.slug}-voters.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
