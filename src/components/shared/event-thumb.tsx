import { Logo } from "@/components/shared/logo";
import { themeOf } from "@/config/themes";
import { publicMediaUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";

/**
 * An event's picture on a card: its cover photo or, without one, the Cafton mark on a soft wash of the event's own
 * color, as the first voting app drew a missing cover. Every card keeps the same shape, and a list of events can be
 * told apart at a glance. Decorative: the card's title names the event.
 */
export function EventThumb({ theme, cover, className }: { theme: string; cover?: string | null; className?: string }) {
  const src = publicMediaUrl(cover);
  const color = themeOf(theme).primary;
  return (
    <div
      aria-hidden="true"
      className={cn("relative flex aspect-[16/7] items-center justify-center overflow-hidden", className)}
      style={{ backgroundColor: `color-mix(in oklch, ${color} 10%, var(--card))` }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
      ) : (
        <Logo size={34} className="text-foreground/25" />
      )}
    </div>
  );
}
