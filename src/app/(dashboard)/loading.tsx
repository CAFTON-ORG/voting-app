import { CardSkeleton, SkeletonRegion } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Shown inside the dashboard shell while a page loads: the sidebar and top bar stay, and the page area shows the shape of
 * the overview, a dark panel with four figures and two cards under it, so the screen does not jump when it arrives.
 */
export default function Loading() {
  return (
    <SkeletonRegion>
      <div className="bg-sidebar grid gap-6 rounded-2xl p-6 sm:p-8">
        <div className="grid gap-3">
          <Skeleton className="bg-sidebar-accent h-4 w-56" />
          <Skeleton className="bg-sidebar-accent h-9 w-72 max-w-full" />
        </div>
        <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="bg-sidebar-accent/40 grid gap-3 rounded-xl p-4">
              <Skeleton className="bg-sidebar-accent size-9 rounded-full" />
              <Skeleton className="bg-sidebar-accent mt-2 h-8 w-20" />
              <Skeleton className="bg-sidebar-accent h-4 w-32" />
            </div>
          ))}
        </div>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <CardSkeleton className="xl:col-span-2" lines={5} />
        <CardSkeleton lines={6} />
      </div>
    </SkeletonRegion>
  );
}
