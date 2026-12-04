/**
 * The admin charts' colors: the app's shared ink palette (src/components/shared/chart-palette.ts), darkest first, with
 * "Other" in faint grey. A chart of one series uses the first step. Status meanings keep the StatusBadge hues.
 */
import { OTHER, SERIES } from "@/components/shared/chart-palette";

export { OTHER, SERIES };

/** The first series step as classes, for the hand-drawn marks (funnels, inline bars) outside a ChartContainer. */
export const SERIES_BG = "bg-foreground/85";
export const SERIES_TEXT = "text-foreground";

/** Fills for status meanings, the same hues as the StatusBadge tones (emerald going well, red wrong, grey quiet). */
export const STATUS_FILL = {
  success: { light: "oklch(0.696 0.17 162.48)", dark: "oklch(0.765 0.177 163.223)" },
  danger: { light: "oklch(0.637 0.237 25.331)", dark: "oklch(0.704 0.191 22.216)" },
  neutral: OTHER,
} as const;

export type { Theme } from "@/components/shared/chart-palette";
import type { Theme } from "@/components/shared/chart-palette";

/** The palette color for the slice at `index`, or grey past the last. */
export const seriesColor = (index: number): Theme => SERIES[index] ?? OTHER;
