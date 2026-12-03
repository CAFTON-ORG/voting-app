"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type FloatingLabelInputProps = React.ComponentProps<typeof Input> & {
  label: string;
  icon?: React.ReactNode;
  endAdornment?: React.ReactNode;
  error?: string;
  containerClassName?: string;
};

/**
 * A "notched outline" input: the label sits centered like a placeholder until
 * the field is focused or filled, then floats up to overlap the top border —
 * the standard Material-style pattern. Built on the existing shadcn `Input`
 * so it inherits the app's border/focus/error styling. The error message is
 * linked to the field with `aria-describedby` and announced when it appears.
 */
export function FloatingLabelInput({
  label,
  icon,
  endAdornment,
  error,
  id,
  className,
  containerClassName,
  ...props
}: FloatingLabelInputProps) {
  const generatedId = React.useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;

  return (
    <div className={cn("flex flex-col gap-1.5", containerClassName)}>
      <div className="relative">
        {icon && (
          <span
            aria-hidden="true"
            className="text-muted-foreground peer-focus:text-foreground pointer-events-none absolute top-1/2 left-3 flex -translate-y-1/2"
          >
            {icon}
          </span>
        )}

        <Input
          id={inputId}
          placeholder=" "
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          className={cn("peer h-11 placeholder:text-transparent", icon && "pl-10", endAdornment && "pr-10", className)}
          {...props}
        />

        <label
          htmlFor={inputId}
          className={cn(
            "text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 rounded bg-transparent px-1 text-sm transition-all duration-150",
            // The background only needs to exist once the label overlaps the
            // border — that's what makes it read as a "notch" cut into the
            // outline. While resting inside the field, it must stay
            // transparent or it shows as a stray highlight over the input.
            "peer-focus:bg-card peer-focus:text-foreground peer-focus:top-0 peer-focus:text-xs",
            "peer-[:not(:placeholder-shown)]:bg-card peer-[:not(:placeholder-shown)]:top-0 peer-[:not(:placeholder-shown)]:text-xs",
            icon && "left-9 peer-focus:left-3 peer-[:not(:placeholder-shown)]:left-3",
          )}
        >
          {label}
        </label>

        {endAdornment && <span className="absolute top-1/2 right-3 flex -translate-y-1/2">{endAdornment}</span>}
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </div>
  );
}

export function FloatingLabelPasswordInput(props: Omit<FloatingLabelInputProps, "type" | "endAdornment">) {
  const [visible, setVisible] = React.useState(false);

  return (
    <FloatingLabelInput
      {...props}
      type={visible ? "text" : "password"}
      endAdornment={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm focus-visible:ring-2 focus-visible:outline-none"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      }
    />
  );
}
