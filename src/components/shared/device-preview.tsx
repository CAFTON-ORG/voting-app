"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { Monitor, Smartphone } from "lucide-react";

import { DeviceFrame, type Device } from "@/components/shared/device-frame";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const NARROW = "(max-width: 639px)";

function watchNarrow(changed: () => void) {
  const query = window.matchMedia(NARROW);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}

/** An editor's preview, switchable between a wide screen and a phone. It is a picture: nothing in it can be pressed. */
export function DevicePreview({ address, children }: { address: string; children: ReactNode }) {
  const [picked, setDevice] = useState<Device | null>(null);
  // A desktop page shrunk onto a phone cannot be read, so a phone starts with the phone view.
  const narrow = useSyncExternalStore(
    watchNarrow,
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
  const device = picked ?? (narrow ? "phone" : "desktop");
  return (
    <section aria-label="Preview" className="grid gap-3 xl:sticky xl:top-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted-foreground text-sm">Live preview</p>
        <Tabs value={device} onValueChange={(value) => setDevice(value as Device)}>
          <TabsList aria-label="Preview on">
            <TabsTrigger value="desktop" className="gap-1.5 px-3">
              <Monitor aria-hidden="true" /> Desktop
            </TabsTrigger>
            <TabsTrigger value="phone" className="gap-1.5 px-3">
              <Smartphone aria-hidden="true" /> Phone
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <DeviceFrame device={device} url={address} label="Preview of your website" className="h-[46rem] max-h-[75svh]">
        <div inert>{children}</div>
      </DeviceFrame>
    </section>
  );
}
