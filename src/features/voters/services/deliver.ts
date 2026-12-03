import "server-only";

import { siteConfig } from "@/config/site";
import { renderHtmlEmail } from "@/features/notifications/rules/email-html";
import { publicEventPath } from "@/lib/public-url";
import { formatMoment } from "@/lib/time-zone";
import { sendMail } from "@/server/mailer";

import { claimMessages, finishMessage } from "../repository/messages";
import { isMessageKind, voterMessage } from "../rules/message";

/** The product's color, as email clients need it. */
const ACCENT = "#0a0a0a";

/**
 * Sends a batch of queued voter emails, one at a time to stay inside the provider's rate limit. Safe to run from two
 * places at once: claiming marks a message, so only one sender holds it.
 */
export async function deliverVoterMessages(limit = 100): Promise<{ sent: number; failed: number }> {
  const batch = await claimMessages(limit);
  let sent = 0;
  for (const message of batch) {
    const moment = (date: Date | null) => (date ? formatMoment(date, message.time_zone) : null);
    const kind = isMessageKind(message.message_kind) ? message.message_kind : "invite";
    const page = `${siteConfig.url}${publicEventPath(message.event_slug)}`;
    const { subject, text } = voterMessage({
      kind,
      organizationName: message.organization_name,
      eventName: message.event_name,
      voterName: message.voter_name,
      email: message.email,
      link: kind === "results" ? `${page}/results` : page,
      open: message.event_state !== "scheduled",
      opens: moment(message.opens_at),
      closes: moment(message.closes_at),
    });
    const html = renderHtmlEmail({
      brand: { name: message.organization_name, accent: ACCENT, poweredBy: true },
      subject,
      body: text,
      footnote: `Sent to ${message.email} because ${message.organization_name} listed you as a voter.`,
    });
    const result = await sendMail({ to: message.email, subject, text, html });
    if (result.status === "sent") sent += 1;
    await finishMessage(message.org_id, message.message_id, {
      sent: result.status === "sent",
      retry: result.status === "failed" && result.retry,
      error: result.status === "failed" ? result.error : result.status === "skipped" ? result.reason : null,
    });
  }
  return { sent, failed: batch.length - sent };
}
