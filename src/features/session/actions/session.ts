"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { redirect } from "next/navigation";

import { siteConfig } from "@/config/site";
import { emailSignInEnabled } from "@/lib/auth/email-sign-in";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { rateLimit } from "@/server/rate-limit";

import { safeRedirectPath } from "../rules/redirect";
import {
  firstIssue,
  forgotPasswordSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  type FormState,
} from "../schemas/core";

const EMAIL_OFF: FormState = { error: "Sign in with Google." };

const NOT_CONFIGURED: FormState = {
  error: "Sign-in is not set up on this server yet. Ask the site owner to connect Supabase.",
};

/** Same wording whether or not the address has an account, so the form cannot be used to find out. */
const CHECK_EMAIL = "If that address can be used, we have sent you an email. Open it to continue.";

async function clientIp() {
  const h = await headers();
  return h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

async function tooManyAttempts(scope: string, identity: string, limit: number, windowMs: number) {
  const result = await rateLimit(`${scope}:${await clientIp()}:${identity}`, { limit, windowMs });
  return result.allowed
    ? null
    : ({
        error: `Too many attempts. Try again in ${Math.ceil(result.retryAfterSeconds / 60)} minute(s).`,
      } satisfies FormState);
}

export async function signInAction(_previous: FormState, formData: FormData): Promise<FormState> {
  if (!emailSignInEnabled()) return EMAIL_OFF;
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") || undefined,
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { email, password, next } = parsed.data;

  const limited = await tooManyAttempts("signin", email, 8, 15 * 60_000);
  if (limited) return { ...limited, email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return {
      email,
      error:
        error.code === "email_not_confirmed"
          ? "Confirm your email first: open the message we sent you."
          : "That email and password do not match.",
    };
  }
  redirect(safeRedirectPath(next));
}

/**
 * Starts "Continue with Google". Returns the address to send the browser to (the page does that, so the
 * redirect is a plain navigation, not a form submission the Content-Security-Policy could object to).
 * Works for new and returning people alike: Google confirms the email, so there is no confirmation mail.
 */
export async function startGoogleSignInAction(next?: string): Promise<{ url?: string; error?: string }> {
  if (!isSupabaseConfigured) return { error: NOT_CONFIGURED.error };
  const limited = await tooManyAttempts("google", "start", 20, 15 * 60_000);
  if (limited) return { error: limited.error };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${siteConfig.url}/auth/callback?next=${encodeURIComponent(safeRedirectPath(next))}`,
      // Always show the account chooser: people share computers and keep several Google accounts.
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data.url)
    return { error: "Google sign-in is not working right now. Please try again, or tell the site owner." };
  return { url: data.url };
}

const googleTokenSchema = z.object({
  // A Google ID token is a JWT: three base64url parts.
  credential: z
    .string()
    .max(4096)
    .regex(/^[\w-]+\.[\w-]+\.[\w-]+$/),
  nonce: z.string().min(16).max(128),
});

/**
 * Finishes "Continue with Google" from Google's own button: Supabase checks the token Google signed (its audience,
 * expiry and the nonce) and sets the session cookie. Returns where to go next.
 */
export async function signInWithGoogleTokenAction(
  credential: unknown,
  nonce: unknown,
  next?: unknown,
): Promise<{ url?: string; error?: string }> {
  if (!isSupabaseConfigured) return { error: NOT_CONFIGURED.error };
  const parsed = googleTokenSchema.safeParse({ credential, nonce });
  if (!parsed.success) return { error: "Google sign-in did not finish. Please try again." };
  const limited = await tooManyAttempts("google", "token", 20, 15 * 60_000);
  if (limited) return { error: limited.error };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithIdToken({
    provider: "google",
    token: parsed.data.credential,
    nonce: parsed.data.nonce,
  });
  if (error) return { error: "Google sign-in did not finish. Please try again, or tell the site owner." };
  return { url: safeRedirectPath(typeof next === "string" ? next : undefined) };
}

export async function signUpAction(_previous: FormState, formData: FormData): Promise<FormState> {
  if (!emailSignInEnabled()) return EMAIL_OFF;
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const parsed = signUpSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { name, email, password } = parsed.data;
  // Someone who came from an invitation link goes back to it after confirming their email.
  const next = safeRedirectPath(formData.get("next"), "/onboarding");

  const limited = await tooManyAttempts("signup", email, 5, 60 * 60_000);
  if (limited) return { ...limited, email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: name },
      emailRedirectTo: `${siteConfig.url}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });
  // Weak/leaked-password and similar rejections are about the password, not the account.
  if (error && error.code === "weak_password") return { email, error: error.message };
  if (error) return { email, error: "We could not create the account. Try again in a moment." };
  return { email, message: CHECK_EMAIL };
}

export async function forgotPasswordAction(_previous: FormState, formData: FormData): Promise<FormState> {
  if (!emailSignInEnabled()) return EMAIL_OFF;
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const limited = await tooManyAttempts("forgot", parsed.data.email, 5, 60 * 60_000);
  if (limited) return limited;

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteConfig.url}/auth/callback?next=/reset-password`,
  });
  return { message: CHECK_EMAIL };
}

/** Runs from the page reached through the emailed link, so a session already exists. */
export async function resetPasswordAction(_previous: FormState, formData: FormData): Promise<FormState> {
  if (!emailSignInEnabled()) return EMAIL_OFF;
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const parsed = resetPasswordSchema.safeParse({ password: formData.get("password") });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return {
      error:
        error.code === "weak_password" ? error.message : "That link has expired. Request a new password reset email.",
    };
  }
  redirect("/dashboard");
}

/** Signs out. A form may say where to come back to after signing in again, such as the ballot being left. */
export async function signOutAction(form?: FormData): Promise<void> {
  if (isSupabaseConfigured) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  const next = safeRedirectPath(form?.get?.("next"), "");
  redirect(next ? `/sign-in?${new URLSearchParams({ next }).toString()}` : "/sign-in");
}
