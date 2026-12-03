import Link from "next/link";
import { Check, Minus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { legal } from "@/config/legal";
import { featureMatrix } from "@/features/plans/rules/features";
import { LIMIT_LABEL, PLAN_IDS, PLANS, type LimitKind } from "@/features/plans/rules/plans";
import { TIER } from "@/features/plans/rules/tiers";
import { cn } from "@/lib/utils";

const ALWAYS = ["Sealed ballots", "Receipts", "Public website and voting pages", "Activity log"];

/** The plans side by side, drawn from the same rules the server enforces. */
export function PlanCards() {
  return (
    // A subgrid, so the name, limits, features and button of the three plans line up across the row.
    <div className="grid gap-4 text-left lg:grid-cols-3 lg:grid-rows-[auto_auto_1fr_auto]">
      {PLAN_IDS.map((id) => (
        <Card
          key={id}
          className={cn(
            "gap-6 p-6 lg:row-span-4 lg:grid lg:grid-rows-subgrid",
            // The Pro card is the black one: its own tokens, so text, rules and buttons all turn with it.
            TIER[id].dark
              ? "dark bg-background text-foreground [.dark_&]:bg-[oklch(0.21_0_0)] [.dark_&]:ring-1 [.dark_&]:ring-white/15"
              : "bg-mk-paper text-mk-ink",
            TIER[id].card,
          )}
        >
          <div>
            <p className="text-xs font-semibold tracking-wide uppercase opacity-70">{TIER[id].eyebrow}</p>
            <h3 className="mt-2 text-2xl font-semibold tracking-tight">{PLANS[id].label}</h3>
            <p className="mt-2 opacity-80">{PLANS[id].description}</p>
          </div>
          <dl className="grid gap-2">
            {(Object.keys(LIMIT_LABEL) as LimitKind[]).map((kind) => (
              <div key={kind} className="flex justify-between gap-3">
                <dt className="opacity-80">{LIMIT_LABEL[kind]}</dt>
                <dd className="font-semibold tabular-nums">
                  {PLANS[id].limits[kind]?.toLocaleString("en-US") ?? "No limit"}
                </dd>
              </div>
            ))}
          </dl>
          <ul className="grid gap-2.5 border-t pt-5">
            {ALWAYS.map((line) => (
              <li key={line} className="flex items-start gap-2.5">
                <Check className="mt-1 size-4 shrink-0" aria-hidden="true" /> {line}
              </li>
            ))}
            {featureMatrix().map((feature) => {
              const included = feature.plans.find((p) => p.plan === id)?.included;
              return (
                <li key={feature.key} className={cn("flex items-start gap-2.5", !included && "opacity-60")}>
                  {included ? (
                    <Check className="mt-1 size-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Minus className="mt-1 size-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {feature.label}
                    <span className="sr-only">{included ? " included" : " not included"}</span>
                  </span>
                </li>
              );
            })}
          </ul>
          {id === "free" ? (
            <Button size="lg" className="w-full" render={<Link href="/sign-in">Start free</Link>} />
          ) : (
            // No price is published yet, so a paid plan is a conversation, not a checkout.
            <Button
              size="lg"
              variant={TIER[id].dark ? "default" : "outline"}
              className="w-full"
              render={
                <a href={`mailto:${legal.email}?subject=${encodeURIComponent(`${PLANS[id].label} plan`)}`}>
                  Ask about {PLANS[id].label}
                </a>
              }
            />
          )}
        </Card>
      ))}
    </div>
  );
}
