"use client";

import { useId, useState } from "react";
import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { LayoutGrid, List, ListPlus, Lock, Plus } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

import { isAdvancedMethod, METHOD_INFO } from "../../rules/methods";
import type { ChoiceLayout } from "../../rules/page";
import { questionStatus } from "../../rules/readiness";
import { METHODS, type Method } from "../../types/core";
import { ChoiceSheet } from "./choice-sheet";
import { METHOD_LOOK } from "./method-icons";
import { QuestionCard } from "./question-card";
import type { Ballot } from "./use-ballot";

/** A kind of question: press it to add one at the end, or drag it onto a question to put it there. */
function PaletteTile({ method, locked, onAdd }: { method: Method; locked: boolean; onAdd: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `new-${method}`,
    data: { kind: "palette", method },
    disabled: locked,
  });
  const Icon = METHOD_LOOK[method].icon;
  return (
    <button
      ref={setNodeRef}
      type="button"
      onClick={onAdd}
      {...attributes}
      {...listeners}
      aria-disabled={locked}
      aria-label={`Add a ${METHOD_INFO[method].label} question${locked ? ", on the Starter plan" : ""}`}
      className={cn(
        "bg-card focus-visible:ring-ring flex min-h-11 touch-none items-center gap-2.5 rounded-lg border border-dashed px-3 text-left text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none",
        locked ? "cursor-not-allowed opacity-60" : "hover:border-primary hover:bg-primary/[0.05] cursor-grab",
        isDragging && "opacity-40",
      )}
    >
      <Icon className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{METHOD_INFO[method].label}</span>
      {locked ? (
        <Lock className="text-muted-foreground size-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <Plus className="text-muted-foreground size-3.5 shrink-0" aria-hidden="true" />
      )}
    </button>
  );
}

/** The ballot's questions as cards, with the kinds that can be added under them. */
export function BallotPanel({
  eventId,
  ballot,
  layout,
  onLayout,
  editable,
  canWithdraw,
  advancedAllowed,
}: {
  eventId: string;
  ballot: Ballot;
  layout: ChoiceLayout;
  /** Changes how voters see the choices; null when this member may not. */
  onLayout: ((layout: ChoiceLayout) => void) | null;
  editable: boolean;
  canWithdraw: boolean;
  advancedAllowed: boolean;
}) {
  const dndId = useId();
  const { shown, openId, setOpenId } = ballot;
  const [choice, setChoice] = useState<{ contestId: string; optionId: string } | null>(null);
  const [dragging, setDragging] = useState<Method | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const totals = shown.map((c) => questionStatus(c, layout));
  const choices = totals.reduce((sum, t) => sum + t.choices, 0);
  const short = totals.filter((t) => t.short > 0).length;

  function onDragEnd({ active, over }: DragEndEvent) {
    setDragging(null);
    if (!over) return;
    if (active.data.current?.kind === "palette") {
      const at = shown.findIndex((c) => c.id === over.id);
      ballot.add(active.data.current.method as Method, at >= 0 ? at : undefined);
      return;
    }
    ballot.move(
      shown.findIndex((c) => c.id === active.id),
      shown.findIndex((c) => c.id === over.id),
    );
  }

  return (
    <div
      className="grid grid-cols-[minmax(0,1fr)] gap-4"
      // A picture dropped beside a card must not replace the editor with the file.
      onDragOver={(event) => event.dataTransfer.types.includes("Files") && event.preventDefault()}
      onDrop={(event) => event.dataTransfer.types.includes("Files") && event.preventDefault()}
    >
      {!editable && (
        <p className="bg-card flex items-start gap-3 rounded-lg border p-4 text-sm">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Voting has opened, so questions and choices can no longer change.
          {canWithdraw ? " A choice can still be withdrawn." : ""}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted-foreground text-xs" role="status">
          {shown.length} {shown.length === 1 ? "question" : "questions"} · {choices}{" "}
          {choices === 1 ? "choice" : "choices"}
          {editable && short > 0 && (
            <span className="font-medium text-amber-700 dark:text-amber-400">
              {" "}
              · {short} {short === 1 ? "needs" : "need"} choices
            </span>
          )}
        </p>
        {onLayout && (
          <Tabs value={layout} onValueChange={(value) => onLayout(value as ChoiceLayout)}>
            <TabsList aria-label="Voters see the choices as">
              <TabsTrigger value="cards" className="gap-1.5 px-3">
                <LayoutGrid aria-hidden="true" /> Photo cards
              </TabsTrigger>
              <TabsTrigger value="list" className="gap-1.5 px-3">
                <List aria-hidden="true" /> List
              </TabsTrigger>
            </TabsList>
          </Tabs>
        )}
      </div>

      <DndContext
        id={dndId}
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={({ active }) => setDragging((active.data.current?.method as Method) ?? null)}
        onDragCancel={() => setDragging(null)}
        onDragEnd={onDragEnd}
      >
        {shown.length === 0 ? (
          <div className="rounded-lg border border-dashed">
            <EmptyState
              compact
              icon={ListPlus}
              title={editable ? "Build your ballot" : "This ballot is empty"}
              description={editable ? "Press a kind of question below to add your first." : "It has no questions."}
            />
          </div>
        ) : (
          <SortableContext items={shown.map((c) => c.id)} strategy={verticalListSortingStrategy}>
            <ol className="grid grid-cols-[minmax(0,1fr)] gap-2" aria-label="Ballot">
              {shown.map((contest, index) => (
                <QuestionCard
                  key={contest.id}
                  eventId={eventId}
                  contest={contest}
                  number={index + 1}
                  layout={layout}
                  open={openId === contest.id}
                  editable={editable}
                  canWithdraw={canWithdraw}
                  advancedAllowed={advancedAllowed}
                  actions={{
                    toggle: () => setOpenId(openId === contest.id ? null : contest.id),
                    change: (patch) => ballot.change(contest, patch),
                    duplicate: () => ballot.duplicate(contest.id),
                    remove: () => ballot.remove(contest.id),
                    up: index > 0 ? () => ballot.move(index, index - 1) : null,
                    down: index < shown.length - 1 ? () => ballot.move(index, index + 1) : null,
                    addChoices: (names) => ballot.addChoices(contest.id, names),
                    addPhotos: (files) => ballot.addPhotos(contest.id, files),
                    changeChoice: (option, patch) => ballot.changeChoice(contest.id, option, patch),
                    editChoice: (option) => setChoice({ contestId: contest.id, optionId: option.id }),
                    removeChoice: ballot.removeChoice,
                    reorderChoices: (ids) => ballot.reorderChoices(contest, ids),
                  }}
                />
              ))}
            </ol>
          </SortableContext>
        )}

        {editable && (
          <div className="grid gap-2 border-t pt-4">
            <p className="text-sm font-medium">Add a question</p>
            <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2">
              {METHODS.map((method) => (
                <PaletteTile
                  key={method}
                  method={method}
                  locked={isAdvancedMethod(method) && !advancedAllowed}
                  onAdd={() => ballot.add(method)}
                />
              ))}
            </div>
          </div>
        )}
        <DragOverlay dropAnimation={null}>
          {dragging && (
            <div className="bg-card border-primary flex items-center gap-3 rounded-lg border p-3 text-sm font-medium">
              <Plus className="size-4" aria-hidden="true" /> {METHOD_INFO[dragging].label}
            </div>
          )}
        </DragOverlay>
      </DndContext>

      <ChoiceSheet
        eventId={eventId}
        contest={shown.find((c) => c.id === choice?.contestId) ?? null}
        optionId={choice?.optionId ?? null}
        onSelect={(optionId) => setChoice((current) => (current && optionId ? { ...current, optionId } : null))}
      />
    </div>
  );
}
