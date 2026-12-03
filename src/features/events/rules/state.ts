import type { Permission } from "@/features/tenancy/rules/permissions";
import type { StatusTone } from "@/components/shared/status-badge";

import type { EventState } from "../types/core";

export const STATE_DISPLAY: Record<EventState, { label: string; tone: StatusTone }> = {
  draft: { label: "Draft", tone: "neutral" },
  scheduled: { label: "Scheduled", tone: "info" },
  open: { label: "Voting open", tone: "success" },
  paused: { label: "Paused", tone: "warning" },
  closed: { label: "Closed", tone: "accent" },
  finalized: { label: "Finalized", tone: "final" },
};

/** The ballot, the voters' eligibility and the event's name can change only in these states. */
export const isEditable = (state: EventState) => state === "draft" || state === "scheduled";
export const isLive = (state: EventState) => state === "open" || state === "paused";
export const hasEnded = (state: EventState) => state === "closed" || state === "finalized";

/**
 * A scheduled event past its opening time. Due events are opened as soon as anyone looks, so one still waiting could
 * not be opened: its ballot or voter list is incomplete, or its closing time has also passed.
 */
export const missedOpening = (event: { state: EventState; opensAt: Date | null }, now = new Date()) =>
  event.state === "scheduled" && event.opensAt !== null && event.opensAt <= now;

export type EventCommand = "open" | "pause" | "resume" | "close" | "reopen" | "finalize" | "unschedule";

/** What can be done from each state, and who may do it. The database enforces the same moves. */
export const COMMANDS: Record<EventCommand, { from: readonly EventState[]; permission: Permission }> = {
  open: { from: ["draft", "scheduled"], permission: "events:run" },
  pause: { from: ["open"], permission: "events:run" },
  resume: { from: ["paused"], permission: "events:run" },
  close: { from: ["open", "paused"], permission: "events:run" },
  unschedule: { from: ["scheduled"], permission: "events:write" },
  reopen: { from: ["closed"], permission: "events:finalize" },
  finalize: { from: ["closed"], permission: "events:finalize" },
};

export const commandsFor = (state: EventState, permissions: readonly Permission[]): EventCommand[] =>
  (Object.keys(COMMANDS) as EventCommand[]).filter(
    (command) => COMMANDS[command].from.includes(state) && permissions.includes(COMMANDS[command].permission),
  );

/** Per-option tallies stay hidden while ballots can still arrive, so nobody can work out a person's choice. */
export const canSeeTallies = (state: EventState) => hasEnded(state);

export type WindowCheck = { ok: true } | { ok: false; error: string };

/** A voting window typed by a person. `now` is passed in so the rule stays pure. */
export function checkWindow(opensAt: Date | null, closesAt: Date | null, now: Date): WindowCheck {
  if (!opensAt || !closesAt) return { ok: false, error: "Set when voting opens and when it closes." };
  if (closesAt <= opensAt) return { ok: false, error: "Closing time must be after opening time." };
  if (closesAt <= now) return { ok: false, error: "Closing time must be in the future." };
  return { ok: true };
}
