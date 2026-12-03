"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Eye,
  FileText,
  ListChecks,
  Monitor,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Share2,
  SlidersHorizontal,
  Smartphone,
  UsersRound,
} from "lucide-react";
import { toast } from "sonner";

import { DeviceFrame, type Device } from "@/components/shared/device-frame";
import { ResizeHandle } from "@/components/shared/resize-handle";
import { SelectInput } from "@/components/shared/select-field";
import { StatusBadge } from "@/components/shared/status-badge";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EventShowcase, type ShowcaseEvent } from "@/features/voting-page/components/event-showcase";
import { CoverField } from "@/features/voting-page/components/cover-field";
import { PageSettingsFields } from "@/features/voting-page/components/page-settings-fields";
import { useLocalStorageFlag } from "@/hooks/use-local-storage-flag";
import { useLocalStorageNumber } from "@/hooks/use-local-storage-number";
import { cn } from "@/lib/utils";

import { setChoiceLayoutAction, updatePageAction } from "../../actions/events";
import type { ChoiceLayout, PageSettings } from "../../rules/page";
import type { OpeningNote } from "../../rules/readiness";
import type { EventCommand } from "../../rules/state";
import type { ContestView, EventState } from "../../types/core";
import { EventBadge } from "../event-badge";
import { StateActions } from "../state-actions";
import { BallotPanel } from "./ballot-panel";
import { BallotPreview } from "./ballot-preview";
import { RulesPanel, SharePanel, VotersPanel, type ScheduleSettings } from "./editor-panels";
import { useBallot } from "./use-ballot";

// In the order an organizer meets them: what is on the ballot, how it looks, who votes, when, and how to share it.
const TABS = [
  { id: "ballot", label: "Ballot", description: "Questions, candidates and photos", icon: ListChecks },
  { id: "page", label: "Voting page", description: "Color, wording and how choices look", icon: FileText },
  { id: "voters", label: "Voters", description: "Who may vote, and the quorum", icon: UsersRound },
  { id: "rules", label: "Rules", description: "Voting times, details and results", icon: SlidersHorizontal },
  { id: "share", label: "Share", description: "Link and QR code", icon: Share2 },
] as const;
export type EditorTab = (typeof TABS)[number]["id"];

type Screen = "ballot" | "page";

const SMALL = "(max-width: 639px)";
const subscribeSmall = (notify: () => void) => {
  const query = window.matchMedia(SMALL);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const smallSnapshot = () => window.matchMedia(SMALL).matches;

/** Scrolls the preview's own window to a question, leaving the editor where it is. */
function showInPreview(contestId: string) {
  const target = document.querySelector<HTMLElement>(`[data-preview-scroll] [data-contest="${contestId}"]`);
  const scroller = target?.closest<HTMLElement>("[data-preview-scroll]");
  if (!target || !scroller) return;
  const frame = scroller.getBoundingClientRect();
  // The frame is drawn smaller than it is laid out, so distances on screen are scaled back.
  const scale = frame.height / scroller.clientHeight || 1;
  const offset = (target.getBoundingClientRect().top - frame.top) / scale;
  scroller.scrollTo({ top: scroller.scrollTop + offset - 16, behavior: "smooth" });
}

export interface BallotEditorProps {
  eventId: string;
  state: EventState;
  /** The step named in the address, if any. */
  initialTab: string;
  /** The event as its public page shows it, with the saved page settings. */
  showcase: ShowcaseEvent;
  logoUrl: string | null;
  contests: ContestView[];
  editable: boolean;
  canWithdraw: boolean;
  advancedAllowed: boolean;
  /** Whether this member may change the event's page, voters and details. */
  canWrite: boolean;
  commands: EventCommand[];
  notes: OpeningNote[];
  voters: { allowedDomains: string[]; quorum: number | null; count: number; canSee: boolean };
  details: Parameters<typeof RulesPanel>[0]["details"];
  schedule: ScheduleSettings | null;
  share: { url: string; qr: string };
}

/**
 * The event editor: full screen, one step per tab, settings in the middle and the voter's own screens, on a computer
 * or a phone, on the right. The ballot saves as it is changed; the voting page is saved with its button.
 */
export function BallotEditor({
  eventId,
  state,
  initialTab,
  showcase,
  logoUrl,
  contests,
  editable,
  canWithdraw,
  advancedAllowed,
  canWrite,
  commands,
  notes,
  voters,
  details,
  schedule,
  share,
}: BallotEditorProps) {
  const router = useRouter();
  const ballot = useBallot(eventId, contests, advancedAllowed);
  const tabs = TABS.filter((t) => canWrite || t.id === "ballot" || t.id === "share");
  const [tab, setTab] = useState<EditorTab>(() => tabs.find((t) => t.id === initialTab)?.id ?? "ballot");
  const [screen, setScreen] = useState<Screen>(tab === "ballot" ? "ballot" : "page");

  // What the owner has changed on the voting page and not yet saved.
  const saved = showcase.page;
  const [edits, setEdits] = useState<Partial<PageSettings>>({});
  const page: PageSettings = { ...saved, ...edits };
  const dirty = (Object.keys(edits) as (keyof PageSettings)[]).some((key) => edits[key] !== saved[key]);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [savingPage, startTransition] = useTransition();

  const [picked, setDevice] = useState<Device | null>(null);
  const small = useSyncExternalStore(subscribeSmall, smallSnapshot, () => false);
  const [pane, setPane] = useState<"edit" | "preview">("edit");
  const [leaving, setLeaving] = useState(false);
  // The steps rail can fold to icons to give the preview more room. The choice is remembered on this device.
  const [railClosed, setRailClosed] = useLocalStorageFlag("editor-rail-closed");
  // The ballot needs room for its cards, so it has a wider usual size and its own remembered width.
  const wide = tab === "ballot";
  const [ballotWidth, setBallotWidth] = useLocalStorageNumber("editor-ballot-width");
  const [formWidth, setFormWidth] = useLocalStorageNumber("editor-form-width");
  const width = wide ? ballotWidth : formWidth;
  const setWidth = wide ? setBallotWidth : setFormWidth;
  const [noPreview, setNoPreview] = useLocalStorageFlag("editor-preview-hidden");
  const editColumn = useRef<HTMLElement>(null);
  // Beside the wide ballot column, and on a phone, the preview reads best as a phone. The owner can still switch.
  const device: Device = picked ?? (small || wide ? "phone" : "desktop");

  const tabIndex = tabs.findIndex((t) => t.id === tab);
  const current = tabs[tabIndex];
  const nextTab = tabs[tabIndex + 1];
  const prevTab = tabs[tabIndex - 1];
  const isPublic = state !== "draft";

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Opening a question brings it into view on the right.
  const openId = ballot.openId;
  useEffect(() => {
    if (screen !== "ballot" || !openId) return;
    const timer = setTimeout(() => showInPreview(openId), 150);
    return () => clearTimeout(timer);
  }, [openId, screen, device]);

  function goToTab(next: EditorTab) {
    setTab(next);
    setScreen(next === "ballot" ? "ballot" : "page");
  }

  function savePage() {
    const data = new FormData();
    for (const key of ["theme", "headline", "button", "notice", "optionWord", "choiceLayout"] as const)
      data.set(key, page[key]);
    if (page.showChoices) data.set("showChoices", "on");
    startTransition(async () => {
      const result = await updatePageAction(eventId, {}, data);
      setErrors(result.fieldErrors ?? {});
      if (result.error || result.fieldErrors) {
        toast.error(result.error ?? "Check the voting page settings.");
        goToTab("page");
        return;
      }
      setEdits({});
      toast.success(result.message ?? "Saved.");
    });
  }

  function changeLayout(choiceLayout: ChoiceLayout) {
    setEdits((all) => ({ ...all, choiceLayout }));
    ballot.save(async () => {
      const result = await setChoiceLayoutAction(eventId, choiceLayout);
      // A refused change goes back to what is saved.
      if (result.error)
        setEdits((all) => {
          const next = { ...all };
          delete next.choiceLayout;
          return next;
        });
      return result;
    });
  }

  const close = () => (dirty ? setLeaving(true) : router.push(`/events/${eventId}`));

  return (
    <div className="flex h-full flex-col overflow-clip">
      <header className="bg-background z-20 shrink-0 border-b">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 sm:h-14 sm:flex-nowrap sm:px-6 sm:py-0">
          <h1 className="max-w-full min-w-0 truncate font-sans text-lg font-semibold tracking-tight max-sm:basis-full">
            {details.name}
          </h1>
          <EventBadge state={state} />
          <span role="status" className="shrink-0">
            {dirty ? (
              <StatusBadge tone="warning">Unsaved page changes</StatusBadge>
            ) : ballot.saving || savingPage ? (
              <StatusBadge tone="neutral">Saving…</StatusBadge>
            ) : (
              <span className="max-md:sr-only">
                <StatusBadge tone="neutral">{editable ? "All changes saved" : "Ballot locked"}</StatusBadge>
              </span>
            )}
          </span>
          <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
            <ThemeToggle />
            <Button type="button" variant="ghost" className="max-lg:hidden" onClick={() => setNoPreview(!noPreview)}>
              {noPreview ? <PanelRightOpen aria-hidden="true" /> : <PanelRightClose aria-hidden="true" />}
              {noPreview ? "Show preview" : "Hide preview"}
            </Button>
            {isPublic && (
              <Button
                type="button"
                variant="ghost"
                className="max-md:hidden"
                render={
                  <a href={share.url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink aria-hidden="true" /> Open voting page
                  </a>
                }
              />
            )}
            <Button type="button" variant="outline" className="max-sm:ml-auto" onClick={close}>
              Close
            </Button>
            {dirty && (
              <Button type="button" variant="outline" disabled={savingPage} onClick={savePage}>
                Save page
              </Button>
            )}
            <StateActions eventId={eventId} commands={commands} notes={notes} />
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <nav
          aria-label="Editor steps"
          className={cn(
            "bg-muted/30 hidden shrink-0 flex-col gap-1 overflow-y-auto border-r p-3 transition-[width] duration-200 motion-reduce:transition-none xl:flex",
            railClosed ? "w-[4.25rem] items-center px-2" : "w-60",
          )}
        >
          <div className={cn("flex items-center pb-1", railClosed ? "justify-center" : "justify-between pl-3")}>
            {!railClosed && (
              <p className="text-muted-foreground pt-1 text-xs font-medium tracking-wide uppercase">Set up your vote</p>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={railClosed ? "Expand the steps" : "Collapse the steps"}
              aria-expanded={!railClosed}
              onClick={() => setRailClosed(!railClosed)}
            >
              {railClosed ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
            </Button>
          </div>
          {tabs.map(({ id, label, description, icon: Icon }, i) => {
            const active = id === tab;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? "step" : undefined}
                aria-label={railClosed ? label : undefined}
                title={railClosed ? `${label}: ${description}` : undefined}
                onClick={() => goToTab(id)}
                className={cn(
                  "focus-visible:ring-ring flex items-start gap-3 rounded-lg py-2.5 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none",
                  railClosed ? "justify-center px-2" : "px-3",
                  active ? "bg-card ring-foreground/10 ring-1" : "hover:bg-muted/70",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border",
                    active ? "bg-primary text-primary-foreground border-primary" : "bg-card text-muted-foreground",
                  )}
                >
                  <Icon aria-hidden="true" className="size-3.5" />
                  <span className="sr-only">Step {i + 1}:</span>
                </span>
                {!railClosed && (
                  <span className="grid min-w-0">
                    <span className={cn("text-sm", active ? "font-semibold" : "font-medium")}>{label}</span>
                    <span className="text-muted-foreground text-xs leading-snug">{description}</span>
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <section
          ref={editColumn}
          aria-label={`${current.label} settings`}
          style={width && !noPreview ? ({ "--editor-width": `${width}px` } as CSSProperties) : undefined}
          className={cn(
            "bg-background flex min-h-0 w-full min-w-0 flex-col",
            noPreview
              ? "lg:flex-1"
              : cn(
                  "lg:shrink-0",
                  width
                    ? // Never so wide that the preview vanishes when the window shrinks.
                      "lg:w-(--editor-width) lg:max-w-[calc(100%-22rem)]"
                    : wide
                      ? "lg:w-[55%]"
                      : "lg:w-[26rem] xl:w-[30rem]",
                ),
            pane === "preview" && "max-lg:hidden",
          )}
        >
          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-6 sm:px-6">
            <div className="mx-auto w-full max-w-6xl">
              <div role="tablist" aria-label="Editor steps" className="mb-5 flex flex-wrap gap-1.5 xl:hidden">
                {tabs.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={id === tab}
                    onClick={() => goToTab(id)}
                    className={cn(
                      "focus-visible:ring-ring flex min-h-10 items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:ring-2 focus-visible:outline-none",
                      id === tab ? "bg-primary text-primary-foreground border-primary" : "hover:bg-muted",
                    )}
                  >
                    <Icon aria-hidden="true" className="size-3.5" /> {label}
                  </button>
                ))}
              </div>
              <div className="mb-6">
                <h2 className="text-sm font-medium">{current.label}</h2>
                <p className="text-muted-foreground text-sm">
                  {tab === "ballot"
                    ? "Every question is a card: open it to add its choices and photos, drag it to change the order."
                    : `${current.description}.`}
                </p>
              </div>
              {tab === "ballot" && (
                <BallotPanel
                  eventId={eventId}
                  ballot={ballot}
                  layout={page.choiceLayout}
                  onLayout={canWrite && state !== "finalized" ? changeLayout : null}
                  editable={editable}
                  canWithdraw={canWithdraw}
                  advancedAllowed={advancedAllowed}
                />
              )}
              {tab === "page" && (
                <div className="grid gap-4">
                  {canWrite && <CoverField eventId={eventId} path={saved.cover} />}
                  <PageSettingsFields
                    value={page}
                    errors={errors}
                    onChange={(patch) => {
                      setEdits((all) => ({ ...all, ...patch }));
                      setErrors({});
                    }}
                  />
                  <Button type="button" disabled={savingPage || !dirty} onClick={savePage}>
                    {savingPage ? "Saving…" : "Save voting page"}
                  </Button>
                </div>
              )}
              {tab === "voters" && (
                <VotersPanel
                  eventId={eventId}
                  access={showcase.access}
                  allowedDomains={voters.allowedDomains}
                  quorum={voters.quorum}
                  locked={state !== "draft" && state !== "scheduled"}
                  voterCount={voters.count}
                  canSeeVoters={voters.canSee}
                />
              )}
              {tab === "rules" && (
                <RulesPanel
                  eventId={eventId}
                  details={details}
                  schedule={schedule}
                  nameLocked={state !== "draft" && state !== "scheduled"}
                  finalized={state === "finalized"}
                />
              )}
              {tab === "share" && <SharePanel url={share.url} qr={share.qr} slug={showcase.slug} isPublic={isPublic} />}
            </div>
          </div>
          <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-t px-4 sm:px-6">
            <Button type="button" variant="ghost" disabled={!prevTab} onClick={() => prevTab && goToTab(prevTab.id)}>
              <ArrowLeft aria-hidden="true" /> {prevTab ? prevTab.label : "Back"}
            </Button>
            {nextTab ? (
              <Button type="button" variant="outline" onClick={() => goToTab(nextTab.id)}>
                Next: {nextTab.label} <ArrowRight aria-hidden="true" />
              </Button>
            ) : (
              <Button type="button" variant="outline" onClick={close}>
                Done
              </Button>
            )}
          </div>
        </section>

        {!noPreview && (
          <ResizeHandle
            target={editColumn}
            label="Resize the editor and the preview"
            minWidth={380}
            minRest={360}
            onResize={setWidth}
            onReset={() => setWidth(null)}
            className="hidden lg:flex"
          />
        )}

        <section
          aria-label="Preview"
          className={cn(
            "bg-muted/40 flex min-h-0 min-w-0 flex-1 flex-col",
            pane === "edit" && "max-lg:hidden",
            noPreview && "lg:hidden",
          )}
        >
          <div className="relative min-h-0 flex-1">
            <div className="absolute inset-4 sm:inset-8">
              <DeviceFrame
                device={device}
                url={screen === "ballot" ? `${share.url}/ballot` : share.url}
                label={screen === "ballot" ? "Preview of the ballot" : "Preview of the voting page"}
                className="h-full max-h-none"
                desktopWidth={1100}
              >
                {screen === "ballot" ? (
                  <BallotPreview
                    name={details.name}
                    organization={{ name: showcase.organization.name, logoUrl }}
                    theme={page.theme}
                    cover={saved.cover}
                    contests={ballot.shown}
                    layout={page.choiceLayout}
                  />
                ) : (
                  <EventShowcase
                    event={{
                      ...showcase,
                      page,
                      contests: ballot.shown.map((c) => ({ ...c, options: c.options.filter((o) => !o.withdrawn) })),
                    }}
                    preview
                  />
                )}
              </DeviceFrame>
            </div>
          </div>
          <div className="bg-background flex h-14 shrink-0 items-center justify-center gap-3 border-t px-4">
            <div className="flex items-center gap-2">
              <Eye className="text-muted-foreground size-4" aria-hidden="true" />
              <SelectInput
                aria-label="Screen to preview"
                className="w-44 sm:w-52"
                value={screen}
                onValueChange={(value) => value && setScreen(value as Screen)}
                options={[
                  { value: "ballot", label: "Ballot" },
                  { value: "page", label: "Voting page" },
                ]}
              />
            </div>
            <div role="radiogroup" aria-label="Device" className="bg-muted inline-flex rounded-lg p-0.5">
              {(
                [
                  ["desktop", Monitor, "Desktop"],
                  ["phone", Smartphone, "Phone"],
                ] as const
              ).map(([value, Icon, label]) => (
                <Button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={device === value}
                  aria-label={label}
                  size="icon"
                  variant={device === value ? "outline" : "ghost"}
                  onClick={() => setDevice(value)}
                >
                  <Icon aria-hidden="true" />
                </Button>
              ))}
            </div>
          </div>
        </section>
      </div>

      <div className="bg-background border-t p-2 lg:hidden">
        <div role="radiogroup" aria-label="Show" className="bg-muted grid grid-cols-2 rounded-lg p-0.5">
          {(["edit", "preview"] as const).map((value) => (
            <Button
              key={value}
              type="button"
              role="radio"
              aria-checked={pane === value}
              variant={pane === value ? "outline" : "ghost"}
              onClick={() => setPane(value)}
            >
              {value === "edit" ? "Edit" : "Preview"}
            </Button>
          ))}
        </div>
      </div>

      <Dialog open={leaving} onOpenChange={setLeaving}>
        <DialogContent showCloseButton={false} size="sm">
          <DialogHeader>
            <DialogTitle>Leave without saving?</DialogTitle>
            <DialogDescription>
              Your changes to the voting page are not saved. The ballot is already saved.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setLeaving(false)}>
              Keep editing
            </Button>
            <Button type="button" variant="outline" render={<Link href={`/events/${eventId}`}>Leave</Link>} />
            <Button
              type="button"
              disabled={savingPage}
              onClick={() => {
                setLeaving(false);
                savePage();
              }}
            >
              Save page
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
