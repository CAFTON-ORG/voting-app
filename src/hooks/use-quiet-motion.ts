"use client";

import { useSyncExternalStore } from "react";
import { useReducedMotion } from "motion/react";

function subscribe(notify: () => void) {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  return () => observer.disconnect();
}

/** True when the visitor asked for less motion: their system setting, or the one in the display settings panel. */
export function useQuietMotion(): boolean {
  const system = useReducedMotion();
  const chosen = useSyncExternalStore(
    subscribe,
    () => document.documentElement.getAttribute("data-motion") === "reduce",
    () => false,
  );
  return Boolean(system) || chosen;
}
