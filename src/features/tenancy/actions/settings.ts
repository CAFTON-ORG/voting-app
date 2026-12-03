"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireTenant } from "@/lib/auth/dal";
import { isTimeZone } from "@/lib/time-zones";
import { withTenant } from "@/server/tenant";

import { recordAudit } from "../repository/audit";

export interface SettingsFormState {
  saved?: true;
  error?: string;
}

const schema = z.object({
  name: z.string().trim().min(2, "Enter the name of your organization.").max(80),
  timeZone: z.string().refine(isTimeZone, "Pick a time zone from the list."),
});

/** Owner-only: the organization name and the time zone it works in. */
export async function updateOrganizationSettingsAction(
  _previous: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  const access = await requireTenant("organization:manage");
  const parsed = schema.safeParse({ name: formData.get("name") ?? "", timeZone: formData.get("timeZone") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };

  await withTenant(access, async (tx) => {
    await tx.organization.update({ where: { id: access.organizationId }, data: parsed.data });
    await recordAudit(tx, access, {
      action: "organization.settings_updated",
      entity: "organization",
      entityId: access.organizationId,
      data: parsed.data,
    });
  });
  // Every screen and public page that shows a time reads the zone.
  revalidatePath("/", "layout");
  return { saved: true };
}
