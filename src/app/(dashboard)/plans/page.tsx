import type { Metadata } from "next";
import { Check, Minus } from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { PlanBadge } from "@/features/plans/components/plan-badge";
import { TIER } from "@/features/plans/rules/tiers";
import { cn } from "@/lib/utils";
import { getPlanAndUsage } from "@/features/plans/repository/usage";
import { featureMatrix } from "@/features/plans/rules/features";
import { PLAN_IDS, PLANS, usageRows } from "@/features/plans/rules/plans";
import { requireTenant } from "@/lib/auth/dal";
import { formatNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Plans" };

export default async function PlansPage() {
  const access = await requireTenant();
  const { plan, usage } = await getPlanAndUsage(access);

  return (
    <>
      <PageHeader title="Plans" description="What your plan allows and how much of it you use." />
      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Your plan <PlanBadge plan={plan} />
            </CardTitle>
            <CardDescription>
              {PLANS[plan].description} To change your plan, ask the Cafton team. Online payment is not available yet.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-5 md:grid-cols-3 md:gap-8">
              {usageRows(plan, usage).map((row) => (
                <li key={row.kind} className="grid content-start gap-1.5">
                  <span className="text-muted-foreground text-sm">{row.label}</span>
                  <span className="tabular-nums">
                    <span className="text-2xl font-semibold">{formatNumber(row.used)}</span>{" "}
                    <span className="text-muted-foreground text-sm">
                      {row.limit === null ? "used, no limit" : `of ${formatNumber(row.limit)}`}
                    </span>
                  </span>
                  {row.limit !== null && (
                    <span className="bg-muted block h-1.5 overflow-hidden rounded-sm" aria-hidden="true">
                      <span
                        className="bg-primary block h-full"
                        style={{ width: `${Math.min(100, (row.used / row.limit) * 100)}%` }}
                      />
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <div className="grid gap-4 lg:grid-cols-3">
          {PLAN_IDS.map((id) => (
            <Card key={id} className={cn(TIER[id].dark && "dark bg-background text-foreground", TIER[id].card)}>
              <CardHeader>
                <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                  {TIER[id].eyebrow}
                </p>
                <CardTitle className="flex items-center gap-2 text-xl font-semibold tracking-tight">
                  {PLANS[id].label}
                  {id === plan && <StatusBadge tone="success">Your plan</StatusBadge>}
                </CardTitle>
                <CardDescription className="lg:min-h-12">{PLANS[id].description}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 text-sm">
                <ul className="grid gap-1.5">
                  {usageRows(id, usage).map((row) => (
                    <li key={row.kind} className="flex justify-between gap-2">
                      <span className="text-muted-foreground">{row.label}</span>
                      <span className="font-medium tabular-nums">
                        {row.limit === null ? "No limit" : formatNumber(row.limit)}
                      </span>
                    </li>
                  ))}
                </ul>
                <ul className="grid gap-2 border-t pt-3">
                  {featureMatrix().map((feature) => {
                    const included = feature.plans.find((p) => p.plan === id)?.included;
                    return (
                      <li key={feature.key} className="flex items-start gap-2">
                        {included ? (
                          <Check className="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <Minus className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        )}
                        <span className={included ? undefined : "text-muted-foreground"}>
                          {feature.label}
                          <span className="sr-only">{included ? " included" : " not included"}</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </>
  );
}
