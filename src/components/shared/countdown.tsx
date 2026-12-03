"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

const parts = (ms: number) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  return [
    { label: "days", value: Math.floor(total / 86_400) },
    { label: "hours", value: Math.floor(total / 3600) % 24 },
    { label: "min", value: Math.floor(total / 60) % 60 },
    { label: "sec", value: total % 60 },
  ];
};

/**
 * Time left until a moment, ticking. It starts after the page loads, so the server and the browser never disagree.
 * Screen readers get the label once, not every second. It takes the text color of whatever it sits on.
 */
export function Countdown({
  target,
  label,
  className,
  variant = "plain",
}: {
  target: string;
  label: string;
  className?: string;
  /** `tiles`: each unit in its own soft tile, for a card that stands on its own (the public event page). */
  variant?: "plain" | "tiles";
}) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);
  const left = now === null ? null : new Date(target).getTime() - now;
  if (left !== null && left <= 0) return null;
  const values = parts(left ?? 0);
  if (variant === "tiles")
    return (
      <div className={cn("grid gap-2.5", className)}>
        <p className="text-muted-foreground text-xs font-semibold tracking-[0.12em] uppercase">{label}</p>
        <div className="grid grid-cols-4 gap-2" aria-hidden="true">
          {values.map((part) => (
            <div key={part.label} className="bg-muted/70 grid justify-items-center gap-0.5 rounded-xl px-1 py-2.5">
              <span className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
                {left === null ? "–" : String(part.value).padStart(2, "0")}
              </span>
              <span className="text-muted-foreground text-[0.7rem] font-medium">{part.label}</span>
            </div>
          ))}
        </div>
      </div>
    );
  return (
    <div className={cn("grid gap-1", className)}>
      <p className="text-sm font-medium opacity-80">{label}</p>
      <div className="flex divide-x divide-current/25" aria-hidden="true">
        {values.map((part) => (
          <div key={part.label} className="grid min-w-15 gap-0.5 px-3 first:pl-0 last:pr-0">
            <span className="text-2xl font-semibold tracking-tight tabular-nums">
              {left === null ? "–" : String(part.value).padStart(2, "0")}
            </span>
            <span className="text-xs opacity-75">{part.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
