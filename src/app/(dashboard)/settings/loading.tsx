import { CardSkeleton, FormSkeleton, PageHeaderSkeleton, SkeletonRegion } from "@/components/shared/skeletons";

export default function Loading() {
  return (
    <SkeletonRegion>
      <PageHeaderSkeleton />
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
        <FormSkeleton fields={2} />
        <CardSkeleton />
      </div>
    </SkeletonRegion>
  );
}
