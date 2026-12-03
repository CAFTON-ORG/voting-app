import type { ReactNode } from "react";

import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";

import { BallotScene, type BallotSceneVariant } from "./ballot-scene";

/**
 * The layout for every screen that says "not here" or "not now": a small code, a ballot telling the story, a
 * plain headline, one line of explanation and the way out. `compact` is the same thing inside the dashboard, where the
 * sidebar and the top bar stay and the page area holds the message.
 */
export function StatusScreen({
  variant,
  code,
  title,
  description,
  detail,
  children,
  compact = false,
}: {
  variant: BallotSceneVariant;
  /** A short label above the headline, like "Error 404". */
  code?: string;
  title: string;
  description: string;
  /** A quiet line under the description, like an error reference. */
  detail?: string;
  /** The way out: buttons. */
  children?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative isolate grid place-items-center overflow-hidden px-6 text-center",
        compact ? "py-16" : "bg-background min-h-svh py-16",
      )}
    >
      <div className="flex max-w-xl flex-col items-center gap-6">
        <BallotScene variant={variant} />
        <div className="grid justify-items-center gap-3">
          {code && <p className="text-muted-foreground text-sm font-semibold">{code}</p>}
          <h1 className="text-4xl tracking-tight text-balance sm:text-5xl">{title}</h1>
          <p className="text-muted-foreground max-w-md text-base text-pretty sm:text-lg">{description}</p>
          {detail && <p className="text-muted-foreground/80 text-sm tabular-nums">{detail}</p>}
        </div>
        {children && <div className="flex flex-wrap items-center justify-center gap-3">{children}</div>}
      </div>
      {!compact && <p className="text-muted-foreground absolute bottom-6 text-xs">{siteConfig.name}</p>}
    </div>
  );
}
