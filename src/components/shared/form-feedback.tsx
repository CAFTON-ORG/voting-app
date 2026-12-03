"use client";

import { useEffect } from "react";
import { toast } from "sonner";

export interface ActionResult {
  error?: string;
  saved?: boolean | true;
  message?: string;
}

/**
 * The standard way to tell someone what happened after a form or button: a toast, never text inside the page.
 * Problems with a particular field still show beside that field (so screen readers and keyboard users land on
 * them); everything else, success or failure, comes through here.
 */
export function notify(result: ActionResult, success = "Saved."): void {
  if (result.error) toast.error(result.error);
  else if (result.saved || result.message) toast.success(result.message ?? success);
}

/**
 * Renders nothing; shows a toast whenever a `useActionState` result changes. Put it anywhere inside the form.
 * The dependency is the state object itself, so the same message twice in a row still shows twice.
 */
export function FormFeedback({ state, success }: { state: ActionResult; success?: string }) {
  useEffect(() => {
    notify(state, success);
  }, [state, success]);
  return null;
}
