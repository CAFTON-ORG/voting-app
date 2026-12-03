"use client";

import { useId, useState } from "react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  Copy,
  GripVertical,
  PencilLine,
  Trash2,
  TriangleAlert,
} from "lucide-react";

import { CollapsibleCard } from "@/components/shared/collapsible-card";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { TextField } from "@/components/shared/text-field";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

import { METHOD_INFO } from "../../rules/methods";
import { PASS_RULE_INFO } from "../../rules/pass";
import type { ChoiceLayout } from "../../rules/page";
import { questionStatus } from "../../rules/readiness";
import type { ContestView, OptionView } from "../../types/core";
import { AddChoiceRow, OptionRow, ReorderRow } from "./choice-rows";
import { AddChoiceTile, ChoiceTile } from "./choice-tile";
import { Inspector, type ContestSettings } from "./inspector";
import { METHOD_LOOK } from "./method-icons";

export interface QuestionCardActions {
  toggle: () => void;
  change: (patch: Partial<ContestSettings>) => void;
  duplicate: () => void;
  remove: () => Promise<{ error?: string }>;
  /** Moves the question one place; null at that end of the ballot. */
  up: (() => void) | null;
  down: (() => void) | null;
  addChoices: (names: string) => void;
  addPhotos: (files: File[]) => Promise<void>;
  changeChoice: (option: OptionView, patch: Partial<OptionView>) => void;
  editChoice: (option: OptionView) => void;
  removeChoice: (option: OptionView) => Promise<{ error?: string }>;
  reorderChoices: (ids: string[]) => void;
}

/**
 * One question as a card that opens and closes. Closed, its header says what it holds and what it still needs. Open:
 * the question, its choices drawn the way voters will see them, how voters answer, and what can be done with it. Drag
 * the grip to move the card; the choices have grips of their own.
 */
export function QuestionCard({
  eventId,
  contest,
  number,
  layout,
  open,
  editable,
  canWithdraw,
  advancedAllowed,
  actions,
}: {
  eventId: string;
  contest: ContestView;
  number: number;
  layout: ChoiceLayout;
  open: boolean;
  editable: boolean;
  canWithdraw: boolean;
  advancedAllowed: boolean;
  actions: QuestionCardActions;
}) {
  const panelId = useId();
  const optionsId = useId();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [arranging, setArranging] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: contest.id,
    disabled: !editable,
    data: { kind: "question" },
  });
  const Icon = METHOD_LOOK[contest.method].icon;
  const fixed = contest.method === "yes_no";
  const arrangeable = editable && !fixed && contest.options.length > 1;
  const reorder = arranging && arrangeable;
  const cards = layout === "cards" && !fixed && !reorder;
  const status = questionStatus(contest, layout);
  const ids = contest.options.map((o) => o.id);
  const move = (from: number, to: number) => actions.reorderChoices(arrayMove(ids, from, to));
  const summary = [
    METHOD_INFO[contest.method].label,
    fixed ? "" : `${status.choices} ${status.choices === 1 ? "choice" : "choices"}`,
    contest.passRule !== "none" ? `${PASS_RULE_INFO[contest.passRule].label} to pass` : "",
    status.withoutPhoto > 0 ? `${status.withoutPhoto} without a photo` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  function onChoiceDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    move(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
  }

  return (
    <li
      ref={setNodeRef}
      id={`question-${contest.id}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "bg-card scroll-mt-4 rounded-lg border",
        open && "border-border",
        isDragging && "ring-ring relative z-10 opacity-90 ring-1",
      )}
    >
      <div className="flex items-center gap-1 p-1.5">
        {editable && (
          <Button
            ref={setActivatorNodeRef}
            type="button"
            size="icon"
            variant="ghost"
            className="cursor-grab touch-none active:cursor-grabbing"
            aria-label={`Drag question ${number} to reorder. Or focus and press space, then use the arrow keys.`}
            {...attributes}
            {...listeners}
          >
            <GripVertical aria-hidden="true" />
          </Button>
        )}
        <h3 className="flex min-w-0 flex-1">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={actions.toggle}
            className="focus-visible:ring-ring flex min-w-0 flex-1 items-center gap-3 rounded-md px-1 py-1.5 text-left focus-visible:ring-2 focus-visible:outline-none"
          >
            <span className="bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-md">
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">
                {number}. {contest.title}
              </span>
              <span className="text-muted-foreground block truncate text-xs font-normal">{summary}</span>
            </span>
            {editable && status.short > 0 && (
              <>
                <TriangleAlert className="size-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                <span className="sr-only">Needs {status.short} more choices.</span>
              </>
            )}
            <ChevronDown
              className={cn("text-muted-foreground size-4 shrink-0 transition-transform", open && "rotate-180")}
              aria-hidden="true"
            />
          </button>
        </h3>
      </div>

      {open && (
        <div id={panelId} className="grid grid-cols-[minmax(0,1fr)] gap-4 border-t p-3 sm:p-4">
          {editable ? (
            <TextField
              key={contest.title}
              label="Question"
              defaultValue={contest.title}
              maxLength={160}
              onBlur={(event) => {
                const title = event.target.value.trim();
                if (!title) event.target.value = contest.title;
                else if (title !== contest.title) actions.change({ title });
              }}
              onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
            />
          ) : (
            <p className="text-base font-semibold">{contest.title}</p>
          )}

          <div className="@container grid gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium">Choices</p>
              {arrangeable && (
                <Tabs value={reorder ? "order" : "edit"} onValueChange={(value) => setArranging(value === "order")}>
                  <TabsList aria-label={`Working on the choices of ${contest.title}`}>
                    <TabsTrigger value="edit" className="gap-1.5 px-3">
                      <PencilLine aria-hidden="true" /> Edit
                    </TabsTrigger>
                    <TabsTrigger value="order" className="gap-1.5 px-3">
                      <ArrowUpDown aria-hidden="true" /> Reorder
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              )}
            </div>
            {editable && status.short > 0 && (
              <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
                Add {status.short} more before voting can open.
              </p>
            )}
            <DndContext id={optionsId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onChoiceDragEnd}>
              <SortableContext items={ids} strategy={cards ? rectSortingStrategy : verticalListSortingStrategy}>
                {reorder ? (
                  <ol className="grid gap-1.5" aria-label={`Order of the choices for ${contest.title}`}>
                    {contest.options.map((option, index) => (
                      <ReorderRow
                        key={option.id}
                        option={option}
                        photo={layout === "cards"}
                        earlier={index > 0 ? () => move(index, index - 1) : null}
                        later={index < ids.length - 1 ? () => move(index, index + 1) : null}
                      />
                    ))}
                  </ol>
                ) : cards ? (
                  <ul
                    // As many cards as fit, each wide enough to type in; two on a phone.
                    className="grid grid-cols-[repeat(auto-fill,minmax(min(9rem,100%),1fr))] gap-3 @xl:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]"
                    aria-label={`Choices for ${contest.title}`}
                  >
                    {contest.options.map((option, index) => (
                      <ChoiceTile
                        key={option.id}
                        eventId={eventId}
                        option={option}
                        editable={editable}
                        canWithdraw={canWithdraw}
                        handlers={{
                          rename: (name) => actions.changeChoice(option, { name }),
                          describe: (subtitle) => actions.changeChoice(option, { subtitle }),
                          open: () => actions.editChoice(option),
                          remove: () => actions.removeChoice(option),
                          earlier: index > 0 ? () => move(index, index - 1) : null,
                          later: index < ids.length - 1 ? () => move(index, index + 1) : null,
                        }}
                      />
                    ))}
                    {editable && <AddChoiceTile onAdd={actions.addChoices} onPhotos={actions.addPhotos} />}
                  </ul>
                ) : (
                  <div className="grid gap-3">
                    {contest.options.length === 0 ? (
                      <p className="text-muted-foreground text-sm">No choices yet.</p>
                    ) : (
                      <ul className="grid gap-2" aria-label={`Choices for ${contest.title}`}>
                        {contest.options.map((option) => (
                          <OptionRow
                            key={option.id}
                            eventId={eventId}
                            option={option}
                            editable={editable}
                            canWithdraw={canWithdraw}
                            fixed={fixed}
                            onRename={(name) => actions.changeChoice(option, { name })}
                            onDetails={() => actions.editChoice(option)}
                            onRemove={() => actions.removeChoice(option)}
                          />
                        ))}
                      </ul>
                    )}
                    {editable && !fixed && <AddChoiceRow onAdd={actions.addChoices} />}
                  </div>
                )}
              </SortableContext>
            </DndContext>
          </div>

          {editable && (
            <>
              <CollapsibleCard
                title="How voters answer"
                summary={`${METHOD_INFO[contest.method].label}${contest.allowAbstain ? " · may abstain" : ""}`}
                open={settingsOpen}
                onToggle={() => setSettingsOpen((value) => !value)}
              >
                <Inspector contest={contest} advancedAllowed={advancedAllowed} onChange={actions.change} />
              </CollapsibleCard>
              <div className="flex flex-wrap gap-1 border-t pt-3">
                <Button type="button" size="sm" variant="ghost" disabled={!actions.up} onClick={() => actions.up?.()}>
                  <ArrowUp aria-hidden="true" /> Move up
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={!actions.down}
                  onClick={() => actions.down?.()}
                >
                  <ArrowDown aria-hidden="true" /> Move down
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={actions.duplicate}>
                  <Copy aria-hidden="true" /> Duplicate
                </Button>
                <ConfirmButton
                  size="sm"
                  variant="ghost"
                  className="text-destructive ml-auto"
                  title={`Remove "${contest.title}"?`}
                  description="The question and its choices are removed from the ballot."
                  confirmLabel="Remove"
                  run={actions.remove}
                >
                  <Trash2 aria-hidden="true" /> Remove
                </ConfirmButton>
              </div>
            </>
          )}
        </div>
      )}
    </li>
  );
}
