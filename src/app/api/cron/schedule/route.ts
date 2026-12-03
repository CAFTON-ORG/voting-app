import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

import { advanceEvents } from "@/features/events/repository/events";
import { deliverVoterMessages } from "@/features/voters/services/deliver";
import { isMailConfigured } from "@/server/mailer";
import { withSystem } from "@/server/tenant";

export const dynamic = "force-dynamic";

/**
 * Opens and closes whatever is due, seals what it closes and sends queued voter emails. Point a scheduler at it every minute with
 * "Authorization: Bearer <CRON_SECRET>". Pages also do this for the event they show, so a missed run only delays
 * events nobody is looking at; the database refuses late ballots either way.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const ok =
    secret.length >= 16 &&
    given.length === expected.length &&
    timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await withSystem((tx) => advanceEvents(tx));
  // Without email set up, queued messages wait rather than being marked as failed.
  const mail = isMailConfigured() ? await deliverVoterMessages(150) : null;
  return NextResponse.json({ ok: true, ...(mail ? { mail } : {}) });
}
