import "server-only";

import { createHash, randomBytes } from "node:crypto";

import { siteConfig } from "@/config/site";
import { renderHtmlEmail } from "@/features/notifications/rules/email-html";
import { sendMail } from "@/server/mailer";

import type { MemberRole } from "../types/core";

/** A fresh link token. Only its hash is stored, so a database leak does not leak working invitations. */
export function newInviteToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashInviteToken(token) };
}

export const hashInviteToken = (token: string) => createHash("sha256").update(token).digest("hex");

export const inviteUrl = (token: string) => `${siteConfig.url}/invite?${new URLSearchParams({ token }).toString()}`;

const ROLE_WORDS: Record<MemberRole, string> = {
  owner: "an owner",
  manager: "a manager",
  officer: "an election officer",
  auditor: "an auditor",
};

/** Emails the invitation. Never throws: if email is off or fails, the person inviting still has the link to share. */
export async function sendInviteEmail(input: {
  to: string;
  organizationName: string;
  inviterName: string;
  role: MemberRole;
  link: string;
  days: number;
}): Promise<boolean> {
  const subject = `${input.inviterName} invited you to ${input.organizationName}`;
  const text = `${input.inviterName} invited you to join ${input.organizationName} as ${ROLE_WORDS[input.role]}.

Accept the invitation: ${input.link}

Continue with Google using ${input.to}. Your account is made the first time you sign in. The invitation works for ${input.days} days. If you were not expecting it, ignore this email.`;
  const html = renderHtmlEmail({
    brand: { name: input.organizationName, accent: "#0a0a0a", poweredBy: true },
    subject,
    body: text,
    footnote: `This invitation was sent to ${input.to}.`,
  });
  const result = await sendMail({ to: input.to, subject, text, html });
  return result.status === "sent";
}
