/** The colors an organization may give its public pages. Each keeps white text readable on it. */
export const THEMES = [
  // `onDark` is the same color lifted for a dark page, where the deep one would vanish into the background.
  { id: "ink", label: "Black", primary: "oklch(0.18 0 0)", onDark: "oklch(0.96 0 0)" },
  { id: "petrol", label: "Petrol", primary: "oklch(0.45 0.08 200)", onDark: "oklch(0.8 0.09 195)" },
  { id: "cobalt", label: "Cobalt", primary: "oklch(0.46 0.15 258)", onDark: "oklch(0.78 0.11 258)" },
  { id: "forest", label: "Forest", primary: "oklch(0.43 0.085 150)", onDark: "oklch(0.8 0.1 150)" },
  { id: "ochre", label: "Ochre", primary: "oklch(0.5 0.095 70)", onDark: "oklch(0.83 0.11 75)" },
  { id: "brick", label: "Brick", primary: "oklch(0.48 0.14 32)", onDark: "oklch(0.78 0.12 32)" },
  { id: "plum", label: "Plum", primary: "oklch(0.42 0.11 345)", onDark: "oklch(0.78 0.1 345)" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

export const THEME_IDS = THEMES.map((t) => t.id) as [ThemeId, ...ThemeId[]];

export const themeOf = (id: string | null | undefined) => THEMES.find((t) => t.id === id) ?? THEMES[0];

/** CSS variables that recolor everything inside the element they are set on. */
export const themeStyle = (id: string | null | undefined) =>
  ({
    "--primary": themeOf(id).primary,
    "--ring": themeOf(id).primary,
    "--primary-foreground": "oklch(0.99 0 0)",
    // Read by the dark-mode rule in globals.css: buttons and links stay visible on a dark page.
    "--primary-on-dark": themeOf(id).onDark,
  }) as React.CSSProperties;
