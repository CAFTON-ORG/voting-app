import { SkeletonRegion } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

/** The shape of the editor while it loads: a top bar, the steps, the settings and the preview. */
export default function Loading() {
  return (
    <SkeletonRegion>
      <div className="flex h-dvh flex-col">
        <div className="flex h-14 items-center gap-3 border-b px-4">
          <Skeleton className="h-5 w-56" />
          <Skeleton className="ml-auto h-8 w-40 rounded-lg" />
        </div>
        <div className="flex min-h-0 flex-1">
          <div className="hidden w-60 shrink-0 content-start gap-2 border-r p-3 xl:grid">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-14 rounded-lg" />
            ))}
          </div>
          <div className="grid w-full content-start gap-3 border-r p-6 lg:w-[26rem] lg:shrink-0 xl:w-[30rem]">
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-14 rounded-lg" />
            <Skeleton className="h-64 rounded-lg" />
          </div>
          <div className="bg-muted/40 hidden flex-1 p-8 lg:block">
            <Skeleton className="size-full rounded-xl" />
          </div>
        </div>
      </div>
    </SkeletonRegion>
  );
}
