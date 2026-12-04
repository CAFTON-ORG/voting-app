"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/** The width each device would show the page at, and how tall its window is. */
const DEVICES = {
  phone: { width: 390, height: 780 },
  desktop: { width: 1280, height: 800 },
} as const;

export type Device = keyof typeof DEVICES;

/**
 * Shows a page at the true width of a phone or a desktop, shrunk to fit a stage of fixed size. The page itself is laid
 * out at 390 or 1280 pixels, so its responsive layout is exactly what a visitor on that device gets (a small preview
 * column would otherwise squeeze the "desktop" view into a phone layout); only the picture is scaled. The page scrolls
 * inside the frame. Pages shown here must size themselves by their container, not by the screen.
 */
export function DeviceFrame({
  device,
  url,
  label,
  children,
  className,
  desktopWidth = DEVICES.desktop.width,
}: {
  device: Device;
  /** The width a "desktop" window is laid out at. A ballot is narrower than a full website, so it asks for less. */
  desktopWidth?: number;
  /** Shown in the frame's address bar. */
  url: string;
  /** What the scrolling window is called by assistive technology. */
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const { height: windowHeight } = DEVICES[device];
  const width = device === "desktop" ? desktopWidth : DEVICES.phone.width;

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setRoom({ width: entry.contentRect.width, height: entry.contentRect.height }),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Never bigger than real size, and small enough to fit the stage both ways, so the stage never changes size when
  // the device does: a phone and a desktop both sit in the same space.
  const bar = 36;
  const ready = room.width > 0 && room.height > 0;
  const scaleByWidth = ready ? room.width / width : 0.01;
  const scaleByHeight = ready ? room.height / (windowHeight + bar) : 0.01;
  const scale = Math.min(1, scaleByWidth, scaleByHeight);
  // A wide window that is limited by width fills the stage's height too (it simply shows more of the page); a narrow
  // one limited by height keeps the proportions of a real phone.
  const height =
    ready && scaleByWidth <= scaleByHeight ? Math.max(windowHeight, room.height / scale - bar) : windowHeight;

  return (
    <div ref={stage} className={cn("flex h-[32rem] max-h-[72svh] w-full items-center justify-center", className)}>
      <div
        // "clip", not "hidden": a hidden box can still be scrolled by the browser, and focusing a control in the shrunk
        // page (choosing a candidate) would scroll it by the unshrunk distance, sliding the page out of the frame.
        className="bg-background shrink-0 overflow-clip rounded-xl border"
        style={{ width: width * scale, height: (height + bar) * scale }}
      >
        <div
          className="overflow-clip"
          style={{ width, height: height + bar, transform: `scale(${scale})`, transformOrigin: "top left" }}
        >
          <div
            className="bg-muted/60 text-muted-foreground flex items-center gap-2 border-b px-4 text-xs"
            style={{ height: bar }}
          >
            <span aria-hidden="true" className="flex gap-1.5">
              <span className="bg-foreground/15 size-2.5 rounded-full" />
              <span className="bg-foreground/15 size-2.5 rounded-full" />
              <span className="bg-foreground/15 size-2.5 rounded-full" />
            </span>
            <span className="bg-background mx-auto max-w-[26rem] min-w-0 flex-1 truncate rounded-md border px-3 py-1 text-center">
              {url.replace(/^https?:\/\//, "")}
            </span>
          </div>
          <div
            data-preview-scroll
            className="overflow-y-auto"
            style={{ height }}
            tabIndex={0}
            role="region"
            aria-label={label}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
