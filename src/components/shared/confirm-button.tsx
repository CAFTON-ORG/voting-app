"use client";

import { useState, useTransition, type ComponentProps, type ReactNode } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { notify, type ActionResult } from "@/components/shared/form-feedback";
import { Button } from "@/components/ui/button";

/**
 * A button for something that cannot be taken back: it asks first, runs the action, then reports the result as a
 * toast. Use it for every remove, cancel, void or decline so the wording and the safety are the same everywhere.
 */
export function ConfirmButton({
  children,
  ariaLabel,
  title,
  description,
  confirmLabel = "Confirm",
  destructive = true,
  run,
  successText,
  ...buttonProps
}: {
  children: ReactNode;
  ariaLabel?: string;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  destructive?: boolean;
  run: () => Promise<ActionResult>;
  /** Toast text when the action succeeds without returning a message. */
  successText?: string;
} & Omit<ComponentProps<typeof Button>, "onClick" | "children" | "aria-label">) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <>
      <Button type="button" aria-label={ariaLabel} disabled={pending} onClick={() => setOpen(true)} {...buttonProps}>
        {children}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={description}
        confirmLabel={confirmLabel}
        destructive={destructive}
        pending={pending}
        onConfirm={() =>
          startTransition(async () => {
            const result = await run();
            notify(result, successText);
            if (!result.error) setOpen(false);
          })
        }
      />
    </>
  );
}
