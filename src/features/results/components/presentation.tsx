"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Maximize, Minimize, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getInitials } from "@/lib/format";
import { publicMediaUrl } from "@/lib/storage";

import type { Slide } from "../rules/slides";

/**
 * Results for a room: one screen at a time, large enough to read from the back, moved on by the presenter. Arrows,
 * Space and Page Up or Down work, so does a presentation clicker; F fills the screen.
 */
export function Presentation({
  slides,
  eventName,
  organizationName,
  color,
  backHref,
}: {
  slides: Slide[];
  eventName: string;
  organizationName: string;
  /** The event's own color, which fills the stage. White text stays readable on every theme. */
  color: string;
  backHref: string;
}) {
  const [at, setAt] = useState(0);
  const [full, setFull] = useState(false);
  const last = slides.length - 1;
  const go = useCallback((step: number) => setAt((now) => Math.min(last, Math.max(0, now + step))), [last]);
  const toggleFull = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => undefined);
  }, []);

  useEffect(() => {
    const watch = () => setFull(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", watch);
    return () => document.removeEventListener("fullscreenchange", watch);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      // A focused button already answers Space and Enter itself.
      const onButton = event.target instanceof Element && event.target.closest("button, a");
      if (["ArrowRight", "PageDown"].includes(event.key) || (event.key === " " && !onButton)) {
        event.preventDefault();
        go(1);
      } else if (["ArrowLeft", "PageUp"].includes(event.key)) {
        event.preventDefault();
        go(-1);
      } else if (event.key === "Home") go(-last);
      else if (event.key === "End") go(last);
      else if (event.key.toLowerCase() === "f") toggleFull();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, last, toggleFull]);

  const slide = slides[at];
  const control = "text-white hover:bg-white/15 hover:text-white";

  return (
    <main id="main" className="flex h-svh flex-col overflow-hidden text-white" style={{ backgroundColor: color }}>
      <header className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
        <p className="min-w-0 truncate font-medium opacity-85">
          {organizationName} · {eventName}
        </p>
        <Button variant="ghost" className={control} render={<Link href={backHref} />}>
          <X aria-hidden="true" /> Close
        </Button>
      </header>

      <div className="flex min-h-0 flex-1 overflow-auto px-6 py-4 text-center *:m-auto" aria-live="polite">
        {slide.kind === "title" && (
          <div className="grid gap-5">
            <p className="text-2xl opacity-85">The results of</p>
            <h1 className="font-display text-5xl leading-tight font-semibold text-balance md:text-7xl">{eventName}</h1>
            <p className="text-2xl opacity-85">
              {slide.ballots.toLocaleString("en-US")} ballot{slide.ballots === 1 ? "" : "s"}
            </p>
          </div>
        )}
        {slide.kind === "question" && (
          <div className="grid gap-5">
            <p className="text-2xl opacity-85">
              {slide.number} of {slide.of}
            </p>
            <h1 className="font-display text-5xl leading-tight font-semibold text-balance md:text-7xl">
              {slide.title}
            </h1>
          </div>
        )}
        {slide.kind === "answer" && (
          <div className="grid w-full max-w-5xl justify-items-center gap-8">
            <div className="grid gap-2">
              <p className="text-2xl opacity-85">{slide.title}</p>
              <h1 className="font-display text-4xl font-semibold md:text-6xl">{slide.verdict}</h1>
            </div>
            {slide.winners.length > 0 && (
              <ul className="flex flex-wrap items-start justify-center gap-6">
                {slide.winners.map((winner) => {
                  const photo = publicMediaUrl(winner.imagePath);
                  const alone = slide.winners.length === 1;
                  return (
                    <li
                      key={winner.id}
                      className={`bg-card text-card-foreground overflow-hidden rounded-xl ${alone ? "w-72 md:w-80" : "w-44 md:w-56"}`}
                    >
                      <span className="bg-muted flex aspect-[4/5] max-h-[38svh] w-full items-center justify-center">
                        {photo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={photo} alt="" decoding="async" className="size-full object-cover" />
                        ) : (
                          <span aria-hidden="true" className="text-muted-foreground text-5xl font-semibold">
                            {getInitials(winner.name)}
                          </span>
                        )}
                      </span>
                      <span className="grid gap-1 p-4">
                        <span className={`font-semibold ${alone ? "text-3xl" : "text-xl"}`}>{winner.name}</span>
                        <span className="text-muted-foreground">{winner.line}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
        {slide.kind === "end" && (
          <div className="grid w-full max-w-4xl gap-6 text-left">
            <h1 className="font-display text-center text-4xl font-semibold md:text-5xl">All results</h1>
            <dl className="divide-y divide-white/25 border-y border-white/25">
              {slide.lines.map((line, index) => (
                <div key={index} className="grid gap-1 py-4 text-xl md:grid-cols-2 md:gap-6">
                  <dt className="opacity-85">{line.title}</dt>
                  <dd className="font-semibold md:text-right">{line.answer}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
        <Button variant="ghost" className={control} onClick={toggleFull}>
          {full ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
          {full ? "Leave full screen" : "Full screen"}
        </Button>
        <p className="text-sm tabular-nums opacity-85">
          {at + 1} / {slides.length}
        </p>
        <div className="flex gap-2">
          <Button variant="ghost" size="lg" className={control} disabled={at === 0} onClick={() => go(-1)}>
            <ArrowLeft aria-hidden="true" /> Back
          </Button>
          <Button
            size="lg"
            className="bg-white text-black hover:bg-white/90"
            disabled={at === last}
            onClick={() => go(1)}
          >
            {slides[at + 1]?.kind === "answer" ? "Reveal" : "Next"} <ArrowRight aria-hidden="true" />
          </Button>
        </div>
      </footer>
    </main>
  );
}
