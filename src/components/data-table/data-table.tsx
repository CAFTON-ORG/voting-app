"use client";

import { Fragment, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronRight, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { SortDirection } from "@/lib/table-params";
import { cn } from "@/lib/utils";

export type Column<T> = {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  sortable?: boolean;
  align?: "right";
  className?: string;
  /** Hide this column below a breakpoint so the table fits phones. */
  hideBelow?: "sm" | "md" | "lg" | "xl";
};

const HIDE_BELOW = {
  sm: "max-sm:hidden",
  md: "max-md:hidden",
  lg: "max-lg:hidden",
  xl: "max-xl:hidden",
} as const;

const columnClass = (column: Pick<Column<never>, "align" | "hideBelow" | "className">) =>
  cn(column.align === "right" && "text-right", column.hideBelow && HIDE_BELOW[column.hideBelow], column.className);

function SortButton({
  label,
  active,
  direction,
  onClick,
}: {
  label: string;
  active: boolean;
  direction: SortDirection;
  onClick: () => void;
}) {
  const Icon = !active ? ChevronsUpDown : direction === "asc" ? ArrowUp : ArrowDown;
  return (
    <Button
      variant="ghost"
      size="sm"
      className="-ml-2.5 h-8 px-2.5 text-xs font-semibold tracking-wide uppercase"
      onClick={onClick}
    >
      {label}
      <Icon className={cn("size-3.5", !active && "text-muted-foreground")} aria-hidden="true" />
    </Button>
  );
}

export function DataTable<T>({
  columns,
  rows,
  getRowId,
  caption,
  loading = false,
  fetching = false,
  skeletonRows = 8,
  sort,
  direction,
  onSortChange,
  selected,
  onSelectedChange,
  empty,
  renderDetail,
  detailLabel,
}: {
  columns: Column<T>[];
  rows: T[];
  getRowId: (row: T) => string;
  /** Screen-reader name for the table. */
  caption: string;
  /** First load: show skeleton rows. */
  loading?: boolean;
  /** Refetching (new page, filter): keep rows, dim them. */
  fetching?: boolean;
  skeletonRows?: number;
  sort?: string;
  direction?: SortDirection;
  onSortChange?: (column: string, direction: SortDirection) => void;
  /** Provide both to enable row selection. */
  selected?: ReadonlySet<string>;
  onSelectedChange?: (ids: Set<string>) => void;
  /** Shown instead of the body when there are no rows. */
  empty?: ReactNode;
  /**
   * Makes every row expandable (the disclosure pattern: a button with `aria-expanded` in the first
   * column) and draws this under an open row, across all columns. Use it when a row has a few lines of
   * detail that people want to read in place, like the lines of a journal entry; use a dialog or a page
   * for anything you edit.
   */
  renderDetail?: (row: T) => ReactNode;
  /** Names the expand button for screen readers, like "Show the lines of JE-0001". */
  detailLabel?: (row: T) => string;
}) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const expandable = !!renderDetail;
  const selectable = !!selected && !!onSelectedChange;
  const pageIds = rows.map(getRowId);
  const selectedOnPage = pageIds.filter((id) => selected?.has(id)).length;
  const allSelected = pageIds.length > 0 && selectedOnPage === pageIds.length;
  const someSelected = selectedOnPage > 0 && !allSelected;

  function toggleAll(checked: boolean) {
    if (!selected || !onSelectedChange) return;
    const next = new Set(selected);
    for (const id of pageIds) {
      if (checked) next.add(id);
      else next.delete(id);
    }
    onSelectedChange(next);
  }

  function toggleRow(id: string, checked: boolean) {
    if (!selected || !onSelectedChange) return;
    const next = new Set(selected);
    if (checked) next.add(id);
    else next.delete(id);
    onSelectedChange(next);
  }

  const leading = (selectable ? 1 : 0) + (expandable ? 1 : 0);
  const colSpan = columns.length + leading;

  function toggleOpen(id: string) {
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  return (
    <div className={cn("transition-opacity", fetching && !loading && "opacity-60")} aria-busy={loading || fetching}>
      {/* With nothing to list, the empty state stands alone: column headings over no rows only add noise. */}
      <Table className={!loading && rows.length === 0 ? "sr-only" : undefined}>
        <caption className="sr-only">{caption}</caption>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {expandable && (
              <TableHead scope="col" className="w-10 pl-3">
                <span className="sr-only">Show details</span>
              </TableHead>
            )}
            {selectable && (
              <TableHead scope="col" className="w-12 pl-3">
                <Checkbox
                  aria-label="Select all rows on this page"
                  checked={allSelected}
                  indeterminate={someSelected}
                  onCheckedChange={(checked) => toggleAll(checked === true)}
                  disabled={loading || rows.length === 0}
                />
              </TableHead>
            )}
            {columns.map((column) => (
              <TableHead
                key={column.id}
                scope="col"
                className={columnClass(column)}
                aria-sort={
                  column.sortable && sort === column.id ? (direction === "asc" ? "ascending" : "descending") : undefined
                }
              >
                {column.sortable && onSortChange ? (
                  <SortButton
                    label={column.header}
                    active={sort === column.id}
                    direction={direction ?? "asc"}
                    onClick={() => onSortChange(column.id, sort === column.id && direction === "asc" ? "desc" : "asc")}
                  />
                ) : (
                  column.header
                )}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>

        <TableBody>
          {loading &&
            Array.from({ length: skeletonRows }, (_, row) => (
              <TableRow key={row} className="hover:bg-transparent">
                {Array.from({ length: colSpan }, (_, cell) => (
                  <TableCell key={cell} className={cell >= leading ? columnClass(columns[cell - leading]) : undefined}>
                    <Skeleton className="h-4 w-full max-w-40" />
                  </TableCell>
                ))}
              </TableRow>
            ))}

          {!loading &&
            rows.map((row) => {
              const id = getRowId(row);
              const isSelected = !!selected?.has(id);
              const isOpen = open.has(id);
              return (
                <Fragment key={id}>
                  <TableRow data-state={isSelected ? "selected" : undefined}>
                    {expandable && (
                      <TableCell className="pl-3">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-expanded={isOpen}
                          aria-controls={`detail-${id}`}
                          aria-label={detailLabel ? detailLabel(row) : `Show details of row ${id}`}
                          onClick={() => toggleOpen(id)}
                        >
                          <ChevronRight
                            aria-hidden="true"
                            className={cn("transition-transform", isOpen && "rotate-90")}
                          />
                        </Button>
                      </TableCell>
                    )}
                    {selectable && (
                      <TableCell className="pl-3">
                        <Checkbox
                          aria-label={`Select row ${id}`}
                          checked={isSelected}
                          onCheckedChange={(checked) => toggleRow(id, checked === true)}
                        />
                      </TableCell>
                    )}
                    {columns.map((column) => (
                      <TableCell key={column.id} className={columnClass(column)}>
                        {column.cell(row)}
                      </TableCell>
                    ))}
                  </TableRow>
                  {isOpen && renderDetail && (
                    <TableRow id={`detail-${id}`} className="bg-muted/30 hover:bg-muted/30">
                      <TableCell colSpan={colSpan} className="px-4 py-3">
                        {renderDetail(row)}
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })}
        </TableBody>
      </Table>

      {!loading && rows.length === 0 && empty}
    </div>
  );
}
