"use client";

import { useEffect, useLayoutEffect, useRef, type ElementType, type ReactNode, type RefObject } from "react";
import { motion, useAnimationControls, useInView } from "motion/react";

import { useQuietMotion } from "@/hooks/use-quiet-motion";

/**
 * Scroll reveals shared by the marketing site and the organization website: content rises 16px and fades in as it scrolls into
 * view, lists arrive one after another 80ms apart, and a block already on screen settles into place once on load. Nothing
 * is hidden before the page has hydrated, and nothing moves for people who ask for less motion.
 */

const EASE = [0.16, 1, 0.3, 1] as const;
const RISE = 16;
const STEP = 0.08;

/** Plays a rise once: at load for what is on screen, on first sight for what is below. */
function useRise(ref: RefObject<HTMLElement | null>, delay: number) {
  const controls = useAnimationControls();
  const quiet = useQuietMotion();
  const played = useRef(false);
  const seen = useInView(ref, { once: true, margin: "0px 0px -8% 0px" });

  const play = (from: number) => {
    played.current = true;
    controls.set({ opacity: from, y: RISE });
    void controls.start({ opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE, delay } });
  };

  // Before the first paint: what is already on screen settles in from half opacity (so the text is readable from the first
  // frame); what is below the fold is put out of sight, to rise when it is seen.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || quiet) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) play(0.5);
    else controls.set({ opacity: 0, y: RISE });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  // The setting can be known only after hydration, or change while the page is open: put everything back in place.
  useEffect(() => {
    if (quiet) controls.set({ opacity: 1, y: 0 });
  }, [quiet, controls]);

  useEffect(() => {
    if (seen && !played.current && !quiet) play(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- when the block comes into view
  }, [seen]);

  return controls;
}

/** Fades and rises one block in. */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  /** Seconds to wait first, to put one block after another. */
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const controls = useRise(ref, delay);
  return (
    <motion.div ref={ref} className={className} initial={false} animate={controls}>
      {children}
    </motion.div>
  );
}

/** One of a list or grid: pass its position and each arrives a little after the one before it. */
export function RevealItem({
  children,
  className,
  index = 0,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  index?: number;
  /** "li" when the parent is a list, so the markup stays valid. */
  as?: "div" | "li";
}) {
  const ref = useRef<HTMLElement>(null);
  const controls = useRise(ref, index * STEP);
  const Tag = (as === "li" ? motion.li : motion.div) as ElementType;
  return (
    <Tag ref={ref} className={className} initial={false} animate={controls}>
      {children}
    </Tag>
  );
}
