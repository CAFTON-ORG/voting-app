import type { ComponentType } from "react";
import {
  ChartBar,
  CheckSquare,
  ClockCounterClockwise,
  Diamond,
  Gear,
  GlobeHemisphereWest,
  ShieldCheck,
  Sparkle,
  SquaresFour,
  UserGear,
  UsersThree,
} from "@phosphor-icons/react/ssr";
import type { Icon } from "@phosphor-icons/react";

/** What the navigation needs of an icon: a size from a class, and hidden from screen readers (the label says it). */
export type NavIcon = ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;

/**
 * The navigation's icons, solid rather than outlined: a filled shape is easier to find at a glance and to hit, especially
 * for older eyes, and it is what most products use for their main navigation. They are Phosphor's "fill" weight, made once
 * here so the rest of the app only names the page. (Lucide, used inside pages, has no filled set.)
 */
const solid = (Glyph: Icon): NavIcon =>
  function SolidIcon(props) {
    return <Glyph weight="fill" {...props} />;
  };

export const NAV_ICONS = {
  dashboard: solid(SquaresFour),
  events: solid(CheckSquare),
  voters: solid(UsersThree),
  reports: solid(ChartBar),
  online: solid(GlobeHemisphereWest),
  members: solid(UserGear),
  settings: solid(Gear),
  plans: solid(Diamond),
  activity: solid(ClockCounterClockwise),
  admin: solid(ShieldCheck),
  upgrade: solid(Sparkle),
} as const;
