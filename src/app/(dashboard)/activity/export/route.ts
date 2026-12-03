import { NextResponse } from "next/server";

import { listAuditForExport, recordAudit } from "@/features/tenancy/repository/audit";
import { describeAudit } from "@/features/tenancy/rules/audit-labels";
import { requireTenant } from "@/lib/auth/dal";
import { toCsv } from "@/lib/csv";
import { formatMoment } from "@/lib/time-zone";
import { withTenant } from "@/server/tenant";

/** The activity log as CSV, newest first. The download is itself recorded. */
export async function GET() {
  const access = await requireTenant("audit:read");
  const rows = await listAuditForExport(access);
  await withTenant(access, (tx) =>
    recordAudit(tx, access, {
      action: "activity.exported",
      entity: "organization",
      entityId: access.organizationId,
    }),
  );
  const zone = access.organization.timeZone;
  const csv = toCsv(
    [`When (${zone})`, "When (UTC)", "What happened", "Area", "Who", "Email", "Reason"],
    rows.map((row) => [
      formatMoment(row.at, zone),
      row.at.toISOString(),
      describeAudit(row.action),
      row.entity,
      row.who,
      row.email,
      row.reason,
    ]),
  );
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${access.organization.slug}-activity.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
