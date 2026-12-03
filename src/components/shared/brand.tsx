import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";

import { Logo } from "./logo";

/** The small label under the product's name in the sidebar: which workspace this is. */
export const WORKSPACE_LABEL = "Voting";

/**
 * The product mark and name for headers, the sidebar and sign-in. With `subtitle` the name sits over
 * a small label saying which workspace this is (as the sidebar shows); sign-in shows the name alone.
 * Edit `logo.tsx` to rebrand every header, sidebar and splash at once.
 */
export function Brand({
  showName = true,
  subtitle,
  className,
  markClassName = "text-primary",
}: {
  showName?: boolean;
  subtitle?: string;
  className?: string;
  /** The mark's color: the product's black, or the text color where it sits on a dark band. */
  markClassName?: string;
}) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <Logo size={subtitle ? 26 : 22} className={cn("shrink-0", markClassName)} />
      {showName ? (
        <span className="grid min-w-0 gap-0.5 leading-tight">
          <span className="font-display text-lg leading-tight font-semibold">{siteConfig.name}</span>
          {subtitle && <span className="text-muted-foreground truncate text-xs font-medium">{subtitle}</span>}
        </span>
      ) : (
        <span className="sr-only">{subtitle ? `${siteConfig.name}, ${subtitle}` : siteConfig.name}</span>
      )}
    </span>
  );
}
