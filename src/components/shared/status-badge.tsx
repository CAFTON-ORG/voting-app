import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * The one place status colors are defined, so each meaning has one color everywhere: green open or done well, amber
 * needs a look, blue coming, violet being counted, black (white in dark) final, red wrong, grey not started. A light
 * tint behind darker text in light mode and lighter text in dark mode, above WCAG AA contrast.
 *
 * Color is never the only signal: the badge always carries its text label.
 */
export const STATUS_TONES = {
  /** Going well, or open: voting open, voted, accepted, on. */
  success: "bg-emerald-500/10 text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-300",
  /** Needs a look: paused, waiting, missing. */
  warning: "bg-amber-500/12 text-amber-800 dark:bg-amber-400/10 dark:text-amber-300",
  /** Coming: scheduled, invited. */
  info: "bg-sky-500/10 text-sky-800 dark:bg-sky-400/10 dark:text-sky-300",
  /** Ended and being counted: closed. */
  accent: "bg-violet-500/10 text-violet-800 dark:bg-violet-400/12 dark:text-violet-300",
  /** Settled for good: finalized, a winner. Black in light, white in dark. */
  final: "bg-foreground text-background",
  /** Gone wrong or refused. */
  danger: "bg-red-500/10 text-red-800 dark:bg-red-400/10 dark:text-red-300",
  /** Not started, or nothing to say: draft, not yet. */
  neutral: "bg-foreground/[0.06] text-foreground/75 dark:bg-white/[0.08] dark:text-white/75",
} as const;

export type StatusTone = keyof typeof STATUS_TONES;

export function StatusBadge({
  tone,
  children,
  className,
}: {
  tone: StatusTone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Badge variant="secondary" className={cn("gap-1.5 rounded-full px-2.5 font-medium", STATUS_TONES[tone], className)}>
      {/* The dot carries the color; the word carries the meaning. */}
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current opacity-80" />
      {children}
    </Badge>
  );
}
