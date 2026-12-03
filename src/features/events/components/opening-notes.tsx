import { Info, TriangleAlert } from "lucide-react";

import { cn } from "@/lib/utils";

import type { OpeningNote } from "../rules/readiness";

/** The notes to read before opening voting. The icon and its spoken word carry the weight, not only the color. */
export function OpeningNotes({ notes, className }: { notes: OpeningNote[]; className?: string }) {
  if (notes.length === 0) return null;
  return (
    <ul className={cn("grid gap-2 text-sm", className)}>
      {notes.map((note) => {
        const Icon = note.tone === "warning" ? TriangleAlert : Info;
        return (
          <li key={note.text} className="text-foreground flex items-start gap-2.5">
            <Icon
              className={cn(
                "mt-0.5 size-4 shrink-0",
                note.tone === "warning" ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground",
              )}
              aria-hidden="true"
            />
            <span>
              <span className="sr-only">{note.tone === "warning" ? "Check: " : "Note: "}</span>
              {note.text}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
