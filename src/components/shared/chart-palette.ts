/**
 * The colors every chart uses, in the app's own identity ("ink"): steps of the near-black of the text in light mode
 * (near-white in dark mode), darkest first, then a faint grey for "Other". Categories differ by depth, not by hue, so
 * charts sit quietly in the black-and-white design; every slice is also named with its number beside the chart, so a
 * close pair of greys is never the only way to tell two apart. Hue is kept for meaning: the StatusBadge tones for
 * states, and an organization's theme color (var(--primary)) where a single figure is the point.
 */
export const SERIES = [
  { light: "oklch(0.2 0 0)", dark: "oklch(0.97 0 0)" },
  { light: "oklch(0.4 0 0)", dark: "oklch(0.8 0 0)" },
  { light: "oklch(0.56 0 0)", dark: "oklch(0.64 0 0)" },
  { light: "oklch(0.69 0 0)", dark: "oklch(0.5 0 0)" },
  { light: "oklch(0.8 0 0)", dark: "oklch(0.4 0 0)" },
] as const;

export const OTHER = { light: "oklch(0.9 0 0)", dark: "oklch(0.31 0 0)" } as const;

export type Theme = { light: string; dark: string };

/** A legend dot or a hand-drawn mark in a series color: the chart's own color variables only exist inside the chart. */
export const swatch = (theme: Theme) =>
  ({ "--swatch-light": theme.light, "--swatch-dark": theme.dark }) as React.CSSProperties;
