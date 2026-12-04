/**
 * The admin charts' colors: one categorical order checked for color-vision deficiency, in light and dark. Series take
 * the colors in this order and never skip one; anything past the fifth is folded into "Other". A chart of one series
 * uses the first color only. Every slice is also named with its number in a legend, so color is never the only signal.
 */
export const SERIES = [
  { light: "#257de0", dark: "#338ced" },
  { light: "#f47230", dark: "#e76624" },
  { light: "#00b894", dark: "#00a888" },
  { light: "#f2a600", dark: "#d28e05" },
  { light: "#ee7fac", dark: "#e24d8b" },
] as const;

export const OTHER = { light: "#a3a3a3", dark: "#6b6b6b" } as const;

/** The first series color as classes, for the hand-drawn marks (funnels, inline bars) outside a ChartContainer. */
export const SERIES_BG = "bg-[#257de0] dark:bg-[#338ced]";
export const SERIES_TEXT = "text-[#257de0] dark:text-[#338ced]";

/** Fills for status meanings, the same hues as the StatusBadge tones (emerald going well, red wrong, grey quiet). */
export const STATUS_FILL = {
  success: { light: "oklch(0.696 0.17 162.48)", dark: "oklch(0.765 0.177 163.223)" },
  danger: { light: "oklch(0.637 0.237 25.331)", dark: "oklch(0.704 0.191 22.216)" },
  neutral: OTHER,
} as const;

export type Theme = { light: string; dark: string };

/** The palette color for the slice at `index`, or grey past the last. */
export const seriesColor = (index: number): Theme => SERIES[index] ?? OTHER;
