/**
 * Display and accessibility choices a person makes for themselves: text size and typeface, stronger contrast, whether things
 * move, and how big the controls are. (Color is not one of them: the dashboard wears the organization's own color theme.)
 * They are stored on the device and written to the <html> element (a font size and data attributes), which the stylesheet
 * reads. The same file builds the tiny script that applies them before the first paint, so a page never flashes at the
 * wrong size.
 */
export const FONT_SIZE = { min: 14, max: 24, default: 16 } as const;

/** Four quick sizes for places that have no room for a slider (the marketing page). */
export const QUICK_SIZES = [
  { px: 16, label: "Standard" },
  { px: 18, label: "Large" },
  { px: 21, label: "Larger" },
  { px: 24, label: "Largest" },
] as const;

export const FONTS = [
  { id: "geist", label: "Geist", note: "" },
  { id: "publicsans", label: "Public Sans", note: "" },
  { id: "inter", label: "Inter", note: "" },
  { id: "dm", label: "DM Sans", note: "" },
  { id: "nunito", label: "Nunito Sans", note: "" },
  { id: "atkinson", label: "Atkinson Hyperlegible", note: "Letters are easiest to tell apart" },
] as const;
export type FontId = (typeof FONTS)[number]["id"];

export interface A11yPrefs {
  /** The page's base text size in pixels. Everything sized in rem follows it. */
  fontSize: number;
  font: FontId;
  highContrast: boolean;
  reduceMotion: boolean;
  /** Buttons, inputs and selects at least 44px tall, for fingers and unsteady hands. */
  largeControls: boolean;
}

export const DEFAULT_PREFS: A11yPrefs = {
  fontSize: FONT_SIZE.default,
  font: "geist",
  highContrast: false,
  reduceMotion: false,
  largeControls: false,
};
export const PREFS_KEY = "a11y-prefs";
export const PREFS_EVENT = "a11y-prefs-change";

const OLD_TEXT_SIZES: Record<string, number> = { default: 16, large: 18, larger: 21, largest: 24 };
const isFont = (v: unknown): v is FontId => FONTS.some((f) => f.id === v);

export const clampFontSize = (px: number) =>
  Math.min(FONT_SIZE.max, Math.max(FONT_SIZE.min, Math.round(Number.isFinite(px) ? px : FONT_SIZE.default)));

/** Reads stored choices. Anything missing or damaged falls back to the default, so a bad value never breaks a page. */
export function parsePrefs(raw: string | null): A11yPrefs {
  if (!raw) return DEFAULT_PREFS;
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    const legacy = typeof value.textSize === "string" ? OLD_TEXT_SIZES[value.textSize] : undefined;
    return {
      fontSize: typeof value.fontSize === "number" ? clampFontSize(value.fontSize) : (legacy ?? FONT_SIZE.default),
      // "public" was the old default, saved with any other choice; it was never picked on purpose.
      font: isFont(value.font) ? value.font : "geist",
      highContrast: value.highContrast === true,
      reduceMotion: value.reduceMotion === true,
      largeControls: value.largeControls === true,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

/** Runs in <head> before the page paints. Plain JS in a string: it cannot import anything. */
export const PREFS_BOOT_SCRIPT = `(function(){try{var p=JSON.parse(localStorage.getItem(${JSON.stringify(PREFS_KEY)})||"{}");var d=document.documentElement;var o={default:16,large:18,larger:21,largest:24};var s=typeof p.fontSize==="number"?p.fontSize:o[p.textSize];if(typeof s==="number"&&s>=${FONT_SIZE.min}&&s<=${FONT_SIZE.max}&&s!==16)d.style.fontSize=Math.round(s)+"px";if(p.font&&p.font!=="geist"&&p.font!=="public")d.setAttribute("data-font",p.font);if(p.highContrast)d.setAttribute("data-contrast","high");if(p.reduceMotion)d.setAttribute("data-motion","reduce");if(p.largeControls)d.setAttribute("data-controls","large");}catch(e){}})();`;
