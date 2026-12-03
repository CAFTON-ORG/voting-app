"use client";

import { useRef, useState } from "react";
import { ImageUp } from "lucide-react";
import type { ComponentProps } from "react";

import { notify } from "@/components/shared/form-feedback";
import { Button } from "@/components/ui/button";

import { PHOTO_MAX_BYTES } from "@/lib/images";
import { shrinkImage, type CropShape } from "@/lib/shrink-image";

/**
 * A button that picks a photo, shrinks it in the browser and hands the smaller file to `onUpload`. The caller sends it
 * to a Server Action and reports the result; this only prepares the file and shows that it is working.
 *
 * `crop="square"` cuts the picture to a centred square first, for things drawn in a circle (a logo, a service's
 * avatar). `iconOnly` makes it a small icon button for a row in a list; the label is then its accessible name.
 */
export function PhotoUpload({
  label,
  maxEdge,
  onUpload,
  disabled,
  variant = "outline",
  crop = "none",
  iconOnly = false,
  maxBytes = PHOTO_MAX_BYTES,
}: {
  label: string;
  /** Longest side in pixels after shrinking. */
  maxEdge: number;
  onUpload: (file: File) => Promise<void>;
  disabled?: boolean;
  variant?: ComponentProps<typeof Button>["variant"];
  crop?: CropShape;
  iconOnly?: boolean;
  /** The largest file to hand on, in bytes. The logo's limit is smaller than a photo's. */
  maxBytes?: number;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          setBusy(true);
          try {
            await onUpload(await shrinkImage(file, maxEdge, maxBytes, crop));
          } catch (error) {
            notify({ error: error instanceof Error ? error.message : "That photo could not be uploaded." });
          } finally {
            setBusy(false);
          }
        }}
      />
      <Button
        type="button"
        variant={variant}
        size={iconOnly ? "icon" : "default"}
        disabled={disabled || busy}
        aria-label={iconOnly ? label : undefined}
        title={iconOnly ? label : undefined}
        onClick={() => input.current?.click()}
      >
        <ImageUp aria-hidden="true" />
        {!iconOnly && (busy ? "Uploading…" : label)}
      </Button>
    </>
  );
}
