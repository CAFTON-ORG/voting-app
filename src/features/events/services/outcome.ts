import "server-only";

import { PlanLimitError } from "@/features/plans/services/limits";

import { EventRuleError } from "./events";

export interface EventActionState {
  saved?: true;
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string | undefined>;
}

/** Turns an expected failure into a sentence for the person; anything else is a real fault and is re-thrown. */
export function failure(error: unknown): EventActionState {
  if (error instanceof EventRuleError || error instanceof PlanLimitError) return { error: error.message };
  // The database's own guard, reached when the event changed state between the page and the click.
  if (error instanceof Error && /locked once voting|ballot is locked|cannot go from/i.test(error.message))
    return { error: "Voting has opened, so this can no longer change. Reload the page." };
  throw error;
}

/** The first message for each field of a failed parse. */
export function fieldsOf(error: { issues: { path: PropertyKey[]; message: string }[] }): EventActionState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) fieldErrors[String(issue.path[0] ?? "form")] ??= issue.message;
  return { fieldErrors, error: fieldErrors.form };
}
