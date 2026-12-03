"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { useTheme } from "next-themes";
import { Contrast, Minus, Moon, Plus, RotateCcw, SlidersHorizontal, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import {
  DEFAULT_PREFS,
  FONT_SIZE,
  FONTS,
  PREFS_EVENT,
  PREFS_KEY,
  QUICK_SIZES,
  clampFontSize,
  parsePrefs,
  type A11yPrefs,
  type FontId,
} from "@/lib/a11y-prefs";
import { cn } from "@/lib/utils";

/** The page's own copy of the stored choices, so every control on the page reads one source and stays in step. */
let cached: { raw: string | null; prefs: A11yPrefs } = { raw: null, prefs: DEFAULT_PREFS };

function read(): A11yPrefs {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(PREFS_KEY);
  } catch {
    // Storage can be blocked. The choices then last only until the page is closed.
  }
  if (raw !== cached.raw) cached = { raw, prefs: parsePrefs(raw) };
  return cached.prefs;
}

function subscribe(notify: () => void) {
  window.addEventListener(PREFS_EVENT, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(PREFS_EVENT, notify);
    window.removeEventListener("storage", notify);
  };
}

function apply(prefs: A11yPrefs) {
  const html = document.documentElement;
  if (prefs.fontSize === FONT_SIZE.default) html.style.removeProperty("font-size");
  else html.style.fontSize = `${prefs.fontSize}px`;
  const set = (name: string, on: boolean, value: string) =>
    on ? html.setAttribute(name, value) : html.removeAttribute(name);
  set("data-font", prefs.font !== DEFAULT_PREFS.font, prefs.font);
  set("data-contrast", prefs.highContrast, "high");
  set("data-motion", prefs.reduceMotion, "reduce");
  set("data-controls", prefs.largeControls, "large");
}

/** The current choices, and a way to change them. Changing one updates every control on the page at once. */
export function useA11yPrefs(): [A11yPrefs, (next: Partial<A11yPrefs>) => void] {
  const prefs = useSyncExternalStore(subscribe, read, () => DEFAULT_PREFS);
  const update = (next: Partial<A11yPrefs>) => {
    const merged = { ...read(), ...next };
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(merged));
    } catch {
      // Not remembered, but still applied for this visit.
    }
    apply(merged);
    window.dispatchEvent(new Event(PREFS_EVENT));
  };
  return [prefs, update];
}

/** Four quick text sizes as one control, for places with no room for a slider. The A grows with each step. */
export function TextSizeControl({ className }: { className?: string }) {
  const [prefs, update] = useA11yPrefs();
  return (
    <div role="radiogroup" aria-label="Text size" className={cn("grid grid-cols-4 gap-1.5", className)}>
      {QUICK_SIZES.map((size, index) => {
        const on = prefs.fontSize === size.px;
        return (
          <button
            key={size.px}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => update({ fontSize: size.px })}
            className={cn(
              "focus-visible:ring-ring flex h-12 flex-col items-center justify-center rounded-lg border leading-none transition-colors focus-visible:ring-2 focus-visible:outline-none",
              on ? "border-border bg-foreground text-background" : "hover:bg-muted",
            )}
          >
            <span aria-hidden="true" style={{ fontSize: `${0.875 + index * 0.25}rem` }} className="font-semibold">
              A
            </span>
            <span className="mt-1 text-[0.75rem] font-medium">{size.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** A group with its name sitting on the top border, like a label on a box. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="relative rounded-2xl border px-4 pt-7 pb-4">
      <h3 className="bg-background absolute -top-3 left-4 rounded-full border px-3 py-0.5 text-xs font-semibold">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Tile({
  icon,
  label,
  checked,
  onChange,
}: {
  icon: ReactNode;
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="bg-card flex cursor-pointer flex-col justify-between gap-6 rounded-2xl border p-4">
      <span className="flex items-start justify-between">
        <span className="text-muted-foreground [&_svg]:size-7">{icon}</span>
        <Switch checked={checked} onCheckedChange={onChange} />
      </span>
      <span className="text-sm font-semibold">{label}</span>
    </label>
  );
}

/** The whole panel. Light and dark, color, typeface, text size, contrast, motion, control size. */
function SettingsPanel() {
  const [prefs, update] = useA11yPrefs();
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const changed = JSON.stringify(prefs) !== JSON.stringify(DEFAULT_PREFS);

  return (
    <>
      <SheetHeader className="flex-row items-start justify-between gap-3 pr-12">
        <div>
          <SheetTitle>Settings</SheetTitle>
          <SheetDescription>Saved on this device. It never changes anyone else&apos;s view.</SheetDescription>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Back to standard"
          disabled={!changed}
          onClick={() => update(DEFAULT_PREFS)}
        >
          <RotateCcw aria-hidden="true" />
        </Button>
      </SheetHeader>
      <SheetBody className="grid content-start gap-7 pb-8">
        <div className="grid grid-cols-2 gap-3">
          <Tile
            icon={dark ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
            label="Dark mode"
            checked={dark}
            onChange={(next) => setTheme(next ? "dark" : "light")}
          />
          <Tile
            icon={<Contrast aria-hidden="true" />}
            label="Stronger contrast"
            checked={prefs.highContrast}
            onChange={(highContrast) => update({ highContrast })}
          />
        </div>

        <Group title="Font">
          <p className="text-muted-foreground mb-2 text-xs font-medium">Family</p>
          <div role="radiogroup" aria-label="Font family" className="grid grid-cols-2 gap-2">
            {FONTS.map((font) => {
              const on = prefs.font === font.id;
              return (
                <button
                  key={font.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => update({ font: font.id as FontId })}
                  className={cn(
                    "focus-visible:ring-ring flex flex-col items-center gap-1 rounded-xl border p-3 transition-colors focus-visible:ring-2 focus-visible:outline-none",
                    font.id === "atkinson" && "col-span-2",
                    on ? "border-border bg-muted" : "hover:bg-muted/60",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn("text-2xl font-semibold", on && "text-primary")}
                    style={{ fontFamily: `var(--font-preview-${font.id}), system-ui, sans-serif` }}
                  >
                    Aa
                  </span>
                  <span className="text-xs font-medium">{font.label}</span>
                  {font.note && <span className="text-muted-foreground text-xs">{font.note}</span>}
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex items-center justify-between">
            <label htmlFor="font-size" className="text-muted-foreground text-xs font-medium">
              Size
            </label>
            <span className="bg-muted rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums">
              {prefs.fontSize}px
            </span>
          </div>
          <div className="mt-2 flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Smaller text"
              disabled={prefs.fontSize <= FONT_SIZE.min}
              onClick={() => update({ fontSize: clampFontSize(prefs.fontSize - 1) })}
            >
              <Minus aria-hidden="true" />
            </Button>
            <input
              id="font-size"
              type="range"
              min={FONT_SIZE.min}
              max={FONT_SIZE.max}
              step={1}
              value={prefs.fontSize}
              aria-valuetext={`${prefs.fontSize} pixels`}
              onChange={(event) => update({ fontSize: clampFontSize(Number(event.target.value)) })}
              className="accent-primary h-2 min-w-0 flex-1 cursor-pointer"
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Larger text"
              disabled={prefs.fontSize >= FONT_SIZE.max}
              onClick={() => update({ fontSize: clampFontSize(prefs.fontSize + 1) })}
            >
              <Plus aria-hidden="true" />
            </Button>
          </div>
          <p className="mt-4 text-sm leading-relaxed">The quick brown fox books a court for two at ten o&apos;clock.</p>
        </Group>

        <Group title="Comfort">
          <div className="grid gap-4">
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <span className="font-medium">Reduce motion</span>
                <span className="text-muted-foreground block text-xs">Stops animations and sliding.</span>
              </span>
              <Switch checked={prefs.reduceMotion} onCheckedChange={(reduceMotion) => update({ reduceMotion })} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <span className="font-medium">Larger buttons and fields</span>
                <span className="text-muted-foreground block text-xs">At least 44 pixels tall, easier to tap.</span>
              </span>
              <Switch checked={prefs.largeControls} onCheckedChange={(largeControls) => update({ largeControls })} />
            </label>
          </div>
        </Group>
      </SheetBody>
    </>
  );
}

/**
 * The display settings button: light or dark, a color for the dashboard, a typeface, the text size, stronger
 * contrast, less motion and larger controls, all in one panel. It sits in the header of every screen (the website, the
 * dashboard, voting pages), because the person who needs larger text needs it before they can find a settings page.
 */
export function A11yMenu({ className }: { className?: string }) {
  const [prefs] = useA11yPrefs();
  const changed = JSON.stringify(prefs) !== JSON.stringify(DEFAULT_PREFS);
  return (
    <Sheet>
      <SheetTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Display settings: text size, contrast, font"
            className={cn("relative", className)}
          />
        }
      >
        <SlidersHorizontal aria-hidden="true" />
        {changed && <span aria-hidden="true" className="bg-primary absolute top-1.5 right-1.5 size-2 rounded-full" />}
      </SheetTrigger>
      <SheetContent side="right" className="w-full overflow-hidden sm:max-w-sm">
        <SettingsPanel />
      </SheetContent>
    </Sheet>
  );
}
