import type { ReactNode } from "react";

import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { cn } from "@/lib/utils";

/** The website's frame. Its buttons and tabs are the product's own, a size up. */
export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className={cn(
        "mk bg-mk-paper text-mk-ink flex min-h-full flex-1 flex-col",
        // One size for every tab group on this side (the plan period, the device, the seat plan): 48px tall, 16px text.
        "[&_[data-slot=tabs-list]]:h-12! [&_[data-slot=tabs-list]]:p-1",
        "[&_[data-slot=tabs-trigger]]:px-5 [&_[data-slot=tabs-trigger]]:text-base",
        // The shadcn "lg" button is 36px tall; on this side of the product the main buttons are 44px, with larger text.
        "[&_[data-slot=button].h-9]:h-11 [&_[data-slot=button].h-9]:px-5 [&_[data-slot=button].h-9]:text-base",
      )}
    >
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
