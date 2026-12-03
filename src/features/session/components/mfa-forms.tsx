"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";

import { StatusBadge } from "@/components/shared/status-badge";
import { TextField } from "@/components/shared/text-field";
import { useFormChecks } from "@/hooks/use-form-checks";
import { checks } from "@/lib/form-checks";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import {
  confirmEnrollMfaAction,
  disableMfaAction,
  enrollMfaAction,
  verifyMfaChallengeAction,
  type EnrollResult,
  type MfaState,
} from "../actions/mfa";
import { notify } from "@/components/shared/form-feedback";

const initial: MfaState = {};

const codeProps = {
  name: "code",
  inputMode: "numeric" as const,
  autoComplete: "one-time-code",
  maxLength: 6,
  pattern: "[0-9]{6}",
};

/** The second step at sign-in. */
export function MfaChallengeForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(verifyMfaChallengeAction, initial);
  const form = useFormChecks({ code: [checks.digits(6)] });
  return (
    <form action={action} onSubmit={form.onSubmit} noValidate className="grid gap-4">
      {next && <input type="hidden" name="next" value={next} />}
      <TextField
        label="6-digit code"
        {...codeProps}
        required
        autoFocus
        {...form.field("code")}
        error={form.field("code").error ?? state.error}
      />
      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? "Checking…" : "Continue"}
      </Button>
      <p className="text-muted-foreground text-xs">
        Lost your phone? Ask the owner of the account, or the Cafton team, to reset two-step sign-in for you.
      </p>
    </form>
  );
}

/** The Security card on the settings page: turn two-step sign-in on or off with an authenticator app. */
export function MfaSettings({
  available,
  factorId,
  passedSecondStep,
}: {
  /** False when sign-in is not backed by Supabase (the local test user). */
  available: boolean;
  /** The verified authenticator, if two-step sign-in is on. */
  factorId: string | null;
  /** This session already entered a code, which turning it off requires. */
  passedSecondStep: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [setup, setSetup] = useState<EnrollResult | null>(null);
  const [code, setCode] = useState("");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Two-step sign-in{" "}
          {factorId ? <StatusBadge tone="success">On</StatusBadge> : <StatusBadge tone="neutral">Off</StatusBadge>}
        </CardTitle>
        <CardDescription>
          Asks for a code from an authenticator app when you sign in, so a stolen sign-in alone is not enough.
          Recommended for owners.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {!available ? (
          <p className="text-muted-foreground text-sm">Available when sign-in is connected to Supabase.</p>
        ) : factorId ? (
          <>
            <p className="text-sm">An authenticator app protects this account.</p>
            <Button
              type="button"
              variant="outline"
              className="w-fit"
              disabled={pending || !passedSecondStep}
              onClick={() =>
                startTransition(async () => {
                  const result = await disableMfaAction(factorId);
                  notify(result);
                  if (!result.error) router.refresh();
                })
              }
            >
              Turn off
            </Button>
            {!passedSecondStep && (
              <p className="text-muted-foreground text-xs">Sign in again with your code to turn this off.</p>
            )}
          </>
        ) : setup?.qr ? (
          <div className="grid gap-4">
            <p className="text-sm">
              1. Scan this with an authenticator app (Google Authenticator, Microsoft Authenticator, Authy…).
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element -- a QR code from the auth provider, nothing to optimise */}
            <img
              src={setup.qr}
              alt="QR code for your authenticator app"
              width={176}
              height={176}
              className="rounded-md border bg-white p-2"
            />
            <p className="text-muted-foreground text-xs">
              Cannot scan? Type this key into the app instead: <code className="break-all">{setup.secret}</code>
            </p>
            <p className="text-sm">2. Enter the 6-digit code it shows to finish.</p>
            <TextField
              label="6-digit code"
              {...codeProps}
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
            />
            <div className="flex gap-2">
              <Button
                type="button"
                disabled={pending || code.length !== 6}
                onClick={() =>
                  startTransition(async () => {
                    const result = await confirmEnrollMfaAction(setup.factorId!, code);
                    notify(result);
                    if (!result.error) {
                      setSetup(null);
                      setCode("");
                      router.refresh();
                    }
                  })
                }
              >
                <ShieldCheck aria-hidden="true" /> Turn on
              </Button>
              <Button type="button" variant="ghost" disabled={pending} onClick={() => setSetup(null)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <>
            <Button
              type="button"
              className="w-fit"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const result = await enrollMfaAction();
                  notify(result);
                  if (!result.error) setSetup(result);
                })
              }
            >
              <ShieldCheck aria-hidden="true" /> Set up
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
