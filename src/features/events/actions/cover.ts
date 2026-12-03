"use server";

import { revalidatePath } from "next/cache";

import { recordAudit } from "@/features/tenancy/repository/audit";
import { requireTenant, type TenantAccess } from "@/lib/auth/dal";
import { checkPhoto, PHOTO_EXTENSION } from "@/lib/images";
import { idSchema } from "@/lib/input";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { isLocalMediaEnabled } from "@/server/local-media";
import { photoStore } from "@/server/photo-store";
import { withTenant } from "@/server/tenant";

import { lockEvent } from "../repository/events";
import { parsePage } from "../rules/page";
import { EventRuleError } from "../services/events";
import { failure, type EventActionState } from "../services/outcome";

const stored = () => isSupabaseConfigured || isLocalMediaEnabled();

/** Points the event's page at `cover` (empty for none) and returns the photo it replaced. */
async function setCover(access: TenantAccess, id: string, cover: string): Promise<string> {
  return withTenant(access, async (tx) => {
    const event = await lockEvent(tx, access.organizationId, id);
    if (!event) throw new EventRuleError("That event no longer exists.");
    const page = parsePage(event.page);
    await tx.event.update({
      where: { organizationId_id: { organizationId: access.organizationId, id } },
      data: { page: { ...page, cover } },
    });
    await recordAudit(tx, access, { action: "event.page_updated", entity: "event", entityId: id });
    return page.cover;
  });
}

const refresh = () => {
  revalidatePath("/events", "layout");
  revalidatePath("/vote", "layout");
};

/** Sets or replaces the photo across the top of one event's voting page. */
export async function uploadCoverAction(eventId: string, formData: FormData): Promise<EventActionState> {
  const access = await requireTenant("events:write");
  try {
    const id = idSchema.safeParse(eventId);
    if (!id.success) throw new EventRuleError("That event no longer exists.");
    if (!stored()) throw new EventRuleError("File storage is not set up yet.");
    const file = formData.get("photo");
    if (!(file instanceof File) || file.size === 0) throw new EventRuleError("Choose an image file.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const checked = checkPhoto(bytes);
    if (!checked.ok) throw new EventRuleError(checked.error);

    // Proves the event is this organization's before a file is written for it.
    const found = await withTenant(access, (tx) => lockEvent(tx, access.organizationId, id.data));
    if (!found) throw new EventRuleError("That event no longer exists.");
    const store = await photoStore();
    const path = `${access.organizationId}/cover-${id.data}-${Date.now()}.${PHOTO_EXTENSION[checked.type]}`;
    if (!(await store.save(path, bytes, checked.type)))
      throw new EventRuleError("The photo could not be uploaded. Please try again.");
    const previous = await setCover(access, id.data, path);
    if (previous) await store.remove(previous);
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { saved: true, message: "Cover photo updated." };
}

export async function removeCoverAction(eventId: string): Promise<EventActionState> {
  const access = await requireTenant("events:write");
  try {
    const id = idSchema.safeParse(eventId);
    if (!id.success) throw new EventRuleError("That event no longer exists.");
    const previous = await setCover(access, id.data, "");
    if (previous && stored()) await (await photoStore()).remove(previous);
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { saved: true, message: "Cover photo removed." };
}
