"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ImageUp, Loader, Trash2 } from "lucide-react";

import { FormFeedback } from "@/components/shared/form-feedback";
import { TextAreaField, TextField } from "@/components/shared/text-field";
import { Button } from "@/components/ui/button";
import { Sheet, SheetBody, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ChoicePhoto } from "@/features/public-voting/components/choice-card";
import { cn } from "@/lib/utils";

import { removeOptionImageAction, saveOptionAction, uploadOptionImageAction } from "../../actions/ballot";
import type { EventActionState } from "../../services/outcome";
import type { ContestView, OptionView } from "../../types/core";
import { preparePhoto, useBusy, usePhotoDrop } from "./use-choice-photo";

const ABOUT_LIMIT = 2000;

function ChoiceForm({
  eventId,
  contestId,
  option,
  onSaved,
}: {
  eventId: string;
  contestId: string;
  option: OptionView;
  onSaved: (andNext: boolean) => void;
}) {
  const [state, action, pending] = useActionState(
    saveOptionAction.bind(null, eventId, contestId, option.id),
    {} as EventActionState,
  );
  const [about, setAbout] = useState(option.description);
  const [andNext, setAndNext] = useState(false);
  const [busy, run] = useBusy();
  const picker = useRef<HTMLInputElement>(null);
  const upload = (file: File) => run(async () => uploadOptionImageAction(eventId, option.id, await preparePhoto(file)));
  const { over, drop } = usePhotoDrop(([first]) => upload(first));

  useEffect(() => {
    if (state.saved) onSaved(andNext);
    // Only a new result should move on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form action={action} className="contents">
      <SheetBody className="grid content-start gap-5">
        <FormFeedback state={state} />
        <div {...drop} className="flex items-center gap-4">
          <span className="relative w-32 shrink-0">
            <ChoicePhoto
              option={option}
              className={cn("w-full rounded-lg border", over ? "border-primary" : "border-transparent")}
            />
            {busy && (
              <span role="status" className="bg-card/90 absolute inset-0 flex items-center justify-center rounded-lg">
                <Loader className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                <span className="sr-only">Uploading</span>
              </span>
            )}
          </span>
          <div className="grid justify-items-start gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={() => picker.current?.click()}>
              <ImageUp aria-hidden="true" /> {option.imagePath ? "Replace photo" : "Add photo"}
            </Button>
            {option.imagePath && (
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => run(() => removeOptionImageAction(eventId, option.id))}
              >
                <Trash2 aria-hidden="true" /> Remove photo
              </Button>
            )}
            <p className="text-muted-foreground text-xs">Drop a picture here. It is cut to a portrait.</p>
          </div>
          <input
            ref={picker}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) upload(file);
            }}
          />
        </div>
        <TextField
          label="Name"
          name="name"
          defaultValue={option.name}
          maxLength={160}
          required
          error={state.fieldErrors?.name}
        />
        <TextField
          label="Short line under the name"
          name="subtitle"
          defaultValue={option.subtitle}
          maxLength={120}
          hint="A course and year, a company, a motto."
        />
        <TextAreaField
          label="Profile"
          name="description"
          value={about}
          onChange={(event) => setAbout(event.target.value)}
          rows={8}
          maxLength={ABOUT_LIMIT}
          hint={`What voters read under "View profile". ${about.length} of ${ABOUT_LIMIT} characters.`}
        />
      </SheetBody>
      <SheetFooter className="flex-row flex-wrap justify-end gap-2">
        <Button type="submit" variant="outline" disabled={pending} onClick={() => setAndNext(false)}>
          {pending && !andNext ? "Saving…" : "Save and close"}
        </Button>
        <Button type="submit" disabled={pending} onClick={() => setAndNext(true)}>
          Save and next <ChevronRight aria-hidden="true" />
        </Button>
      </SheetFooter>
    </form>
  );
}

/** Everything about one choice, beside the ballot, with a way along to the next so a slate can be filled in order. */
export function ChoiceSheet({
  eventId,
  contest,
  optionId,
  onSelect,
}: {
  eventId: string;
  contest: ContestView | null;
  optionId: string | null;
  /** Shows another choice of the same question, or closes the panel with null. */
  onSelect: (optionId: string | null) => void;
}) {
  const index = contest ? contest.options.findIndex((o) => o.id === optionId) : -1;
  const option = index >= 0 ? contest!.options[index] : null;
  const to = (offset: number) => contest?.options[index + offset]?.id ?? null;
  return (
    <Sheet open={option !== null} onOpenChange={(open) => !open && onSelect(null)}>
      <SheetContent side="right" className="w-full sm:max-w-md">
        {contest && option && (
          <>
            <SheetHeader>
              <SheetTitle>
                Choice {index + 1} of {contest.options.length}
              </SheetTitle>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  aria-label="Previous choice, without saving"
                  disabled={!to(-1)}
                  onClick={() => onSelect(to(-1))}
                >
                  <ChevronLeft aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  aria-label="Next choice, without saving"
                  disabled={!to(1)}
                  onClick={() => onSelect(to(1))}
                >
                  <ChevronRight aria-hidden="true" />
                </Button>
                <span className="text-muted-foreground min-w-0 truncate text-sm">{contest.title}</span>
              </div>
            </SheetHeader>
            <ChoiceForm
              key={option.id}
              eventId={eventId}
              contestId={contest.id}
              option={option}
              onSaved={(andNext) => onSelect(andNext ? to(1) : null)}
            />
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
