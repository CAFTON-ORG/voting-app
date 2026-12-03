"use client";

import { useEffect, useRef, useState, type ComponentType } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  ChartColumn,
  CheckCheck,
  ChevronDown,
  Gauge,
  Globe,
  GraduationCap,
  LayoutDashboard,
  ListOrdered,
  Menu,
  ShieldCheck,
  SquareCheck,
  Star,
  Tag,
  Trophy,
} from "lucide-react";

import { A11yMenu } from "@/components/shared/a11y-menu";
import { Brand } from "@/components/shared/brand";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { marketing } from "@/config/marketing";
import { useQuietMotion } from "@/hooks/use-quiet-motion";
import { cn } from "@/lib/utils";

type Group = (typeof marketing.menu)[number];

const ICONS: Record<string, ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  ballot: SquareCheck,
  globe: Globe,
  dashboard: LayoutDashboard,
  shield: ShieldCheck,
  tag: Tag,
  school: GraduationCap,
  star: Star,
  trophy: Trophy,
  building: Building2,
  check: CheckCheck,
  list: ListOrdered,
  gauge: Gauge,
  chart: ChartColumn,
};

/** On the home page "#plans" scrolls; from the privacy page it must go home first. */
const to = (href: string) => (href.startsWith("#") ? `/${href}` : href);

/** One link in a menu: an icon in a tile, the name and one line about it. */
function MenuLink({ item, onNavigate }: { item: Group["items"][number]; onNavigate: () => void }) {
  const Icon = ICONS[item.icon] ?? Globe;
  return (
    <Link
      href={to(item.href)}
      onClick={onNavigate}
      className="group hover:bg-muted/70 focus-visible:ring-ring flex items-start gap-3.5 rounded-xl p-3 transition-colors focus-visible:ring-2 focus-visible:outline-none"
    >
      <span className="bg-card shadow-card text-foreground flex size-10 shrink-0 items-center justify-center rounded-lg transition-transform group-hover:-translate-y-px">
        <Icon className="size-[1.15rem]" aria-hidden />
      </span>
      <span className="grid min-w-0 gap-0.5 pt-0.5">
        <span className="text-[0.95rem] font-semibold tracking-tight">{item.label}</span>
        <span className="text-muted-foreground text-sm leading-snug">{item.description}</span>
      </span>
    </Link>
  );
}

/** A link in the panel's dark column: a title, a line and an arrow. */
function Featured({ item, onNavigate }: { item: Group["featured"][number]; onNavigate: () => void }) {
  return (
    <Link
      href={to(item.href)}
      onClick={onNavigate}
      className="group grid gap-1 rounded-xl p-3 transition-colors outline-none hover:bg-white/[0.07] focus-visible:ring-2 focus-visible:ring-white/60"
    >
      <span className="flex items-center justify-between gap-2 font-semibold tracking-tight">
        {item.label}
        <ArrowUpRight
          className="size-4 shrink-0 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
          aria-hidden="true"
        />
      </span>
      <span className="text-sm leading-snug text-white/65">{item.description}</span>
    </Link>
  );
}

/**
 * The marketing header: a plain bar with one rule under it. The two menus open the moment the pointer is on them, as a
 * panel under the bar, and stay open for a moment after it leaves, so crossing the gap does not close them. The same
 * buttons open them from a keyboard or a touch screen. Under a laptop width the menu moves into a side sheet.
 */
export function SiteHeader() {
  const [sheet, setSheet] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const header = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quiet = useQuietMotion();

  const show = (label: string | null) => {
    if (timer.current) clearTimeout(timer.current);
    setOpen(label);
  };
  /** Close after a short pause, so moving from the button to the panel does not shut it. */
  const later = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(null), 140);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const group = marketing.menu.find((g) => g.label === open);

  return (
    <header
      ref={header}
      className="bg-mk-paper border-mk-line sticky top-0 z-40 border-b"
      onMouseLeave={later}
      onMouseEnter={() => {
        if (timer.current) clearTimeout(timer.current);
      }}
      onBlur={(event) => {
        if (!header.current?.contains(event.relatedTarget as Node | null)) setOpen(null);
      }}
    >
      <div className="relative mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-8">
        <Link
          href="/"
          aria-label="Cafton home"
          className="mr-4 rounded-md focus-visible:ring-2 focus-visible:outline-none"
          onClick={() => show(null)}
        >
          <Brand />
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {marketing.menu.map((g) => (
            <Button
              key={g.label}
              variant="ghost"
              size="lg"
              aria-expanded={open === g.label}
              aria-controls={`menu-${g.label}`}
              className={cn("group", open === g.label && "bg-muted")}
              onMouseEnter={() => show(g.label)}
              onClick={() => show(open === g.label ? null : g.label)}
            >
              {g.label}
              <ChevronDown
                className={cn("size-4 transition-transform duration-200", open === g.label && "rotate-180")}
                aria-hidden="true"
              />
            </Button>
          ))}
          {marketing.links.map((link) => (
            <Button
              key={link.href}
              variant="ghost"
              size="lg"
              onMouseEnter={() => show(null)}
              render={<Link href={to(link.href)}>{link.label}</Link>}
            />
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1.5" onMouseEnter={() => show(null)}>
          <A11yMenu />
          <ThemeToggle />
          <Button
            variant="outline"
            size="lg"
            className="hidden md:inline-flex"
            render={<Link href="/sign-in">Sign in</Link>}
          />
          <Button size="lg" className="hidden md:inline-flex" render={<Link href="/sign-in">Start free</Link>} />

          <Sheet open={sheet} onOpenChange={setSheet}>
            <SheetTrigger render={<Button variant="ghost" size="icon" aria-label="Open menu" className="lg:hidden" />}>
              <Menu aria-hidden="true" />
            </SheetTrigger>
            <SheetContent side="right" className="w-[min(22rem,100vw)] overflow-y-auto">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <nav aria-label="Mobile" className="mt-10 grid gap-6 px-4">
                {marketing.menu.map((g) => (
                  <div key={g.label} className="grid gap-1">
                    <p className="text-muted-foreground px-3 text-sm font-semibold">{g.label}</p>
                    {g.items.map((item) => {
                      const Icon = ICONS[item.icon] ?? Globe;
                      return (
                        <Link
                          key={item.label}
                          href={to(item.href)}
                          onClick={() => setSheet(false)}
                          className="hover:bg-muted flex items-center gap-3 rounded-md px-3 py-2.5"
                        >
                          <span className="bg-muted flex size-9 shrink-0 items-center justify-center rounded-lg">
                            <Icon className="size-4" aria-hidden />
                          </span>
                          <span className="grid min-w-0">
                            <span className="text-base font-medium">{item.label}</span>
                            <span className="text-muted-foreground truncate text-sm">{item.description}</span>
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                ))}
                <div className="grid gap-1">
                  {marketing.links.map((link) => (
                    <Link
                      key={link.href}
                      href={to(link.href)}
                      onClick={() => setSheet(false)}
                      className="hover:bg-muted rounded-md px-3 py-2.5 text-base font-medium"
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>
              </nav>
              <div className="mt-6 grid gap-2 px-4 pb-6">
                <Button render={<Link href="/sign-in">Start free</Link>} size="lg" />
                <Button render={<Link href="/sign-in">Sign in</Link>} variant="outline" size="lg" />
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      <AnimatePresence>
        {group && (
          <motion.div
            key={group.label}
            id={`menu-${group.label}`}
            role="region"
            aria-label={group.label}
            className="pointer-events-none absolute inset-x-0 top-full hidden px-4 pt-2 lg:block"
            initial={quiet ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="bg-popover text-popover-foreground pointer-events-auto mx-auto grid max-w-4xl grid-cols-[minmax(0,1fr)_17rem] overflow-hidden rounded-2xl p-2 shadow-[0_0_0_1px_var(--border),0_24px_48px_-16px_oklch(0_0_0/0.22)]">
              <div className="grid content-start gap-1 p-2">
                <p className="text-muted-foreground px-3 pt-1 pb-2 text-xs font-semibold tracking-[0.12em] uppercase">
                  {group.heading}
                </p>
                <div className="grid grid-cols-2 gap-1">
                  {group.items.map((item) => (
                    <MenuLink key={item.label} item={item} onNavigate={() => show(null)} />
                  ))}
                </div>
              </div>
              <div className="grid content-between gap-4 rounded-xl bg-neutral-950 p-3 text-white">
                <div className="grid gap-1">
                  {group.featured.map((item) => (
                    <Featured key={item.label} item={item} onNavigate={() => show(null)} />
                  ))}
                </div>
                <Link
                  href="/sign-in"
                  onClick={() => show(null)}
                  className="mx-3 mb-2 inline-flex h-10 items-center justify-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-black transition-colors outline-none hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  Start free <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
