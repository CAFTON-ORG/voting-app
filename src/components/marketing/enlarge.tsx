"use client";

import type { ReactNode } from "react";
import { Maximize2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

/**
 * A button that opens its content in a near full-screen window, for a demo that is easier to use with room to spare. The
 * window carries the marketing colors too (it opens outside the page, so it brings them with it).
 */
export function Enlarge({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button variant="outline" size="lg">
            <Maximize2 aria-hidden="true" /> Enlarge
          </Button>
        }
      />
      <DialogContent
        showCloseButton
        size="full"
        className="mk bg-mk-paper text-mk-ink h-[94dvh] max-h-[94dvh] rounded-3xl sm:max-w-[min(96vw,96rem)]"
      >
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <div className="h-full min-h-0 overflow-auto p-3 sm:p-5">{children}</div>
      </DialogContent>
    </Dialog>
  );
}
