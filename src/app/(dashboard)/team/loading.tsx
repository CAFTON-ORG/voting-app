import { CardSkeleton, ListSkeleton, PageHeaderSkeleton, SkeletonRegion } from "@/components/shared/skeletons";

export default function Loading() {
  return (
    <SkeletonRegion>
      <PageHeaderSkeleton />
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
        <ListSkeleton rows={4} />
        <CardSkeleton />
      </div>
    </SkeletonRegion>
  );
}
