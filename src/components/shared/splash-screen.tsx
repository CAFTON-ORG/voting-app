import { siteConfig } from "@/config/site";
import { IndeterminateBar } from "@/components/shared/progress-bar";

import { BallotScene } from "./ballot-scene";

/**
 * Full-screen screen shown while the app boots and the auth session is being resolved. Covers the whole viewport so no
 * half-rendered UI flashes. The rows of a ballot fill in one by one, which is what the product does, so the wait says
 * something about it instead of showing a logo.
 */
export function SplashScreen() {
  return (
    <div className="bg-background fixed inset-0 z-50 grid place-items-center overflow-hidden px-6">
      <div className="relative flex flex-col items-center gap-7">
        <BallotScene variant="loading" />
        <div className="grid justify-items-center gap-1.5 text-center">
          <p className="text-lg font-semibold tracking-tight">Getting your ballot box ready</p>
          <p className="text-muted-foreground text-sm">{siteConfig.name}</p>
        </div>
        <IndeterminateBar />
      </div>
    </div>
  );
}
