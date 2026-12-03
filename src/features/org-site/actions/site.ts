"use server";

import { revalidatePath } from "next/cache";

import { recordAudit } from "@/features/tenancy/repository/audit";
import { requireTenant, type TenantAccess } from "@/lib/auth/dal";
import { checkPhoto, PHOTO_EXTENSION } from "@/lib/images";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { isLocalMediaEnabled } from "@/server/local-media";
import { photoStore } from "@/server/photo-store";
import { withTenant } from "@/server/tenant";

import { parseSite, siteSchema } from "../rules/site";

export interface SiteState {
  saved?: true;
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string>;
}

/** The questions arrive as one JSON field; anything unreadable is an empty list, which the schema then checks. */
function readFaq(value: FormDataEntryValue | null): unknown {
  if (typeof value !== "string" || !value) return [];
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export async function updateSiteAction(_previous: SiteState, formData: FormData): Promise<SiteState> {
  const access = await requireTenant("site:write");
  const text = (key: string) => String(formData.get(key) ?? "");
  const parsed = siteSchema.safeParse({
    theme: formData.get("theme") ?? "",
    headline: text("headline"),
    about: text("about"),
    email: text("email").trim(),
    website: text("website"),
    phone: text("phone"),
    facebook: text("facebook"),
    instagram: text("instagram"),
    notice: text("notice"),
    faq: readFaq(formData.get("faq")),
    sections: {
      howItWorks: formData.get("section.howItWorks") !== "off",
      about: formData.get("section.about") !== "off",
      faq: formData.get("section.faq") !== "off",
      contact: formData.get("section.contact") !== "off",
    },
    buttonShape: formData.get("buttonShape") || "rounded",
    showPast: formData.get("showPast") === "on",
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    if (fieldErrors.faq) fieldErrors.faq = "Each question needs both the question and its answer.";
    return { fieldErrors };
  }
  await withTenant(access, async (tx) => {
    // The banner has its own upload; saving the words keeps whatever photo is there.
    const current = await tx.organization.findFirst({ where: { id: access.organizationId }, select: { site: true } });
    await tx.organization.update({
      where: { id: access.organizationId },
      data: { site: { ...parsed.data, banner: parseSite(current?.site).banner } },
    });
    await recordAudit(tx, access, {
      action: "organization.settings_updated",
      entity: "organization",
      entityId: access.organizationId,
      data: { area: "website" },
    });
  });
  revalidatePath("/website");
  revalidatePath("/[slug]", "page");
  return { saved: true, message: "Website saved." };
}

const photoStored = () => isSupabaseConfigured || isLocalMediaEnabled();

/** Points the website at `banner` (empty for none) and returns the photo it replaced. */
async function setBanner(access: TenantAccess, banner: string): Promise<string> {
  return withTenant(access, async (tx) => {
    const row = await tx.organization.findFirst({ where: { id: access.organizationId }, select: { site: true } });
    const site = parseSite(row?.site);
    await tx.organization.update({ where: { id: access.organizationId }, data: { site: { ...site, banner } } });
    await recordAudit(tx, access, {
      action: "organization.settings_updated",
      entity: "organization",
      entityId: access.organizationId,
      data: { area: "website banner" },
    });
    return site.banner;
  });
}

/** Sets or replaces the photo across the top of the organization's website. */
export async function uploadSiteBannerAction(formData: FormData): Promise<SiteState> {
  const access = await requireTenant("site:write");
  if (!photoStored()) return { error: "File storage is not set up yet." };
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose an image file." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const checked = checkPhoto(bytes);
  if (!checked.ok) return { error: checked.error };
  const store = await photoStore();
  const path = `${access.organizationId}/banner-${Date.now()}.${PHOTO_EXTENSION[checked.type]}`;
  if (!(await store.save(path, bytes, checked.type)))
    return { error: "The photo could not be uploaded. Please try again." };
  const previous = await setBanner(access, path);
  if (previous) await store.remove(previous);
  revalidatePath("/website");
  revalidatePath("/[slug]", "page");
  return { saved: true, message: "Banner updated." };
}

export async function removeSiteBannerAction(): Promise<SiteState> {
  const access = await requireTenant("site:write");
  const previous = await setBanner(access, "");
  if (previous && photoStored()) await (await photoStore()).remove(previous);
  revalidatePath("/website");
  revalidatePath("/[slug]", "page");
  return { saved: true, message: "Banner removed." };
}
