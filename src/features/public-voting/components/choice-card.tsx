"use client";

import { useState, type ReactNode } from "react";

import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetBody, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { OptionView } from "@/features/events/types/core";
import { publicMediaUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";

/**
 * A choice's picture, filling its box. Without a photo the Cafton mark stands in on a soft wash of the event's color,
 * as an event with no cover does, so no card has a hole in it and none looks unfinished.
 */
export function ChoicePhoto({ option, className }: { option: OptionView; className?: string }) {
  const photo = publicMediaUrl(option.imagePath);
  return (
    <span
      className={cn("relative flex aspect-[4/5] items-center justify-center overflow-hidden", className)}
      style={photo ? undefined : { backgroundColor: "color-mix(in oklab, var(--primary) 9%, var(--muted))" }}
    >
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
      ) : (
        <Logo aria-hidden="true" className="text-foreground/25 relative" style={{ height: "2.2em", width: "auto" }} />
      )}
    </span>
  );
}

/**
 * "View profile": the large photo and the whole description in a side panel, so a voter's choices so far stay on the
 * page behind it. `action` is the button to choose them from there, where a ballot is being filled in.
 */
export function ChoiceProfile({
  option,
  action,
  className,
}: {
  option: OptionView;
  action?: (close: () => void) => ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="link" className={className} onClick={() => setOpen(true)}>
        View profile<span className="sr-only"> of {option.name}</span>
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md">
          <SheetHeader>
            <SheetTitle>{option.name}</SheetTitle>
          </SheetHeader>
          <SheetBody className="grid content-start gap-4">
            <ChoicePhoto option={option} className="w-full rounded-lg text-3xl" />
            <p className="text-muted-foreground">
              No. {option.number}
              {option.subtitle ? ` · ${option.subtitle}` : ""}
            </p>
            {option.description && <p className="whitespace-pre-wrap">{option.description}</p>}
          </SheetBody>
          {action && <SheetFooter>{action(() => setOpen(false))}</SheetFooter>}
        </SheetContent>
      </Sheet>
    </>
  );
}

/**
 * One choice as a card: photo, ballot number, name. `children` is what sits over the photo's top right corner (the mark
 * on a ballot). `short` is for a question where nobody has a photo: the initials need far less room than a portrait.
 */
export function ChoiceCardFace({
  option,
  short = false,
  children,
}: {
  option: OptionView;
  short?: boolean;
  children?: ReactNode;
}) {
  return (
    <>
      <span className="relative block overflow-hidden">
        <ChoicePhoto option={option} className={cn("w-full", short && "aspect-[3/2]")} />
        {children}
        <span className="bg-card/95 text-card-foreground absolute top-2 left-2 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums shadow-sm">
          No. {option.number}
        </span>
      </span>
      <span className="grid flex-1 content-start gap-0.5 p-3">
        <span className="leading-snug font-semibold text-balance">{option.name}</span>
        {option.subtitle && <span className="text-muted-foreground text-sm">{option.subtitle}</span>}
      </span>
    </>
  );
}
