"use client";

import { useEffect, useRef } from "react";

/**
 * Put inside a strip of tabs that scrolls sideways: brings the current tab (`aria-current="page"`) to the middle of the
 * strip, so on a phone it is never cut off at the edge. Only the strip scrolls; the page stays where it is. Renders
 * nothing visible, so the strip itself can stay a server component.
 */
export function CenterCurrentTab({ current }: { current: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const strip = ref.current?.parentElement;
    const tab = strip?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!strip || !tab || strip.scrollWidth <= strip.clientWidth) return;
    const s = strip.getBoundingClientRect();
    const t = tab.getBoundingClientRect();
    strip.scrollLeft += t.left + t.width / 2 - (s.left + s.width / 2);
  }, [current]);
  return <span ref={ref} hidden />;
}
