"use server";

import { revalidatePath } from "next/cache";

import { requireTenant } from "@/lib/auth/dal";
import { MEDIA_BUCKET } from "@/lib/storage";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { withTenant } from "@/server/tenant";

import { recordAudit } from "../repository/audit";
import { getLogoPath } from "../repository/organizations";
import { checkLogo } from "../rules/logo";

export interface LogoState {
  saved?: true;
  error?: string;
  message?: string;
}

const EXTENSION = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" } as const;

/**
 * Owner-only: replaces the organization logo in Supabase Storage. The file is checked by its contents, not its name,
 * then uploaded as the signed-in user, so the bucket policy (owner of this organization only) applies as well. Each
 * upload gets a new file name, so a changed logo is never served from a stale cache.
 */
export async function uploadLogoAction(_previous: LogoState, formData: FormData): Promise<LogoState> {
  const access = await requireTenant("organization:manage");
  if (!isSupabaseConfigured) return { error: "File storage is not set up yet." };
  const file = formData.get("logo");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose an image file." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const checked = checkLogo(bytes);
  if (!checked.ok) return { error: checked.error };

  const supabase = await createClient();
  const path = `${access.organizationId}/logo-${Date.now()}.${EXTENSION[checked.type]}`;
  const uploaded = await supabase.storage.from(MEDIA_BUCKET).upload(path, bytes, {
    contentType: checked.type,
    cacheControl: "31536000",
    upsert: false,
  });
  if (uploaded.error) return { error: "The logo could not be uploaded. Please try again." };

  const previous = await getLogoPath(access);
  await withTenant(access, async (tx) => {
    await tx.organization.update({
      where: { id: access.organizationId },
      data: { logoPath: path, logoUpdatedAt: new Date() },
    });
    await recordAudit(tx, access, {
      action: "organization.logo_updated",
      entity: "organization",
      entityId: access.organizationId,
      data: { type: checked.type, bytes: bytes.byteLength },
    });
  });
  // The old file is no longer used. Failing to delete it only wastes a few KB, so it never fails the upload.
  if (previous) await supabase.storage.from(MEDIA_BUCKET).remove([previous]);
  revalidatePath("/website");
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  return { saved: true, message: "Logo updated." };
}

export async function removeLogoAction(): Promise<LogoState> {
  const access = await requireTenant("organization:manage");
  const previous = await getLogoPath(access);
  await withTenant(access, async (tx) => {
    await tx.organization.update({
      where: { id: access.organizationId },
      data: { logoPath: null, logoUpdatedAt: null },
    });
    await recordAudit(tx, access, {
      action: "organization.logo_removed",
      entity: "organization",
      entityId: access.organizationId,
    });
  });
  if (previous && isSupabaseConfigured) {
    const supabase = await createClient();
    await supabase.storage.from(MEDIA_BUCKET).remove([previous]);
  }
  revalidatePath("/website");
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  return { saved: true, message: "Logo removed." };
}
