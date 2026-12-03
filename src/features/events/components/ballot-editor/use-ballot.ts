"use client";

import { useState, useTransition } from "react";
import { arrayMove } from "@dnd-kit/sortable";
import { toast } from "sonner";

import {
  addChoiceWithPhotoAction,
  addContestAction,
  duplicateContestAction,
  removeContestAction,
  removeOptionAction,
  reorderContestsAction,
  reorderOptionsAction,
  saveOptionAction,
  updateContestAction,
} from "../../actions/ballot";
import { isAdvancedMethod } from "../../rules/methods";
import type { ContestView, Method, OptionView } from "../../types/core";
import type { ContestSettings } from "./inspector";
import { nameFromFile, preparePhoto } from "./use-choice-photo";

const settingsOf = (c: ContestView): ContestSettings => ({
  title: c.title,
  description: c.description,
  method: c.method,
  minChoices: c.minChoices,
  maxChoices: c.maxChoices,
  maxScore: c.maxScore,
  allowAbstain: c.allowAbstain,
  passRule: c.passRule,
});

/**
 * The ballot while it is being edited: what is on screen, which question is open, and every change to it. A change
 * shows at once and is saved behind it; if the save fails the screen goes back to what the server has and says why.
 */
export function useBallot(eventId: string, contests: ContestView[], advancedAllowed: boolean) {
  const [shown, setShown] = useState(contests);
  // What the server sends replaces what was shown while it was saving.
  const [seen, setSeen] = useState(contests);
  if (seen !== contests) {
    setSeen(contests);
    setShown(contests);
  }
  const [openId, setOpenId] = useState<string | null>(contests[0]?.id ?? null);
  const [saving, startTransition] = useTransition();

  function save<T extends { error?: string }>(work: () => Promise<T>, then?: (result: T) => void) {
    startTransition(async () => {
      try {
        const result = await work();
        if (result.error) {
          setShown(contests);
          toast.error(result.error);
        } else then?.(result);
      } catch {
        setShown(contests);
        toast.error("That could not be saved. Check your connection and try again.");
      }
    });
  }

  const reveal = (id: string) => {
    setOpenId(id);
    // The new card appears after the page refreshes.
    setTimeout(() => document.getElementById(`question-${id}`)?.scrollIntoView({ block: "nearest" }), 300);
  };

  function add(method: Method, index?: number) {
    if (isAdvancedMethod(method) && !advancedAllowed) {
      toast.error("Ranked and score voting are on the Starter plan.");
      return;
    }
    save(
      () => addContestAction(eventId, method, index),
      (result) => result.id && reveal(result.id),
    );
  }

  function change(contest: ContestView, patch: Partial<ContestSettings>) {
    const next = { ...contest, ...patch };
    setShown((list) => list.map((c) => (c.id === contest.id ? next : c)));
    save(() => updateContestAction(eventId, contest.id, settingsOf(next)));
  }

  function move(from: number, to: number) {
    if (from < 0 || to < 0 || from === to) return;
    const next = arrayMove(shown, from, to);
    setShown(next);
    save(() =>
      reorderContestsAction(
        eventId,
        next.map((c) => c.id),
      ),
    );
  }

  const duplicate = (contestId: string) =>
    save(
      () => duplicateContestAction(eventId, contestId),
      (result) => result.id && reveal(result.id),
    );

  function addChoices(contestId: string, names: string) {
    const data = new FormData();
    data.set("name", names);
    data.set("subtitle", "");
    data.set("description", "");
    save(() => saveOptionAction(eventId, contestId, null, {}, data));
  }

  /** One choice from each picture, in order. Stops at the first the server refuses and says why. */
  async function addPhotos(contestId: string, files: File[]) {
    let added = 0;
    for (const file of files) {
      const data = await preparePhoto(file);
      data.set("name", nameFromFile(file.name));
      const result = await addChoiceWithPhotoAction(eventId, contestId, data);
      const problem = result.error ?? result.fieldErrors?.name;
      if (problem) {
        toast.error(`${file.name}: ${problem}`);
        break;
      }
      added += 1;
    }
    if (added > 0) toast.success(`${added} ${added === 1 ? "choice" : "choices"} added. Check the names.`);
  }

  /** Saves one choice with a single field changed, keeping the others as they are. */
  function changeChoice(contestId: string, option: OptionView, patch: Partial<OptionView>) {
    const next = { ...option, ...patch };
    const data = new FormData();
    data.set("name", next.name);
    data.set("subtitle", next.subtitle);
    data.set("description", next.description);
    save(() => saveOptionAction(eventId, contestId, option.id, {}, data));
  }

  function reorderChoices(contest: ContestView, ids: string[]) {
    const byId = new Map(contest.options.map((o) => [o.id, o]));
    setShown((list) =>
      list.map((c) =>
        c.id === contest.id ? { ...c, options: ids.map((id, i) => ({ ...byId.get(id)!, number: i + 1 })) } : c,
      ),
    );
    save(() => reorderOptionsAction(eventId, contest.id, ids));
  }

  return {
    shown,
    openId,
    setOpenId,
    saving,
    save,
    add,
    change,
    move,
    duplicate,
    remove: (contestId: string) => removeContestAction(eventId, contestId),
    addChoices,
    addPhotos,
    changeChoice,
    removeChoice: (option: OptionView) => removeOptionAction(eventId, option.id),
    reorderChoices,
  };
}

export type Ballot = ReturnType<typeof useBallot>;
