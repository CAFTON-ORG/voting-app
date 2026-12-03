import { Check } from "lucide-react";

import { Logo } from "@/components/shared/logo";
import { cn } from "@/lib/utils";

import type { EventTemplate } from "../rules/templates";
import { METHOD_LOOK } from "./ballot-editor/method-icons";

/**
 * A starting point drawn as the ballot it gives: a small paper with its first questions and the marks a voter would
 * make, so the kinds can be told apart before their names are read. A blank start is the Cafton mark on an empty
 * sheet. Decorative: the card's text says what it is.
 */
export function TemplateThumb({ template, className }: { template: EventTemplate; className?: string }) {
  // One question, so the little ballot always fits its frame however narrow the card is.
  const questions = template.contests.slice(0, 1);
  return (
    <div
      aria-hidden="true"
      className={cn(
        "bg-muted/70 relative flex aspect-[16/9] items-center justify-center overflow-hidden px-4 py-3",
        className,
      )}
    >
      {questions.length === 0 ? (
        <Logo size={30} className="text-foreground/25" />
      ) : (
        <div className="bg-card shadow-card grid w-[82%] max-w-56 gap-2.5 rounded-lg px-3 py-2.5">
          {questions.map((question) => {
            const Icon = METHOD_LOOK[question.method].icon;
            const yesNo = question.method === "yes_no";
            const square = question.method === "multiple";
            return (
              <div key={question.title} className="grid gap-1.5">
                <span className="flex items-center gap-1.5">
                  <Icon className="text-muted-foreground size-3" />
                  <span className="truncate text-[0.6rem] leading-none font-semibold">{question.title}</span>
                </span>
                {[0, 1].map((row) => (
                  <span key={row} className="flex items-center gap-1.5">
                    <span
                      className={cn(
                        "flex size-2.5 shrink-0 items-center justify-center border",
                        square ? "rounded-[2px]" : "rounded-full",
                        row === 0 ? "border-foreground bg-foreground text-background" : "border-foreground/25",
                      )}
                    >
                      {row === 0 && <Check className="size-2" strokeWidth={4} />}
                    </span>
                    {yesNo ? (
                      <span className="text-muted-foreground text-[0.55rem] leading-none">
                        {row === 0 ? "Yes" : "No"}
                      </span>
                    ) : (
                      <span className={cn("bg-foreground/12 h-1.5 rounded-full", row === 0 ? "w-3/5" : "w-2/5")} />
                    )}
                  </span>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
