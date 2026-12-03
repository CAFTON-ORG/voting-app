"use client";

import { useActionState, useTransition } from "react";
import Link from "next/link";

import { PasswordField } from "@/components/shared/password-field";
import { TextField } from "@/components/shared/text-field";
import { useFormChecks } from "@/hooks/use-form-checks";
import { checks } from "@/lib/form-checks";
import { Button } from "@/components/ui/button";
import { googleClientId } from "@/lib/auth/google";

import {
  forgotPasswordAction,
  resetPasswordAction,
  signInAction,
  signUpAction,
  startGoogleSignInAction,
} from "../actions/session";
import type { FormState } from "../schemas/core";
import { FormMessage } from "./form-message";
import { GoogleIdentityButton, type GoogleButtonText } from "./google-identity-button";
import { notify } from "@/components/shared/form-feedback";

const initial: FormState = {};

/** Google's wording for each button, used by the stand-in button too. */
const GOOGLE_LABEL: Record<GoogleButtonText, string> = {
  continue_with: "Continue with Google",
  signin_with: "Sign in with Google",
  signup_with: "Sign up with Google",
};

const emailRules = [checks.required("Enter your email address."), checks.email()];
const newPasswordRules = [checks.required("Choose a password."), checks.minLength(10)];

/** The Google "G", drawn inline so it needs no image file or network request. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.45a5.51 5.51 0 0 1-2.39 3.62v3h3.87c2.27-2.09 3.57-5.17 3.57-8.81Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.87-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.28v-3.1H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.38l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.96 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.62l4 3.1C6.22 6.86 8.87 4.75 12 4.75Z"
      />
    </svg>
  );
}

/**
 * "Continue with Google" above the email form. Signs in and signs up in one step. With NEXT_PUBLIC_GOOGLE_CLIENT_ID
 * set it is Google's own button (the chooser names this app); without it, Supabase's redirect.
 */
function GoogleButton({
  next,
  withDivider,
  text = "continue_with",
}: {
  next?: string;
  withDivider: boolean;
  text?: GoogleButtonText;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <div className="grid gap-3">
      {googleClientId ? (
        <GoogleIdentityButton clientId={googleClientId} next={next} text={text} />
      ) : (
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="w-full"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await startGoogleSignInAction(next);
              if (result.url) window.location.assign(result.url);
              else notify({ error: result.error });
            })
          }
        >
          <GoogleMark /> {pending ? "Opening Google…" : GOOGLE_LABEL[text]}
        </Button>
      )}

      {withDivider && (
        <div className="text-muted-foreground flex items-center gap-3 text-xs" aria-hidden="true">
          <span className="bg-border h-px flex-1" /> or use your email <span className="bg-border h-px flex-1" />
        </div>
      )}
    </div>
  );
}

/**
 * Sign-in is Google only. With `emailEnabled` (EMAIL_SIGN_IN=on, a break-glass switch) the email and
 * password form is shown under it.
 */
export function SignInForm({ next, emailEnabled = false }: { next?: string; emailEnabled?: boolean }) {
  const [state, action, pending] = useActionState(signInAction, initial);
  const form = useFormChecks({ email: emailRules, password: [checks.required("Enter your password.")] });
  return (
    <div className="grid gap-5">
      <GoogleButton next={next} withDivider={emailEnabled} />
      {emailEnabled && (
        <form action={action} onSubmit={form.onSubmit} noValidate className="grid gap-4">
          {next && <input type="hidden" name="next" value={next} />}
          <TextField
            label="Email"
            {...form.field("email")}
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
            defaultValue={state.email}
          />
          <div className="grid gap-2">
            <PasswordField
              label="Password"
              name="password"
              autoComplete="current-password"
              required
              {...form.field("password")}
            />
            <Link
              href="/forgot-password"
              className="text-muted-foreground hover:text-foreground self-end text-sm underline-offset-4 hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <FormMessage state={state} />
          <Button type="submit" size="lg" disabled={pending} className="w-full">
            {pending ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      )}
    </div>
  );
}

export function SignUpForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(signUpAction, initial);
  const form = useFormChecks({
    name: [checks.required("Enter your name.")],
    email: emailRules,
    password: newPasswordRules,
  });
  return (
    <div className="grid gap-5">
      <GoogleButton next={next ?? "/onboarding"} withDivider text="signup_with" />
      <form action={action} onSubmit={form.onSubmit} noValidate className="grid gap-4">
        {next && <input type="hidden" name="next" value={next} />}
        <TextField
          label="Your name"
          name="name"
          autoComplete="name"
          required
          placeholder="e.g. Maria Santos"
          {...form.field("name")}
        />
        <TextField
          label="Email"
          {...form.field("email")}
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@example.com"
          defaultValue={state.email}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="new-password"
          required
          hint="At least 10 characters."
          {...form.field("password")}
        />
        <FormMessage state={state} />
        <Button type="submit" size="lg" disabled={pending} className="w-full">
          {pending ? "Creating account…" : "Create account"}
        </Button>
      </form>
    </div>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(forgotPasswordAction, initial);
  const form = useFormChecks({ email: emailRules });
  return (
    <form action={action} onSubmit={form.onSubmit} noValidate className="grid gap-4">
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        placeholder="you@example.com"
        {...form.field("email")}
      />
      <FormMessage state={state} />
      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState(resetPasswordAction, initial);
  const form = useFormChecks({ password: newPasswordRules });
  return (
    <form action={action} onSubmit={form.onSubmit} noValidate className="grid gap-4">
      <PasswordField
        label="New password"
        name="password"
        autoComplete="new-password"
        required
        hint="At least 10 characters."
        {...form.field("password")}
      />
      <FormMessage state={state} />
      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? "Saving…" : "Set new password"}
      </Button>
    </form>
  );
}
