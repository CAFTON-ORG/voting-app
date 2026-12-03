"use client";

import { useEffect } from "react";
import { toast } from "sonner";

import type { FormState } from "../schemas/core";

/** The result of a sign-in style form, shown as a toast. Renders nothing itself. */
export function FormMessage({ state }: { state: FormState }) {
  useEffect(() => {
    if (state.error) toast.error(state.error);
    else if (state.message) toast.success(state.message);
  }, [state]);
  return null;
}
