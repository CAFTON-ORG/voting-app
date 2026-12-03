"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { instruction, METHOD_INFO } from "@/features/events/rules/methods";
import type { ContestView, Method } from "@/features/events/types/core";
import { BallotChoices } from "@/features/public-voting/components/ballot-choices";
import { emptyAnswer, problemWith, type Answer } from "@/features/public-voting/rules/ballot";

const option = (id: string, name: string, subtitle = "", number = 1) => ({
  id,
  number,
  name,
  subtitle,
  description: "",
  imagePath: null,
  withdrawn: false,
});

// Made-up people for a sample: nobody real.
const people = [
  option("a", "Dana Okafor", "Treasurer, two terms"),
  option("b", "Luis Ramos", "Events committee", 2),
  option("c", "Mei Tanaka", "First-year representative", 3),
];

const contest = (method: Method, title: string, extra: Partial<ContestView> = {}): ContestView => ({
  id: method,
  title,
  description: "",
  method,
  minChoices: 1,
  maxChoices: 1,
  maxScore: 5,
  allowAbstain: false,
  passRule: "none",
  options: people,
  ...extra,
});

const SAMPLES: ContestView[] = [
  contest("single", "Who should chair?"),
  contest("multiple", "Elect two board members", { maxChoices: 2 }),
  contest("yes_no", "Approve the budget?", { options: [option("yes", "Yes"), option("no", "No")] }),
  contest("ranked", "Rank the proposals"),
  contest("score", "Score the entries"),
];

/** The real ballot controls with made-up choices. Nothing is sent anywhere. */
export function BallotDemo() {
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [tried, setTried] = useState<string | null>(null);
  return (
    <Tabs defaultValue="single" onValueChange={() => setTried(null)} className="items-center gap-6">
      <div className="max-w-full overflow-x-auto">
        <TabsList>
          {SAMPLES.map((c) => (
            <TabsTrigger key={c.id} value={c.id}>
              {METHOD_INFO[c.method].label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {SAMPLES.map((sample) => {
        const answer = answers[sample.id] ?? emptyAnswer();
        const problem = problemWith(sample, answer);
        return (
          <TabsContent key={sample.id} value={sample.id} className="w-full max-w-2xl">
            <Card className="bg-card text-card-foreground gap-4 rounded-xl p-5 text-left sm:p-7">
              <div>
                <h3 className="font-display text-2xl font-semibold">{sample.title}</h3>
                <p className="text-muted-foreground">{instruction(sample)}</p>
              </div>
              <BallotChoices
                contest={sample}
                answer={answer}
                set={(next) => {
                  setAnswers((current) => ({ ...current, [sample.id]: next }));
                  setTried(null);
                }}
              />
              <Button type="button" size="lg" onClick={() => setTried(problem ?? "ok")}>
                Check my ballot
              </Button>
              <p role="status" className="min-h-6 text-center text-sm font-medium">
                {tried === "ok" ? "That ballot would be accepted." : tried}
              </p>
            </Card>
          </TabsContent>
        );
      })}
    </Tabs>
  );
}
