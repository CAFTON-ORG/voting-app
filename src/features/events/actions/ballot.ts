"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { assertFeature } from "@/features/plans/services/limits";
import { recordAudit } from "@/features/tenancy/repository/audit";
import { requireTenant, type TenantAccess } from "@/lib/auth/dal";
import { checkPhoto, PHOTO_EXTENSION, type PhotoType } from "@/lib/images";
import { idSchema } from "@/lib/input";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { isLocalMediaEnabled } from "@/server/local-media";
import { photoStore } from "@/server/photo-store";
import { withTenant } from "@/server/tenant";
import type { Tx } from "@/server/tenant-context";

import { lockEvent } from "../repository/events";
import { isAdvancedMethod, minimumOptions, YES_NO_OPTIONS } from "../rules/methods";
import { isEditable, isLive } from "../rules/state";
import { contestSchema, optionSchema } from "../schemas/core";
import { EventRuleError } from "../services/events";
import type { EventState, Method } from "../types/core";
import { failure, fieldsOf, type EventActionState } from "../services/outcome";

const MAX_CONTESTS = 100;
const MAX_OPTIONS = 200;

function refresh() {
  revalidatePath("/events", "layout");
  revalidatePath("/vote", "layout");
}

const idOf = (value: unknown) => {
  const parsed = idSchema.safeParse(value);
  if (!parsed.success) throw new EventRuleError("That no longer exists.");
  return parsed.data;
};

/** Runs `change` on an event whose ballot may still be edited, inside one locked transaction. */
async function onEditableBallot<T>(access: TenantAccess, eventId: string, change: (tx: Tx) => Promise<T>): Promise<T> {
  return withTenant(access, async (tx) => {
    const event = await lockEvent(tx, access.organizationId, eventId);
    if (!event) throw new EventRuleError("That event no longer exists.");
    if (!isEditable(event.state as EventState))
      throw new EventRuleError("The ballot is locked once voting has opened.");
    return change(tx);
  });
}

const DEFAULT_TITLE: Record<Method, string> = {
  single: "New question",
  multiple: "Choose several",
  yes_no: "New motion",
  ranked: "Rank the choices",
  score: "Score the entries",
};

export interface ContestActionState extends EventActionState {
  /** The question that was added or copied, so the editor can select it. */
  id?: string;
}

const orderedContests = (tx: Tx, organizationId: string, eventId: string) =>
  tx.contest.findMany({
    where: { organizationId, eventId },
    select: { id: true },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
  });

async function writeOrder(tx: Tx, organizationId: string, ids: string[]) {
  for (const [position, id] of ids.entries())
    await tx.contest.updateMany({ where: { organizationId, id }, data: { position } });
}

const yesNoOptions = (organizationId: string, eventId: string, contestId: string) =>
  YES_NO_OPTIONS.map((name, position) => ({ organizationId, eventId, contestId, name, position }));

/** Adds a question of one kind at `index` (the end when omitted), the way dropping it on the ballot does. */
export async function addContestAction(eventId: string, method: string, index?: number): Promise<ContestActionState> {
  const access = await requireTenant("events:write");
  const parsed = contestSchema.safeParse({
    title: DEFAULT_TITLE[method as Method] ?? "New question",
    description: "",
    method,
    minChoices: 1,
    maxChoices: method === "multiple" ? 2 : 1,
    maxScore: 5,
    allowAbstain: false,
    passRule: "none",
  });
  if (!parsed.success) return { error: "Pick a kind of question." };
  let id = "";
  try {
    const event = idOf(eventId);
    await onEditableBallot(access, event, async (tx) => {
      const organizationId = access.organizationId;
      if (isAdvancedMethod(parsed.data.method)) await assertFeature(tx, access, "advanced_methods");
      const rows = await orderedContests(tx, organizationId, event);
      if (rows.length >= MAX_CONTESTS) throw new EventRuleError(`A ballot holds at most ${MAX_CONTESTS} questions.`);
      const created = await tx.contest.create({
        data: { ...parsed.data, organizationId, eventId: event, position: rows.length },
        select: { id: true },
      });
      id = created.id;
      if (parsed.data.method === "yes_no")
        await tx.option.createMany({ data: yesNoOptions(organizationId, event, id) });
      if (index !== undefined && Number.isInteger(index) && index >= 0 && index < rows.length) {
        const ids = rows.map((r) => r.id);
        ids.splice(index, 0, id);
        await writeOrder(tx, organizationId, ids);
      }
      await recordAudit(tx, access, {
        action: "contest.created",
        entity: "contest",
        entityId: id,
        data: { title: parsed.data.title, method: parsed.data.method },
      });
    });
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { saved: true, id };
}

/** Deletes the files of choices that are gone. A file left behind only wastes space, so this never fails the change. */
async function removePhotos(paths: (string | null)[]) {
  const used = paths.filter((path): path is string => path !== null);
  if (used.length === 0 || !(isSupabaseConfigured || isLocalMediaEnabled())) return;
  try {
    const store = await photoStore();
    for (const path of used) await store.remove(path);
  } catch (error) {
    console.error("Removing photos failed:", error);
  }
}

/** Saves one question's settings. The whole set is sent, so a half-changed question is never stored. */
export async function updateContestAction(
  eventId: string,
  contestId: string,
  input: unknown,
): Promise<EventActionState> {
  const access = await requireTenant("events:write");
  const parsed = contestSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the question." };
  try {
    const event = idOf(eventId);
    const id = idOf(contestId);
    const gone: (string | null)[] = [];
    await onEditableBallot(access, event, async (tx) => {
      const organizationId = access.organizationId;
      const where = { organizationId, eventId: event, id };
      const before = await tx.contest.findFirst({ where, select: { method: true } });
      if (!before) throw new EventRuleError("That question no longer exists.");
      if (isAdvancedMethod(parsed.data.method) && before.method !== parsed.data.method)
        await assertFeature(tx, access, "advanced_methods");
      await tx.contest.updateMany({ where, data: parsed.data });
      // A yes-or-no question has exactly its two answers; switching to or from it replaces the choices.
      if ((parsed.data.method === "yes_no") !== (before.method === "yes_no")) {
        const old = await tx.option.findMany({ where: { organizationId, contestId: id }, select: { imagePath: true } });
        gone.push(...old.map((o) => o.imagePath));
        await tx.option.deleteMany({ where: { organizationId, contestId: id } });
        if (parsed.data.method === "yes_no")
          await tx.option.createMany({ data: yesNoOptions(organizationId, event, id) });
      }
      await recordAudit(tx, access, {
        action: "contest.updated",
        entity: "contest",
        entityId: id,
        data: { title: parsed.data.title, method: parsed.data.method },
      });
    });
    await removePhotos(gone);
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { saved: true };
}

/** The same ids in a new order; anything else means the ballot changed underneath the editor. */
function sameSet(current: { id: string }[], next: string[]) {
  const have = new Set(current.map((r) => r.id));
  return next.length === have.size && new Set(next).size === have.size && next.every((id) => have.has(id));
}

const ids = z.array(z.uuid()).min(1).max(MAX_OPTIONS);

export async function reorderContestsAction(eventId: string, order: string[]): Promise<EventActionState> {
  const access = await requireTenant("events:write");
  const parsed = ids.safeParse(order);
  if (!parsed.success) return { error: "That order could not be saved." };
  try {
    const event = idOf(eventId);
    await onEditableBallot(access, event, async (tx) => {
      const rows = await orderedContests(tx, access.organizationId, event);
      if (!sameSet(rows, parsed.data)) throw new EventRuleError("The ballot changed. Reload the page and try again.");
      await writeOrder(tx, access.organizationId, parsed.data);
      await recordAudit(tx, access, { action: "contest.updated", entity: "contest", entityId: event });
    });
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { saved: true };
}

export async function reorderOptionsAction(
  eventId: string,
  contestId: string,
  order: string[],
): Promise<EventActionState> {
  const access = await requireTenant("events:write");
  const parsed = ids.safeParse(order);
  if (!parsed.success) return { error: "That order could not be saved." };
  try {
    const event = idOf(eventId);
    const contest = idOf(contestId);
    await onEditableBallot(access, event, async (tx) => {
      const organizationId = access.organizationId;
      const rows = await tx.option.findMany({
        where: { organizationId, eventId: event, contestId: contest },
        select: { id: true },
      });
      if (!sameSet(rows, parsed.data)) throw new EventRuleError("The ballot changed. Reload the page and try again.");
      for (const [position, id] of parsed.data.entries())
        await tx.option.updateMany({ where: { organizationId, contestId: contest, id }, data: { position } });
      await recordAudit(tx, access, { action: "option.updated", entity: "option", entityId: contest });
    });
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { saved: true };
}

/** Copies a question and its choices to just below it. Photos are not copied: each file belongs to one choice. */
export async function duplicateContestAction(eventId: string, contestId: string): Promise<ContestActionState> {
  const access = await requireTenant("events:write");
  let copy = "";
  try {
    const event = idOf(eventId);
    const id = idOf(contestId);
    await onEditableBallot(access, event, async (tx) => {
      const organizationId = access.organizationId;
      const source = await tx.contest.findFirst({
        where: { organizationId, eventId: event, id },
        include: { options: { orderBy: { position: "asc" } } },
      });
      if (!source) throw new EventRuleError("That question no longer exists.");
      if (isAdvancedMethod(source.method as Method)) await assertFeature(tx, access, "advanced_methods");
      const rows = await orderedContests(tx, organizationId, event);
      if (rows.length >= MAX_CONTESTS) throw new EventRuleError(`A ballot holds at most ${MAX_CONTESTS} questions.`);
      const created = await tx.contest.create({
        data: {
          organizationId,
          eventId: event,
          title: `${source.title} (copy)`.slice(0, 160),
          description: source.description,
          method: source.method,
          minChoices: source.minChoices,
          maxChoices: source.maxChoices,
          maxScore: source.maxScore,
          allowAbstain: source.allowAbstain,
          passRule: source.passRule,
          position: rows.length,
        },
        select: { id: true },
      });
      copy = created.id;
      if (source.options.length > 0)
        await tx.option.createMany({
          data: source.options.map((o, position) => ({
            organizationId,
            eventId: event,
            contestId: copy,
            name: o.name,
            subtitle: o.subtitle,
            description: o.description,
            position,
          })),
        });
      const order = rows.map((r) => r.id);
      order.splice(order.indexOf(id) + 1, 0, copy);
      await writeOrder(tx, organizationId, order);
      await recordAudit(tx, access, {
        action: "contest.created",
        entity: "contest",
        entityId: copy,
        data: { title: source.title, copied: true },
      });
    });
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { saved: true, id: copy };
}

export async function removeContestAction(eventId: string, contestId: string): Promise<EventActionState> {
  const access = await requireTenant("events:write");
  try {
    const event = idOf(eventId);
    const id = idOf(contestId);
    const gone = await onEditableBallot(access, event, async (tx) => {
      const where = { organizationId: access.organizationId, eventId: event, id };
      const contest = await tx.contest.findFirst({
        where,
        select: { title: true, options: { select: { imagePath: true } } },
      });
      if (!contest) throw new EventRuleError("That question no longer exists.");
      await tx.contest.deleteMany({ where });
      await recordAudit(tx, access, {
        action: "contest.removed",
        entity: "contest",
        entityId: id,
        data: { title: contest.title },
      });
      return contest.options.map((o) => o.imagePath);
    });
    await removePhotos(gone);
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { saved: true };
}

/**
 * Adds choices, or changes the one named by `optionId`. When adding, every non-empty line of "name" is its own
 * choice, so a list of candidates can be pasted in one go.
 */
export async function saveOptionAction(
  eventId: string,
  contestId: string,
  optionId: string | null,
  _previous: EventActionState,
  formData: FormData,
): Promise<EventActionState> {
  const access = await requireTenant("events:write");
  const typed = String(formData.get("name") ?? "");
  const names = optionId ? [typed] : typed.split(/\r?\n/).filter((line) => line.trim());
  const parsed = (names.length > 0 ? names : [""]).map((name) =>
    optionSchema.safeParse({
      name,
      subtitle: formData.get("subtitle") ?? "",
      description: formData.get("description") ?? "",
    }),
  );
  const bad = parsed.find((p) => !p.success);
  if (bad && !bad.success) return fieldsOf(bad.error);
  const values = parsed.flatMap((p) => (p.success ? [p.data] : []));
  try {
    const event = idOf(eventId);
    const contest = idOf(contestId);
    await onEditableBallot(access, event, async (tx) => {
      const organizationId = access.organizationId;
      const found = await tx.contest.findFirst({
        where: { organizationId, eventId: event, id: contest },
        select: { method: true },
      });
      if (!found) throw new EventRuleError("That question no longer exists.");
      if (found.method === "yes_no") throw new EventRuleError("A yes-or-no question always has Yes and No.");
      if (optionId) {
        const id = idOf(optionId);
        const updated = await tx.option.updateMany({
          where: { organizationId, contestId: contest, id },
          data: values[0],
        });
        if (updated.count === 0) throw new EventRuleError("That choice no longer exists.");
        await recordAudit(tx, access, {
          action: "option.updated",
          entity: "option",
          entityId: id,
          data: { name: values[0].name },
        });
        return;
      }
      const count = await tx.option.count({ where: { organizationId, contestId: contest } });
      if (count + values.length > MAX_OPTIONS)
        throw new EventRuleError(`A question holds at most ${MAX_OPTIONS} choices.`);
      const last = await tx.option.aggregate({
        where: { organizationId, contestId: contest },
        _max: { position: true },
      });
      const start = (last._max.position ?? -1) + 1;
      await tx.option.createMany({
        data: values.map((value, index) => ({
          ...value,
          organizationId,
          eventId: event,
          contestId: contest,
          position: start + index,
        })),
      });
      await recordAudit(tx, access, {
        action: "option.created",
        entity: "option",
        entityId: contest,
        data: { count: values.length, first: values[0].name },
      });
    });
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { saved: true };
}

export async function removeOptionAction(eventId: string, optionId: string): Promise<EventActionState> {
  const access = await requireTenant("events:write");
  try {
    const event = idOf(eventId);
    const id = idOf(optionId);
    const photo = await onEditableBallot(access, event, async (tx) => {
      const where = { organizationId: access.organizationId, eventId: event, id };
      const option = await tx.option.findFirst({
        where,
        select: { name: true, imagePath: true, contest: { select: { method: true } } },
      });
      if (!option) throw new EventRuleError("That choice no longer exists.");
      if (option.contest.method === "yes_no") throw new EventRuleError("A yes-or-no question always has Yes and No.");
      await tx.option.deleteMany({ where });
      await recordAudit(tx, access, {
        action: "option.removed",
        entity: "option",
        entityId: id,
        data: { name: option.name },
      });
      return option.imagePath;
    });
    await removePhotos([photo]);
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { saved: true };
}

/**
 * Takes a choice off the ballot, or puts it back, even while voting is open: for a candidate who withdraws or is
 * disqualified. Ballots already cast keep it, and the results say it was withdrawn.
 */
export async function setWithdrawnAction(
  eventId: string,
  optionId: string,
  withdrawn: boolean,
): Promise<EventActionState> {
  const access = await requireTenant("events:run");
  try {
    const event = idOf(eventId);
    const id = idOf(optionId);
    await withTenant(access, async (tx) => {
      const row = await lockEvent(tx, access.organizationId, event);
      if (!row) throw new EventRuleError("That event no longer exists.");
      if (row.state === "finalized") throw new EventRuleError("Results are final, so choices cannot change.");
      const where = { organizationId: access.organizationId, eventId: event, id };
      const option = await tx.option.findFirst({
        where,
        select: { name: true, contest: { select: { id: true, method: true, minChoices: true } } },
      });
      if (!option) throw new EventRuleError("That choice no longer exists.");
      if (withdrawn && isLive(row.state as EventState)) {
        const { contest } = option;
        if (contest.method === "yes_no") throw new EventRuleError("A yes-or-no question keeps both answers.");
        const others = await tx.option.count({
          where: { organizationId: access.organizationId, contestId: contest.id, withdrawnAt: null, id: { not: id } },
        });
        if (others < minimumOptions({ method: contest.method as Method, minChoices: contest.minChoices }))
          throw new EventRuleError(
            "Voters could no longer answer this question. Close voting first, or keep the choice on the ballot.",
          );
      }
      await tx.option.updateMany({ where, data: { withdrawnAt: withdrawn ? new Date() : null } });
      await recordAudit(tx, access, {
        action: withdrawn ? "option.withdrawn" : "option.restored",
        entity: "option",
        entityId: id,
        data: { name: option.name },
      });
    });
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { saved: true };
}

type CheckedPhoto = { bytes: Uint8Array; type: PhotoType };

/** The photo in a form, accepted by its contents rather than its name. */
async function photoFrom(formData: FormData): Promise<CheckedPhoto> {
  if (!isSupabaseConfigured && !isLocalMediaEnabled()) throw new EventRuleError("File storage is not set up yet.");
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) throw new EventRuleError("Choose an image file.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const checked = checkPhoto(bytes);
  if (!checked.ok) throw new EventRuleError(checked.error);
  return { bytes, type: checked.type };
}

/** Uploads a checked photo and points the choice at it, then removes the picture it replaces. */
async function attachPhoto(access: TenantAccess, event: string, id: string, photo: CheckedPhoto) {
  const store = await photoStore();
  const path = `${access.organizationId}/option-${id}-${Date.now()}.${PHOTO_EXTENSION[photo.type]}`;
  // Refuse before uploading if the ballot is locked, so no unused file is left behind.
  await onEditableBallot(access, event, async () => undefined);
  if (!(await store.save(path, photo.bytes, photo.type)))
    throw new EventRuleError("The photo could not be uploaded. Please try again.");
  const previous = await onEditableBallot(access, event, async (tx) => {
    const where = { organizationId: access.organizationId, eventId: event, id };
    const option = await tx.option.findFirst({ where, select: { imagePath: true } });
    if (!option) throw new EventRuleError("That choice no longer exists.");
    await tx.option.updateMany({ where, data: { imagePath: path } });
    await recordAudit(tx, access, { action: "option.image_updated", entity: "option", entityId: id });
    return option.imagePath;
  });
  if (previous) await store.remove(previous);
}

/** Sets or replaces a choice's photo, uploaded as the signed-in person. */
export async function uploadOptionImageAction(
  eventId: string,
  optionId: string,
  formData: FormData,
): Promise<EventActionState> {
  const access = await requireTenant("events:write");
  try {
    await attachPhoto(access, idOf(eventId), idOf(optionId), await photoFrom(formData));
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { saved: true, message: "Photo updated." };
}

/**
 * Adds a choice from a photo, for a folder of candidate or entry pictures dropped onto a question. The photo is
 * checked first, so a bad file leaves no empty choice behind.
 */
export async function addChoiceWithPhotoAction(
  eventId: string,
  contestId: string,
  formData: FormData,
): Promise<EventActionState> {
  const access = await requireTenant("events:write");
  const parsed = optionSchema.safeParse({ name: formData.get("name") ?? "", subtitle: "", description: "" });
  if (!parsed.success) return fieldsOf(parsed.error);
  try {
    const event = idOf(eventId);
    const contest = idOf(contestId);
    const photo = await photoFrom(formData);
    const id = await onEditableBallot(access, event, async (tx) => {
      const organizationId = access.organizationId;
      const found = await tx.contest.findFirst({
        where: { organizationId, eventId: event, id: contest },
        select: { method: true },
      });
      if (!found) throw new EventRuleError("That question no longer exists.");
      if (found.method === "yes_no") throw new EventRuleError("A yes-or-no question always has Yes and No.");
      const where = { organizationId, contestId: contest };
      if ((await tx.option.count({ where })) >= MAX_OPTIONS)
        throw new EventRuleError(`A question holds at most ${MAX_OPTIONS} choices.`);
      const last = await tx.option.aggregate({ where, _max: { position: true } });
      const created = await tx.option.create({
        data: {
          ...parsed.data,
          organizationId,
          eventId: event,
          contestId: contest,
          position: (last._max.position ?? -1) + 1,
        },
        select: { id: true },
      });
      await recordAudit(tx, access, {
        action: "option.created",
        entity: "option",
        entityId: contest,
        data: { count: 1, first: parsed.data.name },
      });
      return created.id;
    });
    await attachPhoto(access, event, id, photo);
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { saved: true };
}

export async function removeOptionImageAction(eventId: string, optionId: string): Promise<EventActionState> {
  const access = await requireTenant("events:write");
  try {
    const event = idOf(eventId);
    const id = idOf(optionId);
    const previous = await onEditableBallot(access, event, async (tx) => {
      const where = { organizationId: access.organizationId, eventId: event, id };
      const option = await tx.option.findFirst({ where, select: { imagePath: true } });
      if (!option) throw new EventRuleError("That choice no longer exists.");
      await tx.option.updateMany({ where, data: { imagePath: null } });
      await recordAudit(tx, access, { action: "option.image_updated", entity: "option", entityId: id });
      return option.imagePath;
    });
    if (previous && (isSupabaseConfigured || isLocalMediaEnabled())) await (await photoStore()).remove(previous);
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { saved: true, message: "Photo removed." };
}
