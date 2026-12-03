import { Check } from "lucide-react";

const ROWS = [
  { label: "Yes", marked: true },
  { label: "No", marked: false },
  { label: "Abstain", marked: false },
];

/**
 * A ballot as it looks in the product, with made-up content: the picture of the page is the thing itself, not an
 * illustration of it. Decorative, so it is hidden from assistive technology; the words beside it say what it shows.
 */
export function SpecimenBallot() {
  return (
    <div aria-hidden="true" className="mx-auto w-full max-w-md">
      <div className="bg-card shadow-card grid gap-5 rounded-2xl p-6 sm:p-7">
        <div className="border-mk-line flex items-baseline justify-between gap-4 border-b pb-3 text-sm">
          <span className="font-semibold">Sample ballot</span>
          <span className="text-mk-ink-soft">Question 1 of 3</span>
        </div>
        <div className="grid gap-1">
          <p className="text-xl font-semibold">Approve the 2027 budget?</p>
          <p className="text-mk-ink-soft text-sm">Passes with two thirds of Yes and No votes.</p>
        </div>
        <ul className="grid gap-2.5">
          {ROWS.map((row) => (
            <li
              key={row.label}
              className={
                row.marked
                  ? "border-mk-accent bg-mk-paper-2 flex items-center justify-between gap-4 rounded-lg border px-4 py-3"
                  : "border-mk-line flex items-center justify-between gap-4 rounded-lg border px-4 py-3"
              }
            >
              <span className="text-lg font-medium">{row.label}</span>
              <span
                className={
                  row.marked
                    ? "border-mk-accent bg-mk-accent text-mk-on-accent flex size-6 items-center justify-center rounded-full border"
                    : "border-mk-line size-6 rounded-full border"
                }
              >
                {row.marked && <Check className="size-4" strokeWidth={3} />}
              </span>
            </li>
          ))}
        </ul>
        <div className="border-mk-line grid gap-1 border-t border-dashed pt-4">
          <p className="text-mk-ink-soft text-sm">Your receipt, after you submit</p>
          <p className="font-mono text-lg font-semibold tracking-wider">XXXX-XXXX-XXXX-XXXX</p>
        </div>
      </div>
    </div>
  );
}
