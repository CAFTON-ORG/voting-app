import type { ReactNode } from "react";

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  // Stacks on phones: a long description plus two action buttons do not fit side by side.
  return (
    // Title and buttons share a row only where both fit (decided by the space the header has, not the screen), so a
    // long title is never squeezed into a narrow column beside them.
    <div className="@container mb-6">
      <div className="flex flex-col gap-4 @3xl:flex-row @3xl:items-end @3xl:justify-between @3xl:gap-6">
        <div className="min-w-0">
          <h1 className="text-3xl text-balance">{title}</h1>
          {description && <p className="text-muted-foreground mt-1.5 max-w-3xl text-base text-pretty">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </div>
  );
}
