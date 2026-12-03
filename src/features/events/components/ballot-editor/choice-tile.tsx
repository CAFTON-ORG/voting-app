"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowLeft,
  ArrowRight,
  CircleSlash,
  GripVertical,
  ImageUp,
  Loader,
  MoreHorizontal,
  PanelRightOpen,
  Plus,
  Trash2,
  Undo2,
} from "lucide-react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { notify } from "@/components/shared/form-feedback";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { ChoicePhoto } from "@/features/public-voting/components/choice-card";
import { cn } from "@/lib/utils";

import { removeOptionImageAction, setWithdrawnAction, uploadOptionImageAction } from "../../actions/ballot";
import type { OptionView } from "../../types/core";
import { InlineText } from "./inline-text";
import { preparePhoto, useBusy, usePhotoDrop } from "./use-choice-photo";

const ACCEPT = "image/png,image/jpeg,image/webp";

export interface ChoiceHandlers {
  rename: (name: string) => void;
  describe: (subtitle: string) => void;
  open: () => void;
  remove: () => Promise<{ error?: string }>;
  /** Moves the choice one place earlier or later; null at that end. */
  earlier: (() => void) | null;
  later: (() => void) | null;
}

/**
 * One choice as it will look to voters, edited in place: drop a picture on it, type the name and the line under it,
 * drag it to a new number. Everything the card cannot hold is in its menu and the side panel.
 */
export function ChoiceTile({
  eventId,
  option,
  editable,
  canWithdraw,
  handlers,
}: {
  eventId: string;
  option: OptionView;
  editable: boolean;
  canWithdraw: boolean;
  handlers: ChoiceHandlers;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: option.id,
    disabled: !editable,
  });
  const [busy, run] = useBusy();
  const [removing, setRemoving] = useState(false);
  const [confirm, setConfirm] = useState<"remove" | "withdraw" | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const upload = (file: File) => run(async () => uploadOptionImageAction(eventId, option.id, await preparePhoto(file)));
  const { over, drop } = usePhotoDrop(editable ? ([first]) => upload(first) : null);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...drop}
      className={cn(
        "group bg-card relative flex flex-col overflow-hidden rounded-lg border transition-colors",
        over ? "border-primary bg-primary/[0.07]" : "border-border",
        editable && !over && "hover:border-foreground/20",
        isDragging && "ring-ring z-20 shadow-lg ring-1",
        option.withdrawn && "opacity-70",
      )}
    >
      <div className="relative">
        {/* The whole photo drags the card. Keyboards use the numbered grip, which carries the instructions. */}
        <div
          onPointerDown={editable ? (event) => listeners?.onPointerDown?.(event) : undefined}
          className={cn(editable && "cursor-grab touch-pan-y select-none active:cursor-grabbing")}
          // The browser's own drag of a picture would take over the card's.
          onDragStart={(event) => event.preventDefault()}
        >
          <ChoicePhoto option={option} className="w-full text-base" />
        </div>

        {editable ? (
          <button
            ref={setActivatorNodeRef}
            type="button"
            className="bg-card text-card-foreground focus-visible:ring-ring absolute top-2 left-2 flex h-8 cursor-grab touch-none items-center gap-1 rounded-sm px-1.5 text-xs font-semibold tabular-nums focus-visible:ring-2 focus-visible:outline-none active:cursor-grabbing"
            aria-label={`Number ${option.number}, ${option.name}. Drag to change the order, or press space and use the arrow keys.`}
            {...attributes}
            {...listeners}
          >
            <GripVertical className="size-3.5" aria-hidden="true" />
            No. {option.number}
          </button>
        ) : (
          <span className="bg-card text-card-foreground absolute top-2 left-2 rounded-sm px-2 py-0.5 text-xs font-semibold tabular-nums">
            No. {option.number}
          </span>
        )}

        {(editable || canWithdraw) && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="bg-card text-card-foreground hover:bg-muted absolute top-2 right-2"
                  aria-label={`Actions for ${option.name}`}
                >
                  <MoreHorizontal aria-hidden="true" />
                </Button>
              }
            />
            <DropdownMenuContent align="end" className="w-52">
              {editable && (
                <>
                  <DropdownMenuItem onClick={handlers.open}>
                    <PanelRightOpen aria-hidden="true" /> Edit details
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => picker.current?.click()}>
                    <ImageUp aria-hidden="true" /> {option.imagePath ? "Replace photo" : "Add photo"}
                  </DropdownMenuItem>
                  {option.imagePath && (
                    <DropdownMenuItem onClick={() => run(() => removeOptionImageAction(eventId, option.id))}>
                      <CircleSlash aria-hidden="true" /> Remove photo
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem disabled={!handlers.earlier} onClick={() => handlers.earlier?.()}>
                    <ArrowLeft aria-hidden="true" /> Move earlier
                  </DropdownMenuItem>
                  <DropdownMenuItem disabled={!handlers.later} onClick={() => handlers.later?.()}>
                    <ArrowRight aria-hidden="true" /> Move later
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onClick={() => setConfirm("remove")}>
                    <Trash2 aria-hidden="true" /> Remove choice
                  </DropdownMenuItem>
                </>
              )}
              {!editable && (
                <DropdownMenuItem onClick={() => setConfirm("withdraw")}>
                  {option.withdrawn ? <Undo2 aria-hidden="true" /> : <CircleSlash aria-hidden="true" />}
                  {option.withdrawn ? "Put back" : "Withdraw"}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {editable && !busy && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className={cn(
              "bg-card text-card-foreground absolute inset-x-3 bottom-3",
              // With a photo the button steps back until the card is pointed at or focused; without one it is the point.
              option.imagePath &&
                "sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100 sm:motion-safe:transition-opacity",
            )}
            onClick={() => picker.current?.click()}
          >
            <ImageUp aria-hidden="true" /> {option.imagePath ? "Replace" : "Add photo"}
            <span className="sr-only"> for {option.name}</span>
          </Button>
        )}
        {(busy || over) && (
          <span
            role="status"
            className="bg-card/90 text-card-foreground absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm font-semibold"
          >
            {busy ? (
              <>
                <Loader className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Uploading…
              </>
            ) : (
              <>
                <ImageUp className="size-5" aria-hidden="true" /> Drop to use this photo
              </>
            )}
          </span>
        )}
        <input
          ref={picker}
          type="file"
          accept={ACCEPT}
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

      <div className="grid flex-1 content-start gap-0.5 p-1.5">
        {editable ? (
          <>
            <InlineText
              value={option.name}
              label={`Name of choice ${option.number}`}
              onSave={handlers.rename}
              className="font-semibold"
            />
            <InlineText
              value={option.subtitle}
              label={`Short line under ${option.name}`}
              placeholder="Add a short line"
              maxLength={120}
              allowEmpty
              onSave={handlers.describe}
              className="text-muted-foreground text-sm"
            />
          </>
        ) : (
          <>
            <p className="px-2 py-1 font-semibold">{option.name}</p>
            {option.subtitle && <p className="text-muted-foreground px-2 text-sm">{option.subtitle}</p>}
          </>
        )}
        {option.withdrawn && (
          <span className="px-2 pt-1">
            <StatusBadge tone="warning">Withdrawn</StatusBadge>
          </span>
        )}
      </div>
      {editable && (
        <Button type="button" variant="link" className="h-10 w-full rounded-none border-t" onClick={handlers.open}>
          {option.description ? "Edit profile" : "Write a profile"}
          <span className="sr-only"> of {option.name}</span>
        </Button>
      )}

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={
          confirm === "remove"
            ? `Remove ${option.name}?`
            : option.withdrawn
              ? `Put ${option.name} back?`
              : `Withdraw ${option.name}?`
        }
        description={
          confirm === "remove"
            ? "The choice is removed from the ballot."
            : option.withdrawn
              ? "Voters who have not voted yet can choose this again."
              : "It leaves the ballot for voters who have not voted yet. Ballots already cast are kept, and the results will say it was withdrawn."
        }
        confirmLabel={confirm === "remove" ? "Remove" : option.withdrawn ? "Put back" : "Withdraw"}
        destructive={confirm === "remove" || !option.withdrawn}
        pending={removing}
        onConfirm={async () => {
          setRemoving(true);
          const result =
            confirm === "remove"
              ? await handlers.remove()
              : await setWithdrawnAction(eventId, option.id, !option.withdrawn);
          notify(result);
          setRemoving(false);
          if (!result.error) setConfirm(null);
        }}
      />
    </li>
  );
}

/**
 * The last card of a question: type a name and press Enter, paste a list, or drop a handful of pictures to make one
 * choice from each.
 */
export function AddChoiceTile({
  onAdd,
  onPhotos,
}: {
  onAdd: (names: string) => void;
  /** Makes a choice from each picture, one after another. */
  onPhotos: (files: File[]) => Promise<void>;
}) {
  const [value, setValue] = useState("");
  const [busy, run] = useBusy();
  const picker = useRef<HTMLInputElement>(null);
  const { over, drop } = usePhotoDrop((files) => run(() => onPhotos(files)));
  const submit = (event: FormEvent | KeyboardEvent) => {
    event.preventDefault();
    if (!value.trim()) return;
    onAdd(value);
    setValue("");
  };
  return (
    <li
      {...drop}
      className={cn(
        "flex min-h-64 flex-col justify-center gap-3 rounded-lg border border-dashed p-3 transition-colors",
        over ? "border-primary bg-primary/[0.07]" : "border-border",
      )}
    >
      {busy ? (
        <p role="status" className="flex flex-col items-center gap-2 text-sm font-semibold">
          <Loader className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Adding photos…
        </p>
      ) : (
        <>
          <form onSubmit={submit} className="grid gap-2">
            <Input
              value={value}
              onChange={(event) => setValue(event.target.value)}
              onPaste={(event) => {
                const text = event.clipboardData.getData("text");
                if (!/\r|\n/.test(text.trim())) return;
                event.preventDefault();
                onAdd(text);
              }}
              placeholder="Choice name"
              aria-label="Add a choice. Paste several lines to add them all."
              maxLength={160}
              className="h-10"
            />
            <Button type="submit" variant="outline" disabled={!value.trim()}>
              <Plus aria-hidden="true" /> Add choice
            </Button>
          </form>
          <p className="text-muted-foreground text-center text-xs">or</p>
          <Button type="button" variant="ghost" onClick={() => picker.current?.click()}>
            <ImageUp aria-hidden="true" /> Add from photos
          </Button>
          <p className="text-muted-foreground text-center text-xs">
            Drop several pictures here. Each becomes a choice named after its file.
          </p>
        </>
      )}
      <input
        ref={picker}
        type="file"
        accept={ACCEPT}
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          if (files.length > 0) run(() => onPhotos(files));
        }}
      />
    </li>
  );
}
