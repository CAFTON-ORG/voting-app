"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { z } from "zod";

import { ACTIVE_ORGANIZATION_COOKIE, requireUser } from "@/lib/auth/dal";
import { rateLimit } from "@/server/rate-limit";

import { acceptInvitation } from "../repository/invitations";
import { hashInviteToken } from "../services/invites";

const tokenSchema = z.string().min(20).max(100);
const hashSchema = z.string().regex(/^[a-f0-9]{64}$/);

export interface AcceptState {
  error?: string;
}

const MESSAGES = {
  not_found: "This invitation link is not valid.",
  expired: "This invitation has expired. Ask the organization to send a new one.",
  used: "This invitation was already used or was cancelled.",
  wrong_email: "This invitation was sent to a different email address. Sign in with that address.",
} as const;

/** Joins the organization. A POST, not a page view, so an email scanner opening the link cannot accept it. */
export async function acceptInvitationAction(_previous: AcceptState, formData: FormData): Promise<AcceptState> {
  const token = tokenSchema.safeParse(formData.get("token"));
  if (!token.success) return { error: MESSAGES.not_found };
  return join(hashInviteToken(token.data));
}

/**
 * Joins from the list of open invitations for the person's own email, for someone who signed in without the emailed
 * link. The database still checks that the verified email is the invited one.
 */
export async function acceptPendingInvitationAction(_previous: AcceptState, formData: FormData): Promise<AcceptState> {
  const hash = hashSchema.safeParse(formData.get("hash"));
  if (!hash.success) return { error: MESSAGES.not_found };
  return join(hash.data);
}

async function join(tokenHash: string): Promise<AcceptState> {
  const user = await requireUser();
  const limit = await rateLimit(`invite-accept:${user.id}`, { limit: 10, windowMs: 15 * 60_000 });
  if (!limit.allowed) return { error: "Too many attempts. Please wait a few minutes and try again." };

  const result = await acceptInvitation(tokenHash, user);
  if (result.outcome !== "ok" || !result.organizationId) {
    return { error: MESSAGES[result.outcome === "ok" ? "not_found" : result.outcome] };
  }
  (await cookies()).set(ACTIVE_ORGANIZATION_COOKIE, result.organizationId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  redirect("/dashboard");
}
