"use client";

import { Lock } from "lucide-react";

import { SelectField } from "@/components/shared/select-field";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

import { isAdvancedMethod, METHOD_INFO } from "../../rules/methods";
import { isPassRule, PASS_RULE_INFO } from "../../rules/pass";
import { METHODS, PASS_RULES, type ContestView, type Method } from "../../types/core";
import { METHOD_LOOK } from "./method-icons";

export type ContestSettings = Pick<
  ContestView,
  "title" | "description" | "method" | "minChoices" | "maxChoices" | "maxScore" | "allowAbstain" | "passRule"
>;

function NumberSetting({
  id,
  label,
  value,
  min,
  max,
  onSave,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  onSave: (value: number) => void;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        key={value}
        id={id}
        type="number"
        min={min}
        max={max}
        defaultValue={value}
        onBlur={(event) => {
          const next = Math.round(Number(event.target.value));
          if (Number.isFinite(next) && next >= min && next <= max && next !== value) onSave(next);
          else event.target.value = String(value);
        }}
        onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
      />
    </div>
  );
}

/** Everything about the selected question. Each change is saved as soon as it is made. */
export function Inspector({
  contest,
  advancedAllowed,
  onChange,
}: {
  contest: ContestView;
  advancedAllowed: boolean;
  onChange: (patch: Partial<ContestSettings>) => void;
}) {
  const { id, method } = contest;
  return (
    <div className="grid gap-6">
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">How voters answer</legend>
        {METHODS.map((value) => {
          const look = METHOD_LOOK[value];
          const Icon = look.icon;
          const locked = isAdvancedMethod(value) && !advancedAllowed && method !== value;
          return (
            <label
              key={value}
              className={cn(
                "has-focus-visible:ring-ring flex cursor-pointer items-center gap-3 rounded-xl border p-2.5 text-sm transition-colors has-focus-visible:ring-2",
                method === value ? "border-primary bg-primary/5" : "hover:border-foreground/20",
                locked && "cursor-not-allowed opacity-60",
              )}
            >
              <input
                type="radio"
                name={`method-${id}`}
                className="sr-only"
                checked={method === value}
                disabled={locked}
                onChange={() =>
                  onChange({ method: value as Method, maxChoices: value === "multiple" ? 2 : 1, minChoices: 1 })
                }
              />
              <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", look.tint)}>
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="flex-1 font-medium">{METHOD_INFO[value].label}</span>
              {locked && (
                <span className="text-muted-foreground flex items-center gap-1 text-xs">
                  <Lock className="size-3" aria-hidden="true" /> Starter
                </span>
              )}
            </label>
          );
        })}
        <p className="text-muted-foreground text-xs">{METHOD_INFO[method].hint}</p>
      </fieldset>

      {method === "yes_no" && (
        <SelectField
          label="Needed to pass"
          name={`pass-${id}`}
          value={contest.passRule}
          onValueChange={(value) => isPassRule(value) && onChange({ passRule: value })}
          options={PASS_RULES.map((value) => ({ value, label: PASS_RULE_INFO[value].label }))}
          hint={
            contest.passRule === "none"
              ? PASS_RULE_INFO.none.hint
              : `${PASS_RULE_INFO[contest.passRule].hint} Abstentions are not counted. A quorum is set in the event's settings.`
          }
        />
      )}

      {method === "multiple" && (
        <div className="grid grid-cols-2 gap-3">
          <NumberSetting
            id={`min-${id}`}
            label="At least"
            value={contest.minChoices}
            min={1}
            max={100}
            onSave={(minChoices) => onChange({ minChoices, maxChoices: Math.max(minChoices, contest.maxChoices) })}
          />
          <NumberSetting
            id={`max-${id}`}
            label="At most (seats)"
            value={contest.maxChoices}
            min={1}
            max={100}
            onSave={(maxChoices) => onChange({ maxChoices, minChoices: Math.min(maxChoices, contest.minChoices) })}
          />
        </div>
      )}
      {(method === "ranked" || method === "score") && (
        <NumberSetting
          id={`need-${id}`}
          label={method === "ranked" ? "Rank at least" : "Rate at least"}
          value={contest.minChoices}
          min={1}
          max={100}
          onSave={(minChoices) => onChange({ minChoices })}
        />
      )}
      {method === "score" && (
        <NumberSetting
          id={`scale-${id}`}
          label="Highest score"
          value={contest.maxScore}
          min={2}
          max={10}
          onSave={(maxScore) => onChange({ maxScore })}
        />
      )}

      <label className="flex items-center justify-between gap-4 text-sm">
        <span>
          <span className="block font-medium">Let voters abstain</span>
          <span className="text-muted-foreground">They can skip this on purpose.</span>
        </span>
        <Switch checked={contest.allowAbstain} onCheckedChange={(allowAbstain) => onChange({ allowAbstain })} />
      </label>

      <div className="grid gap-1.5">
        <Label htmlFor={`note-${id}`}>Note for voters</Label>
        <Textarea
          key={contest.description}
          id={`note-${id}`}
          defaultValue={contest.description}
          maxLength={1000}
          rows={4}
          placeholder="Shown under the question."
          onBlur={(event) => {
            const description = event.target.value.trim();
            if (description !== contest.description) onChange({ description });
          }}
        />
      </div>
    </div>
  );
}
