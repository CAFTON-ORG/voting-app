"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/dal";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { rateLimit } from "@/server/rate-limit";

import { safeRedirectPath } from "../rules/redirect";

export interface MfaState {
  error?: string;
}

export interface EnrollResult {
  error?: string;
  factorId?: string;
  /** An SVG data URL of the QR code, drawn by Supabase. */
  qr?: string;
  /** The same secret as text, for people who cannot scan. */
  secret?: string;
}

const CODE = z.string().regex(/^\d{6}$/, "Enter the 6 digits from your authenticator app.");

async function limited(userId: string) {
  const h = await headers();
  const ip = h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const result = await rateLimit(`mfa:${userId}:${ip}`, { limit: 10, windowMs: 10 * 60_000 });
  return result.allowed ? null : "Too many attempts. Wait a few minutes and try again.";
}

/** Starts setting up an authenticator app. Nothing is on until the first code is confirmed. */
export async function enrollMfaAction(): Promise<EnrollResult> {
  const user = await getCurrentUser();
  if (!user || !isSupabaseConfigured) return { error: "Sign in with your account to set this up." };
  const supabase = await createClient();

  // A half-finished earlier attempt blocks a new one, so clear unverified factors first.
  const { data: factors } = await supabase.auth.mfa.listFactors();
  for (const factor of factors?.all ?? []) {
    if (factor.factor_type === "totp" && factor.status === "unverified")
      await supabase.auth.mfa.unenroll({ factorId: factor.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Authenticator app" });
  if (error || !data) return { error: "We could not start the setup. Try again." };
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

/** Confirms the first code, which turns two-step sign-in on. */
export async function confirmEnrollMfaAction(factorId: string, code: string): Promise<MfaState> {
  const user = await getCurrentUser();
  if (!user || !isSupabaseConfigured) return { error: "Sign in with your account to set this up." };
  const parsed = CODE.safeParse(code);
  if (!parsed.success || !z.uuid().safeParse(factorId).success)
    return { error: parsed.error?.issues[0]?.message ?? "Start again." };
  const blocked = await limited(user.id);
  if (blocked) return { error: blocked };

  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: parsed.data });
  return error ? { error: "That code did not work. Check the app and try again." } : {};
}

/** Turns two-step sign-in off. Allowed only in a session that already passed the second step. */
export async function disableMfaAction(factorId: string): Promise<MfaState> {
  const user = await getCurrentUser();
  if (!user || !isSupabaseConfigured) return { error: "Sign in with your account first." };
  if (!z.uuid().safeParse(factorId).success) return { error: "That is not set up." };
  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  return error ? { error: "We could not turn it off. Confirm a code first, then try again." } : {};
}

/** The second step at sign-in: checks the code from the authenticator app, then continues where the person was going. */
export async function verifyMfaChallengeAction(_previous: MfaState, formData: FormData): Promise<MfaState> {
  const user = await getCurrentUser();
  if (!user || !isSupabaseConfigured) redirect("/sign-in");
  const parsed = CODE.safeParse(formData.get("code"));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const blocked = await limited(user.id);
  if (blocked) return { error: blocked };

  const supabase = await createClient();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const factor = factors?.totp.find((f) => f.status === "verified");
  if (!factor) redirect("/dashboard");
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: parsed.data });
  if (error) return { error: "That code did not work. Check the app and try again." };

  const next = formData.get("next");
  redirect(safeRedirectPath(typeof next === "string" ? next : undefined));
}
