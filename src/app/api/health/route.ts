import { NextResponse } from "next/server";

import { withSystem } from "@/server/tenant";

export const dynamic = "force-dynamic";

/**
 * For an uptime monitor: 200 when the app can reach its database, 503 when it cannot. It says nothing else (no versions,
 * no settings, no names), so it is safe to leave open.
 */
export async function GET() {
  try {
    await withSystem((tx) => tx.$queryRaw`SELECT 1`);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
