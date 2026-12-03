"use client";

import { useState, type FormEvent } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, CircleSlash, GripVertical, Plus, TextQuote, Trash2, Undo2 } from "lucide-react";

import { ConfirmButton } from "@/components/shared/confirm-button";
import { notify } from "@/components/shared/form-feedback";
import { PhotoUpload } from "@/components/shared/photo-upload";
import { StatusBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChoicePhoto } from "@/features/public-voting/components/choice-card";
import { publicMediaUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";

import { setWithdrawnAction, uploadOptionImageAction } from "../../actions/ballot";
import type { OptionView } from "../../types/core";
import { InlineText } from "./inline-text";

/** A choice as one row of a list, for ballots shown to voters as a list. */
export function OptionRow({
  eventId,
  option,
  editable,
  canWithdraw,
  fixed,
  onRename,
  onDetails,
  onRemove,
}: {
  eventId: string;
  option: OptionView;
  editable: boolean;
  canWithdraw: boolean;
  /** A yes-or-no answer: it cannot be renamed, moved or removed. */
  fixed: boolean;
  onRename: (name: string) => void;
  onDetails: () => void;
  onRemove: () => Promise<{ error?: string }>;
}) {
  const draggable = editable && !fixed;
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: option.id,
    disabled: !draggable,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "group bg-card flex items-center gap-2 rounded-lg border p-2 transition-colors",
        draggable && "hover:border-foreground/20",
        isDragging && "ring-ring relative z-10 ring-1",
      )}
    >
      {draggable && (
        <button
          ref={setActivatorNodeRef}
          type="button"
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring flex size-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none active:cursor-grabbing"
          aria-label={`Drag ${option.name} to change the order. Or press space, then use the arrow keys.`}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-4" aria-hidden="true" />
        </button>
      )}
      {/* Only choices that can be reordered and edited are people or entries; Yes and No have no face. */}
      {!fixed && <UserAvatar name={option.name} src={publicMediaUrl(option.imagePath)} size="lg" />}
      <div className="min-w-0 flex-1">
        {draggable ? (
          <InlineText
            value={option.name}
            label={`Name of ${option.name}`}
            onSave={onRename}
            className="text-sm font-medium"
          />
        ) : (
          <p className="truncate px-2 text-sm font-medium">{option.name}</p>
        )}
        {option.subtitle && <p className="text-muted-foreground truncate px-2 text-xs">{option.subtitle}</p>}
      </div>
      {option.withdrawn && <StatusBadge tone="warning">Withdrawn</StatusBadge>}
      {draggable && (
        <span className="flex shrink-0 opacity-100 transition-opacity sm:opacity-60 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
          <PhotoUpload
            iconOnly
            variant="ghost"
            crop="portrait"
            maxEdge={1000}
            label={`Photo for ${option.name}`}
            onUpload={async (file) => {
              const data = new FormData();
              data.set("photo", file);
              notify(await uploadOptionImageAction(eventId, option.id, data));
            }}
          />
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={`Details of ${option.name}`}
            onClick={onDetails}
          >
            <TextQuote aria-hidden="true" />
          </Button>
          <ConfirmButton
            size="icon"
            variant="ghost"
            ariaLabel={`Remove ${option.name}`}
            title={`Remove ${option.name}?`}
            description="The choice is removed from the ballot."
            confirmLabel="Remove"
            run={onRemove}
          >
            <Trash2 aria-hidden="true" />
          </ConfirmButton>
        </span>
      )}
      {!editable && canWithdraw && !fixed && (
        <ConfirmButton
          size="sm"
          variant="ghost"
          destructive={!option.withdrawn}
          title={option.withdrawn ? `Put ${option.name} back?` : `Withdraw ${option.name}?`}
          description={
            option.withdrawn
              ? "Voters who have not voted yet can choose this again."
              : "It leaves the ballot for voters who have not voted yet. Ballots already cast are kept, and the results will say it was withdrawn."
          }
          confirmLabel={option.withdrawn ? "Put back" : "Withdraw"}
          run={() => setWithdrawnAction(eventId, option.id, !option.withdrawn)}
        >
          {option.withdrawn ? <Undo2 aria-hidden="true" /> : <CircleSlash aria-hidden="true" />}
          {option.withdrawn ? "Put back" : "Withdraw"}
        </ConfirmButton>
      )}
    </li>
  );
}

/** Type a name, press Enter, type the next. Pasting several lines adds them all. */
export function AddChoiceRow({ onAdd }: { onAdd: (names: string) => void }) {
  const [value, setValue] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!value.trim()) return;
    onAdd(value);
    setValue("");
  };
  return (
    <form onSubmit={submit} className="flex gap-2">
      <Input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onPaste={(event) => {
          const text = event.clipboardData.getData("text");
          if (!/\r|\n/.test(text.trim())) return;
          event.preventDefault();
          onAdd(text);
        }}
        placeholder="Choice name, or paste a list"
        aria-label="Add a choice"
        maxLength={160}
        className="h-10 border-dashed"
      />
      <Button type="submit" variant="outline" className="h-10" disabled={!value.trim()}>
        <Plus aria-hidden="true" /> Add
      </Button>
    </form>
  );
}

/**
 * One line of the order view: the whole row drags, so a long slate can be arranged without aiming at a small grip,
 * and the arrows move it one place.
 */
export function ReorderRow({
  option,
  photo,
  earlier,
  later,
}: {
  option: OptionView;
  /** Whether the ballot shows photos, so the row does too. */
  photo: boolean;
  earlier: (() => void) | null;
  later: (() => void) | null;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: option.id,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "bg-card hover:border-foreground/20 flex items-center gap-2 rounded-lg border pr-1",
        isDragging && "ring-ring relative z-10 shadow-lg ring-1",
      )}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        className="focus-visible:ring-ring flex min-h-14 min-w-0 flex-1 cursor-grab touch-none items-center gap-3 rounded-lg px-3 py-2 text-left focus-visible:ring-2 focus-visible:outline-none active:cursor-grabbing"
        aria-label={`Number ${option.number}, ${option.name}. Drag to move, or press space and use the arrow keys.`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="text-muted-foreground size-5 shrink-0" aria-hidden="true" />
        <span className="w-7 shrink-0 text-sm font-semibold tabular-nums">{option.number}</span>
        {photo && <ChoicePhoto option={option} className="w-9 shrink-0 rounded-sm text-[0.5rem]" />}
        <span className="grid min-w-0">
          <span className="truncate text-sm font-medium">{option.name}</span>
          {option.subtitle && <span className="text-muted-foreground truncate text-xs">{option.subtitle}</span>}
        </span>
        {option.withdrawn && <StatusBadge tone="warning">Withdrawn</StatusBadge>}
      </button>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        disabled={!earlier}
        aria-label={`Move ${option.name} up`}
        onClick={() => earlier?.()}
      >
        <ArrowUp aria-hidden="true" />
      </Button>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        disabled={!later}
        aria-label={`Move ${option.name} down`}
        onClick={() => later?.()}
      >
        <ArrowDown aria-hidden="true" />
      </Button>
    </li>
  );
}
