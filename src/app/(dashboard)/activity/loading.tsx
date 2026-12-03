import { PageHeaderSkeleton, SkeletonRegion, TableSkeleton } from "@/components/shared/skeletons";

export default function Loading() {
  return (
    <SkeletonRegion>
      <PageHeaderSkeleton />
      <TableSkeleton columns={4} rows={10} />
    </SkeletonRegion>
  );
}
