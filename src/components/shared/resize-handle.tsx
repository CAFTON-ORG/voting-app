"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { GripVertical } from "lucide-react";

import { cn } from "@/lib/utils";

const STEP = 32;

/**
 * The divider between two columns, which a person can drag (or move with the arrow keys) to give one more room. It
 * measures and resizes the column to its left; double click, or Home, goes back to the usual width.
 */
export function ResizeHandle({
  target,
  label,
  minWidth,
  minRest,
  onResize,
  onReset,
  className,
}: {
  /** The column to the left, whose width this sets. */
  target: RefObject<HTMLElement | null>;
  label: string;
  /** The narrowest the left column may be, in pixels. */
  minWidth: number;
  /** The least room that must stay to the right of the handle. */
  minRest: number;
  onResize: (width: number) => void;
  onReset: () => void;
  className?: string;
}) {
  const [width, setWidth] = useState(0);
  const [max, setMax] = useState(0);
  const from = useRef<{ x: number; width: number } | null>(null);

  useEffect(() => {
    const element = target.current;
    const parent = element?.parentElement;
    if (!element || !parent) return;
    const measure = () => {
      setWidth(Math.round(element.getBoundingClientRect().width));
      setMax(Math.round(parent.getBoundingClientRect().right - element.getBoundingClientRect().left - minRest));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(parent);
    return () => observer.disconnect();
  }, [target, minRest]);

  const set = (next: number) => onResize(Math.round(Math.min(Math.max(next, minWidth), Math.max(minWidth, max))));

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    from.current = { x: event.clientX, width };
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "ArrowLeft") set(width - STEP);
    else if (event.key === "ArrowRight") set(width + STEP);
    else if (event.key === "Home") onReset();
    else return;
    event.preventDefault();
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={`${label}. Drag, or use the left and right arrow keys.`}
      aria-valuemin={minWidth}
      aria-valuemax={max}
      aria-valuenow={width}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={(event) => from.current && set(from.current.width + event.clientX - from.current.x)}
      onPointerUp={() => (from.current = null)}
      onPointerCancel={() => (from.current = null)}
      onDoubleClick={onReset}
      onKeyDown={onKeyDown}
      className={cn(
        "group bg-muted/60 hover:bg-accent focus-visible:ring-ring relative z-10 w-3 shrink-0 cursor-col-resize touch-none items-center justify-center border-r select-none focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset",
        className,
      )}
    >
      <span className="bg-card text-muted-foreground group-hover:text-foreground absolute flex h-10 w-4 items-center justify-center rounded-sm border">
        <GripVertical className="size-3" aria-hidden="true" />
      </span>
    </div>
  );
}
