import "server-only";

import { env } from "@/lib/env";

export type MailResult =
  { status: "sent" } | { status: "skipped"; reason: string } | { status: "failed"; error: string; retry: boolean };

/** Whether this server can send email at all. */
export const isMailConfigured = () => Boolean(env.RESEND_API_KEY && env.MAIL_FROM);

/**
 * Sends one email (plain text, with an HTML version when given) through Resend's HTTP API (no SDK, so no extra dependency). With no API
 * key or sender configured it reports "skipped" rather than failing, so running locally never needs
 * email. A network error or a 5xx/429 is worth retrying; any other 4xx (bad address, bad sender) is not.
 */
export async function sendMail(message: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<MailResult> {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) return { status: "skipped", reason: "Email is not configured." };
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env.MAIL_FROM,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        ...(message.html ? { html: message.html } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok) return { status: "sent" };
    const detail = (await response.text()).slice(0, 300);
    return {
      status: "failed",
      error: `Resend ${response.status}: ${detail}`,
      retry: response.status === 429 || response.status >= 500,
    };
  } catch (error) {
    return { status: "failed", error: error instanceof Error ? error.message : "Network error", retry: true };
  }
}
