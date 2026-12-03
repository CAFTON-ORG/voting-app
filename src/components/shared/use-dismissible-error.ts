"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";

/**
 * Lets a field's error go away by itself once the person corrects the field. The server sends its message after a
 * submit and cannot say when the field is right again, so the message is hidden the moment the person edits the field
 * (typing, picking an option, picking a day), and shows again if they submit and the field is still wrong.
 *
 * A field whose error is worked out live as they type (see use-form-checks) passes `enabled: false`: that error clears
 * itself when the input becomes valid, and stays while it is not.
 *
 * Spread `rootProps` on the field's outer element; use `shown` as the error. React forwards events from a popover's
 * options up to that element, so picking a choice counts as an edit too.
 */
export function useDismissibleError(error: string | undefined, enabled = true) {
  const [dismissed, setDismissed] = useState<string | undefined>();
  const ref = useRef<HTMLDivElement>(null);

  // A submit starts fresh, so a message that comes back after one is shown again.
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const reset = () => setDismissed(undefined);
    form.addEventListener("submit", reset);
    return () => form.removeEventListener("submit", reset);
  }, []);

  const dismiss = () => {
    if (enabled && error) setDismissed(error);
  };
  const shown = enabled && error && dismissed === error ? undefined : error;

  return {
    shown,
    rootProps: {
      ref,
      onInput: dismiss,
      onChange: dismiss,
      onClick: (event: MouseEvent) => {
        // A choice in a dropdown or a day in a calendar. (Opening one does not count; choosing does.)
        const target = event.target as HTMLElement;
        if (target.closest('[role="option"], [role="gridcell"], [data-day]')) dismiss();
      },
    },
  };
}
