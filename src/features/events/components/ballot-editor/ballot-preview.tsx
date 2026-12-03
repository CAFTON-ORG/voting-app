"use client";

import { useState } from "react";
import { ListPlus } from "lucide-react";

import { Cover } from "@/components/shared/cover";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/shared/empty-state";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { themeStyle } from "@/config/themes";
import { BallotChoices } from "@/features/public-voting/components/ballot-choices";
import { emptyAnswer, type Answer } from "@/features/public-voting/rules/ballot";

import { instruction } from "../../rules/methods";
import type { ChoiceLayout } from "../../rules/page";
import type { ContestView } from "../../types/core";

/**
 * The ballot as a voter meets it, built from the real controls and sized by its container so a phone frame shows the
 * phone layout. Nothing chosen here is saved.
 */
export function BallotPreview({
  name,
  organization,
  theme,
  cover,
  contests,
  layout,
}: {
  name: string;
  organization: { name: string; logoUrl: string | null };
  theme: string;
  /** The voting page's cover photo, which is the ballot's banner too. */
  cover?: string;
  contests: ContestView[];
  layout: ChoiceLayout;
}) {
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  return (
    <div className="@container" style={themeStyle(theme)}>
      <div className="bg-card flex h-16 items-center gap-3 border-b px-4">
        <UserAvatar name={organization.name} src={organization.logoUrl} size="lg" />
        <span className="truncate font-semibold">{organization.name}</span>
      </div>
      <Cover theme={theme} photo={cover}>
        <div className={cn("mx-auto max-w-3xl px-4 py-8", cover && "pt-24")}>
          <p className="text-sm font-medium opacity-85">Ballot</p>
          <h1 className="text-3xl text-balance @xl:text-4xl">{name}</h1>
        </div>
      </Cover>
      <div className="mx-auto grid max-w-3xl gap-4 px-4 py-6">
        <p className="text-muted-foreground text-sm">Preview. Nothing you choose here is recorded.</p>
        {contests.length === 0 && (
          <EmptyState icon={ListPlus} title="Nothing to preview yet" description="Add a question first." />
        )}
        {contests.map((contest, index) => (
          <Card key={contest.id} data-contest={contest.id}>
            <CardHeader>
              <p className="text-muted-foreground text-sm font-semibold">
                Question {index + 1} of {contests.length}
              </p>
              <CardTitle className="text-xl font-semibold">{contest.title}</CardTitle>
              <CardDescription>
                {contest.description ? `${contest.description} ` : ""}
                {instruction(contest)}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <BallotChoices
                layout={layout}
                contest={{ ...contest, options: contest.options.filter((o) => !o.withdrawn) }}
                answer={answers[contest.id] ?? emptyAnswer()}
                set={(next) => setAnswers((current) => ({ ...current, [contest.id]: next }))}
              />
            </CardContent>
          </Card>
        ))}
        {contests.length > 0 && (
          <Button type="button" size="lg" className="h-12 text-base" tabIndex={-1}>
            Review my ballot
          </Button>
        )}
      </div>
    </div>
  );
}
