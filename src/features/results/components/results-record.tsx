import { MOTION_LABEL, PASS_RULE_INFO } from "@/features/events/rules/pass";
import { ACCESS_INFO, METHOD_INFO } from "@/features/events/rules/methods";
import type { EventDetail } from "@/features/events/types/core";
import { describeAudit } from "@/features/tenancy/rules/audit-labels";
import { formatMoment } from "@/lib/time-zone";

import type { EventResults, getElectionRecord } from "../repository/results";

type Record_ = Awaited<ReturnType<typeof getElectionRecord>>;

const cell = "border-b py-1.5 pr-3 align-top last:pr-0";
const head = `${cell} text-muted-foreground text-left text-xs font-semibold`;

/**
 * The count written out as a document: how the vote was run, every question's figures, what happened and when, and
 * places for the committee to sign. It holds nothing about who voted.
 */
export function ResultsRecord({
  organizationName,
  timeZone,
  event,
  results,
  record,
  producedBy,
  producedAt,
}: {
  organizationName: string;
  timeZone: string;
  event: Pick<
    EventDetail,
    "name" | "state" | "access" | "allowedDomains" | "opensAt" | "closesAt" | "sealedAt" | "finalizedAt"
  >;
  results: EventResults;
  record: Record_;
  producedBy: string;
  producedAt: Date;
}) {
  const moment = (date: Date | null) => (date ? formatMoment(date, timeZone) : "—");
  const final = event.state === "finalized";
  const listed = event.access === "list" || event.access === "code";
  const facts: [string, string][] = [
    [
      "Who could vote",
      event.access === "domain" ? event.allowedDomains.map((d) => `@${d}`).join(", ") : ACCESS_INFO[event.access].label,
    ],
    ["Voting opened", moment(event.opensAt)],
    ["Voting closed", moment(event.closesAt)],
    ["Ballots sealed", moment(event.sealedAt)],
    ["Results finalized", final ? moment(event.finalizedAt) : "Not yet"],
    ["Ballots counted", results.ballots.toLocaleString("en-US")],
    ...(listed && record.listed > 0
      ? ([
          ["Voters listed", record.listed.toLocaleString("en-US")],
          ["Turnout", `${Math.round((record.voted / record.listed) * 1000) / 10}%`],
        ] as [string, string][])
      : []),
    ...(results.quorum
      ? ([["Quorum", `${results.quorum.needed} ballots, ${results.quorum.met ? "met" : "not met"}`]] as [
          string,
          string,
        ][])
      : []),
  ];

  return (
    <article className="grid gap-8 text-sm">
      <header className="border-border grid gap-1 border-b pb-4">
        <p className="font-semibold">{organizationName}</p>
        <h1 className="text-3xl text-balance">{event.name}</h1>
        <p className="text-muted-foreground">
          {final ? "Record of results" : "Provisional record: the results are not final"}
        </p>
      </header>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4 print:grid-cols-4">
        {facts.map(([label, value]) => (
          <div key={label} className="grid gap-0.5">
            <dt className="text-muted-foreground text-xs">{label}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>

      {results.contests.map((contest, index) => {
        const { result, motion } = contest;
        const score = contest.method === "score";
        return (
          <section key={contest.id} className="grid break-inside-avoid gap-2">
            <h2 className="font-display text-xl">
              {index + 1}. {contest.title}
            </h2>
            <p className="text-muted-foreground">
              {METHOD_INFO[contest.method].label}. {result.answered} answered, {result.abstained} abstained.
            </p>
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th scope="col" className={head}>
                    Choice
                  </th>
                  <th scope="col" className={`${head} text-right`}>
                    {score ? "Ratings" : contest.method === "ranked" ? "First choices" : "Votes"}
                  </th>
                  <th scope="col" className={`${head} text-right`}>
                    {score ? "Average" : "Share"}
                  </th>
                  <th scope="col" className={head}>
                    Note
                  </th>
                </tr>
              </thead>
              <tbody>
                {result.options.map((option) => (
                  <tr key={option.id} className={option.winner && !motion ? "font-semibold" : undefined}>
                    <td className={cell}>{option.name}</td>
                    <td className={`${cell} text-right tabular-nums`}>{option.votes}</td>
                    <td className={`${cell} text-right tabular-nums`}>
                      {score ? (option.average ?? 0).toFixed(2) : `${option.share}%`}
                    </td>
                    <td className={cell}>
                      {[option.winner && !motion ? "Winner" : "", option.withdrawn ? "Withdrawn" : ""]
                        .filter(Boolean)
                        .join(", ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {motion && (
              <p className="font-semibold">
                {MOTION_LABEL[motion.outcome]}. Needed: {PASS_RULE_INFO[motion.rule].label.toLowerCase()} in favour of “
                {motion.forName}”. Counted: {motion.yes} for, {motion.no} against.
              </p>
            )}
            {result.tie && (
              <p className="font-semibold">Tie for a winning place. To be decided by the organization&apos;s rules.</p>
            )}
            {result.rounds.length > 1 && (
              <ol className="text-muted-foreground grid gap-0.5">
                {result.rounds.map((round, r) => (
                  <li key={r}>
                    Round {r + 1}:{" "}
                    {result.options
                      .filter((o) => o.id in round.counts)
                      .sort((a, b) => round.counts[b.id] - round.counts[a.id])
                      .map((o) => `${o.name} ${round.counts[o.id]}`)
                      .join(", ")}
                    {round.exhausted > 0 ? `; ${round.exhausted} with no choice left` : ""}
                  </li>
                ))}
              </ol>
            )}
          </section>
        );
      })}

      <section className="grid break-inside-avoid gap-2">
        <h2 className="font-display text-xl">How the vote ran</h2>
        {record.history.length === 0 && <p className="text-muted-foreground">No changes of state were recorded.</p>}
        <table className={record.history.length === 0 ? "hidden" : "w-full border-collapse"}>
          <thead>
            <tr>
              <th scope="col" className={head}>
                When
              </th>
              <th scope="col" className={head}>
                What happened
              </th>
              <th scope="col" className={head}>
                Reason given
              </th>
            </tr>
          </thead>
          <tbody>
            {record.history.map((entry, index) => (
              <tr key={index}>
                <td className={`${cell} whitespace-nowrap tabular-nums`}>{moment(entry.at)}</td>
                <td className={cell}>{describeAudit(entry.action)}</td>
                <td className={cell}>{entry.reason ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="grid break-inside-avoid gap-6">
        <p>We have reviewed this count and record it as the result of this vote.</p>
        <div className="grid grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="grid gap-1 pt-8">
              <span className="border-border border-t pt-1">Signature over printed name</span>
              <span className="text-muted-foreground text-xs">Position and date</span>
            </div>
          ))}
        </div>
      </section>

      <footer className="text-muted-foreground border-t pt-3 text-xs">
        Produced with {producedBy} on {moment(producedAt)}. Ballots are stored without voters&apos; names.
      </footer>
    </article>
  );
}
