"use client";

import { ArrowDown, ArrowUp, Check, Plus, X } from "lucide-react";

import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import type { ChoiceLayout } from "@/features/events/rules/page";
import type { ContestView, OptionView } from "@/features/events/types/core";
import { publicMediaUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";

import { emptyAnswer, type Answer } from "../rules/ballot";
import { hasProfile } from "../rules/profile";
import { ChoiceCardFace, ChoicePhoto, ChoiceProfile } from "./choice-card";

function Face({ option, photo = false }: { option: OptionView; photo?: boolean }) {
  return (
    <>
      {photo ? (
        <ChoicePhoto option={option} className="w-14 shrink-0 rounded-md text-xs" />
      ) : (
        <UserAvatar name={option.name} src={publicMediaUrl(option.imagePath)} size="lg" />
      )}
      <span className="min-w-0 flex-1">
        <span className="text-muted-foreground block text-xs font-semibold tabular-nums">No. {option.number}</span>
        <span className="block font-medium">{option.name}</span>
        {option.subtitle && <span className="text-muted-foreground block text-sm">{option.subtitle}</span>}
      </span>
    </>
  );
}

/** The mark on a chosen card: a round tick for one choice, a square one for several. */
function Mark({ checked, single }: { checked: boolean; single: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-7 shrink-0 items-center justify-center border transition-colors",
        single ? "rounded-full" : "rounded-md",
        checked
          ? "border-primary bg-primary text-primary-foreground"
          : "border-foreground/20 bg-background/95 text-transparent",
      )}
    >
      <Check className="size-4" strokeWidth={3} />
    </span>
  );
}

type Props = { contest: ContestView; answer: Answer; set: (next: Answer) => void; cards: boolean };

/** Whether any choice in the question has a photo: then list rows show thumbnails, not initials. */
const withPhotos = (contest: ContestView) => contest.options.some((option) => option.imagePath);

/** The answer after pressing one choice of a pick-one or pick-several question. */
function pressed(single: boolean, answer: Answer, id: string): Answer {
  const picked = single
    ? [id]
    : answer.picked.includes(id)
      ? answer.picked.filter((other) => other !== id)
      : [...answer.picked, id];
  return { ...emptyAnswer(), picked };
}

/** Two and four choices stand in even rows; any other number fills three across where there is room. */
function galleryColumns(count: number) {
  if (count === 2) return "grid-cols-2";
  if (count === 4) return "grid-cols-2 @xl:grid-cols-4";
  return "grid-cols-2 @lg:grid-cols-3";
}

/**
 * Pick one, pick several, or yes and no. Each choice is one large control with a real radio button or checkbox inside
 * it for keyboards and screen readers. As photo cards they stand in a gallery, each with its profile a press away.
 */
function Choices({ contest, answer, set, cards }: Props) {
  const single = contest.method === "single" || contest.method === "yes_no";
  const full = !single && answer.picked.length >= contest.maxChoices;
  // A motion is two plain answers: no faces, just large words.
  const motion = contest.method === "yes_no";
  const gallery = cards && !motion;
  // Where one card in the question has a profile, the others keep its row empty so their "Select" lines stay level.
  const profiles = gallery && contest.options.some(hasProfile);
  const short = !contest.options.some((option) => option.imagePath);
  return (
    <div className="@container">
      <ul
        className={cn(
          "grid gap-3",
          gallery ? galleryColumns(contest.options.length) : motion ? "grid-cols-2" : "grid-cols-1",
        )}
      >
        {contest.options.map((option) => {
          const checked = answer.picked.includes(option.id);
          const disabled = !checked && full;
          const press = () => set(pressed(single, answer, option.id));
          return (
            <li
              key={option.id}
              className={cn(
                "bg-card flex flex-col overflow-hidden rounded-xl border transition-[border-color,background-color,box-shadow,translate] duration-200",
                // Selected: a 1px ring in the theme color over a faint wash, with the filled mark and the word.
                checked
                  ? "ring-primary bg-primary/[0.06] border-transparent ring-1"
                  : "border-border hover:border-foreground/25",
                gallery && !checked && !disabled && "hover:shadow-card motion-safe:hover:-translate-y-0.5",
                disabled && "opacity-50",
              )}
            >
              <label
                className={cn(
                  "has-focus-visible:ring-ring flex flex-1 cursor-pointer has-focus-visible:ring-2 has-focus-visible:ring-inset",
                  disabled && "cursor-not-allowed",
                  gallery ? "flex-col" : "min-h-16 items-center gap-3 p-3",
                )}
              >
                <input
                  type={single ? "radio" : "checkbox"}
                  name={contest.id}
                  checked={checked}
                  disabled={disabled}
                  onChange={press}
                  className="sr-only"
                />
                {gallery ? (
                  <>
                    <ChoiceCardFace option={option} short={short}>
                      {checked && <span aria-hidden="true" className="bg-primary/10 absolute inset-0" />}
                      <span className="absolute top-2 right-2">
                        <Mark checked={checked} single={single} />
                      </span>
                    </ChoiceCardFace>
                    <span className="px-3 pb-3" aria-hidden="true">
                      <span
                        className={cn(
                          "flex h-9 items-center justify-center gap-1.5 rounded-lg border text-sm font-semibold transition-colors",
                          checked
                            ? "border-primary bg-primary text-primary-foreground"
                            : "text-muted-foreground border-border",
                        )}
                      >
                        {checked && <Check className="size-4" strokeWidth={3} />}
                        {checked ? "Selected" : "Select"}
                      </span>
                    </span>
                  </>
                ) : (
                  <>
                    {motion ? (
                      <span className="font-display flex-1 pl-2 text-2xl font-semibold">{option.name}</span>
                    ) : (
                      <Face option={option} photo={withPhotos(contest)} />
                    )}
                    <Mark checked={checked} single={single} />
                  </>
                )}
              </label>
              {profiles && !hasProfile(option) && <span aria-hidden="true" className="h-11" />}
              {gallery && hasProfile(option) && (
                <ChoiceProfile
                  option={option}
                  className="h-11 w-full rounded-none border-t"
                  action={(close) => (
                    <Button
                      type="button"
                      size="lg"
                      variant={checked ? "outline" : "default"}
                      disabled={disabled || (single && checked)}
                      onClick={() => {
                        press();
                        close();
                      }}
                    >
                      {checked ? (single ? "Selected" : "Remove from my choices") : "Select"}
                    </Button>
                  )}
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Ranking: add choices in order, then move them up or down. No dragging needed, so it works for everyone. */
function Ranking({ contest, answer, set, cards }: Props) {
  const byId = new Map(contest.options.map((o) => [o.id, o]));
  const picked = answer.picked.filter((id) => byId.has(id));
  const left = contest.options.filter((o) => !picked.includes(o.id));
  const update = (next: string[]) => set({ ...emptyAnswer(), picked: next });
  const move = (from: number, to: number) => {
    const next = [...picked];
    [next[from], next[to]] = [next[to], next[from]];
    update(next);
  };
  return (
    <div className="grid gap-4">
      {picked.length > 0 && (
        <ol className="grid gap-2" aria-label="Your ranking">
          {picked.map((id, index) => {
            const option = byId.get(id)!;
            return (
              <li
                key={id}
                className="ring-primary bg-primary/[0.06] flex items-center gap-3 rounded-xl border border-transparent p-3 ring-1"
              >
                <span className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-sm text-sm font-semibold">
                  {index + 1}
                </span>
                <Face option={option} photo={cards || withPhotos(contest)} />
                <span className="flex shrink-0">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    disabled={index === 0}
                    aria-label={`Move ${option.name} up`}
                    onClick={() => move(index, index - 1)}
                  >
                    <ArrowUp aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    disabled={index === picked.length - 1}
                    aria-label={`Move ${option.name} down`}
                    onClick={() => move(index, index + 1)}
                  >
                    <ArrowDown aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={`Remove ${option.name} from your ranking`}
                    onClick={() => update(picked.filter((p) => p !== id))}
                  >
                    <X aria-hidden="true" />
                  </Button>
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {left.length > 0 && (
        <ul className="grid gap-2" aria-label="Not yet ranked">
          {left.map((option) => (
            <li key={option.id}>
              <button
                type="button"
                onClick={() => update([...picked, option.id])}
                className="border-border bg-card hover:border-foreground/25 focus-visible:ring-ring flex min-h-16 w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none"
              >
                <Face option={option} photo={cards || withPhotos(contest)} />
                <span className="text-primary flex shrink-0 items-center gap-1 text-sm font-medium">
                  <Plus className="size-4" aria-hidden="true" /> Rank {picked.length + 1}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Scoring({ contest, answer, set, cards }: Props) {
  const scale = Array.from({ length: contest.maxScore }, (_, i) => i + 1);
  return (
    <ul className="grid gap-3">
      {contest.options.map((option) => {
        const given = answer.scores[option.id];
        return (
          <li
            key={option.id}
            className={cn(
              "bg-card grid gap-3 rounded-xl border p-3 transition-colors",
              given ? "ring-primary/60 border-transparent ring-1" : "border-border",
            )}
          >
            <div className="flex items-center gap-3">
              <Face option={option} photo={cards || withPhotos(contest)} />
              {given && (
                <span className="text-primary text-lg font-semibold tabular-nums" aria-hidden="true">
                  {given}/{contest.maxScore}
                </span>
              )}
            </div>
            <fieldset>
              <legend className="sr-only">Score for {option.name}</legend>
              <div className="flex flex-wrap gap-1.5">
                {scale.map((value) => (
                  <label
                    key={value}
                    className={cn(
                      "has-focus-visible:ring-ring flex size-11 cursor-pointer items-center justify-center rounded-md border text-sm font-semibold transition-colors has-focus-visible:ring-2",
                      given === value
                        ? "border-primary bg-primary text-primary-foreground"
                        : given && value < given
                          ? "border-primary/30 bg-primary/10"
                          : "hover:border-primary/50",
                    )}
                  >
                    <input
                      type="radio"
                      name={`${contest.id}-${option.id}`}
                      className="sr-only"
                      checked={given === value}
                      onChange={() => set({ ...emptyAnswer(), scores: { ...answer.scores, [option.id]: value } })}
                    />
                    {value}
                  </label>
                ))}
              </div>
            </fieldset>
          </li>
        );
      })}
    </ul>
  );
}

/** The controls for one question, whatever its method. `layout` is the event's own choice of cards or list. */
export function BallotChoices({
  layout = "list",
  ...rest
}: {
  contest: ContestView;
  answer: Answer;
  set: (next: Answer) => void;
  layout?: ChoiceLayout;
}) {
  const props = { ...rest, cards: layout === "cards" };
  if (props.contest.method === "ranked") return <Ranking {...props} />;
  if (props.contest.method === "score") return <Scoring {...props} />;
  return <Choices {...props} />;
}
