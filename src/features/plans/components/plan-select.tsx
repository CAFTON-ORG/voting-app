"use client";

import { useTransition } from "react";

import { SelectInput } from "@/components/shared/select-field";

import { setPlanAction } from "@/features/admin/actions/admin";
import { PLAN_IDS, PLANS, type PlanId } from "../rules/plans";
import { notify } from "@/components/shared/form-feedback";

/** The plan of one business, changed in place by the platform team. */
export function PlanSelect({ organizationId, name, plan }: { organizationId: string; name: string; plan: PlanId }) {
  const [pending, startTransition] = useTransition();
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <SelectInput
        aria-label={`Plan of ${name}`}
        className="w-32"
        value={plan}
        disabled={pending}
        options={PLAN_IDS.map((id) => ({ value: id, label: PLANS[id].label }))}
        onValueChange={(next) =>
          next && next !== plan && startTransition(async () => notify(await setPlanAction(organizationId, next)))
        }
      />
    </span>
  );
}
