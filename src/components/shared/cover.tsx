import type { ReactNode } from "react";

import { themeOf } from "@/config/themes";
import { publicMediaUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";

/**
 * The banner across the top of an organization's or an event's public pages. With a cover photo it is the photo, as in
 * the first voting app: the picture fills the banner and the words sit over it in white, on a darkening that is
 * strongest where the text is, so they stay readable on any picture. Without one it is the theme's color, softly lit
 * with a fine grid. Either way the text inside is white.
 */
export function Cover({
  theme,
  photo,
  className,
  children,
}: {
  theme: string;
  /** Where the cover photo is stored, or empty. */
  photo?: string | null;
  className?: string;
  children?: ReactNode;
}) {
  const src = publicMediaUrl(photo);
  return (
    <div
      className={cn("relative isolate overflow-hidden text-white", className)}
      style={{ backgroundColor: themeOf(theme).primary }}
    >
      {!src && (
        // No photo: the theme's color lit from the top corner and again, softly, from the far side, with a fine grid
        // that fades out, so a new organization's banner already looks finished without a stock picture.
        <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(60% 120% at 0% 0%, oklch(1 0 0 / 0.17), transparent 60%), radial-gradient(45% 80% at 100% 100%, oklch(1 0 0 / 0.08), transparent 70%), linear-gradient(180deg, transparent 50%, oklch(0 0 0 / 0.25))",
            }}
          />
          <div className="absolute inset-0 [background-image:linear-gradient(to_right,oklch(1_0_0/0.07)_1px,transparent_1px),linear-gradient(to_bottom,oklch(1_0_0/0.07)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_80%_100%_at_15%_0%,black,transparent_70%)] [background-size:3.5rem_3.5rem]" />
          <div className="absolute inset-x-0 bottom-0 h-px bg-white/10" />
        </div>
      )}
      {src && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt=""
            fetchPriority="high"
            decoding="async"
            className="absolute inset-0 -z-10 size-full object-cover"
          />
          {/* A scrim, not a decoration: the text has to read on a bright photo. */}
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-black/35" />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 -z-10 h-3/4 bg-linear-to-t from-black/75 via-black/30 to-transparent"
          />
        </>
      )}
      {children}
    </div>
  );
}
