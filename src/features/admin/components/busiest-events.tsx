import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

import type { VoterFunnelRow } from "../repository/admin";
import { share } from "../rules/insights";
import { SERIES_BG, SERIES_TEXT } from "./chart-palette";

/** A small ring for one share, drawn by hand so a table of them stays light. One hue; the percentage is written. */
function ShareRing({ percent }: { percent: number }) {
  const r = 15.9155; // A circumference of 100, so the dash is the percentage.
  return (
    <svg viewBox="0 0 36 36" className="size-8 -rotate-90" aria-hidden="true">
      <circle cx="18" cy="18" r={r} fill="none" strokeWidth="4" className="stroke-muted" />
      <circle
        cx="18"
        cy="18"
        r={r}
        fill="none"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={`${Math.min(percent, 100)} 100`}
        className={cn("stroke-current", SERIES_TEXT, percent === 0 && "hidden")}
      />
    </svg>
  );
}

const STEPS = [
  { key: "pageViews", label: "Page" },
  { key: "ballotViews", label: "Ballot" },
  { key: "ballots", label: "Cast" },
] as const;

/**
 * The events with the most page openings, each with its own small funnel (page, ballot, cast, as bars on one scale
 * across the table) and a ring for the share of page openings that became ballots.
 */
export function BusiestEvents({ events }: { events: VoterFunnelRow[] }) {
  if (events.length === 0) {
    return <p className="text-muted-foreground text-sm">No event has been opened or voted in during this period.</p>;
  }
  const max = Math.max(1, ...events.map((e) => Math.max(e.pageViews, e.ballotViews, e.ballots)));
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Event</TableHead>
          <TableHead className="w-[45%] min-w-56">Page opened, ballot opened, ballot cast</TableHead>
          <TableHead className="text-right">Page to ballot</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {events.map((e) => {
          const percent = share(e.ballots, e.pageViews);
          return (
            <TableRow key={e.eventId}>
              <TableCell>
                <span className="grid">
                  <span className="font-medium">{e.eventName}</span>
                  <span className="text-muted-foreground text-xs">{e.organizationName}</span>
                </span>
              </TableCell>
              <TableCell>
                <ul className="grid gap-1">
                  {STEPS.map((step, i) => (
                    <li
                      key={step.key}
                      className="grid grid-cols-[3rem_minmax(0,1fr)_3.5rem] items-center gap-2 text-xs"
                    >
                      <span className="text-muted-foreground">{step.label}</span>
                      <span className="bg-muted h-1.5 overflow-hidden rounded-full" aria-hidden="true">
                        <span
                          className={cn("block h-full rounded-full", SERIES_BG)}
                          style={{ width: `${(e[step.key] / max) * 100}%`, opacity: 1 - i * 0.2 }}
                        />
                      </span>
                      <span className="text-right tabular-nums">{formatNumber(e[step.key])}</span>
                    </li>
                  ))}
                </ul>
              </TableCell>
              <TableCell>
                <span className="flex items-center justify-end gap-2">
                  <span className="font-medium tabular-nums">{e.pageViews > 0 ? `${percent}%` : "—"}</span>
                  <ShareRing percent={percent} />
                </span>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
