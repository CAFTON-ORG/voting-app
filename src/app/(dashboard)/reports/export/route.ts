import { NextResponse, type NextRequest } from "next/server";

import { getEvent } from "@/features/events/repository/events";
import { assertFeature, PlanLimitError } from "@/features/plans/services/limits";
import { getResults } from "@/features/results/repository/results";
import { recordAudit } from "@/features/tenancy/repository/audit";
import { requireTenant } from "@/lib/auth/dal";
import { toCsv } from "@/lib/csv";
import { idSchema } from "@/lib/input";
import { withTenant } from "@/server/tenant";

/** One event's results as CSV, only after voting has closed. The download is recorded in the activity log. */
export async function GET(request: NextRequest) {
  const access = await requireTenant("reports:read");
  const eventId = request.nextUrl.searchParams.get("event") ?? "";
  if (!idSchema.safeParse(eventId).success) return new NextResponse("Not found", { status: 404 });
  const event = await getEvent(access, eventId);
  const results = event ? await getResults(access, eventId) : null;
  if (!event || !results) return new NextResponse("Results are available after voting closes.", { status: 404 });
  try {
    await withTenant(access, async (tx) => {
      await assertFeature(tx, access, "results_export");
      await recordAudit(tx, access, { action: "report.exported", entity: "event", entityId: eventId });
    });
  } catch (error) {
    if (error instanceof PlanLimitError) return new NextResponse(error.message, { status: 403 });
    throw error;
  }
  const rows = results.contests.flatMap((contest) =>
    contest.result.options.map((option) => [
      contest.title,
      option.name,
      String(option.votes),
      String(option.share),
      option.average === null ? "" : String(option.average),
      option.winner ? "yes" : "",
      option.withdrawn ? "yes" : "",
    ]),
  );
  const csv = toCsv(["Question", "Choice", "Votes", "Share %", "Average score", "Winner", "Withdrawn"], rows);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${event.slug}-results.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
