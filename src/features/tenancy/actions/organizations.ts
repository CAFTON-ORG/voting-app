"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

import { ACTIVE_ORGANIZATION_COOKIE, requireUser } from "@/lib/auth/dal";
import { idSchema } from "@/lib/input";
import { rateLimit } from "@/server/rate-limit";

import { listMyAccess, listMyOrganizations } from "../repository/organizations";
import { createOrganizationSchema } from "../schemas/core";
import { createOrganization } from "../services/organizations";

/** Each organization has its own free allowance, so one account may not make them without end. */
const MAX_OWNED_ORGANIZATIONS = 5;

export interface CreateOrganizationState {
  saved?: true;
  organizationId?: string;
  slug?: string;
  /** Messages per field, shown beside the input. */
  fieldErrors?: { name?: string; slug?: string };
}

async function rememberOrganization(organizationId: string) {
  (await cookies()).set(ACTIVE_ORGANIZATION_COOKIE, organizationId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

// Server Actions are public HTTP endpoints: authenticate, parse on the server, then write.
export async function createOrganizationAction(
  _previous: CreateOrganizationState,
  formData: FormData,
): Promise<CreateOrganizationState> {
  const user = await requireUser();

  const parsed = createOrganizationSchema.safeParse({
    name: formData.get("name") ?? "",
    slug: formData.get("slug") || undefined,
    theme: formData.get("theme") || undefined,
    timeZone: formData.get("timeZone") || undefined,
  });
  if (!parsed.success) {
    const flat = parsed.error.flatten().fieldErrors;
    return { fieldErrors: { name: flat.name?.[0], slug: flat.slug?.[0] } };
  }

  const limit = await rateLimit(`new-organization:${user.id}`, { limit: 10, windowMs: 60 * 60_000 });
  if (!limit.allowed) return { fieldErrors: { name: "Too many tries. Please wait a while and try again." } };
  const owned = (await listMyAccess(user.id)).filter((entry) => entry.role === "owner").length;
  if (owned >= MAX_OWNED_ORGANIZATIONS)
    return {
      fieldErrors: { name: `You already own ${MAX_OWNED_ORGANIZATIONS} organizations. Ask the Cafton team for more.` },
    };

  const result = await createOrganization({ id: user.id, email: user.email, fullName: user.name }, parsed.data);
  if (!result.ok) {
    return { fieldErrors: { slug: `That address is taken. Try "${result.suggestion}".` } };
  }

  await rememberOrganization(result.organizationId);
  revalidatePath("/dashboard");
  return { saved: true, organizationId: result.organizationId, slug: result.slug };
}

/** Switches the active organization. Only organizations the user belongs to can be chosen. */
export async function selectOrganizationAction(organizationId: string): Promise<{ ok: boolean }> {
  const user = await requireUser();
  if (!idSchema.safeParse(organizationId).success) return { ok: false };
  const mine = await listMyOrganizations(user.id);
  if (!mine.some((org) => org.id === organizationId)) return { ok: false };
  await rememberOrganization(organizationId);
  revalidatePath("/dashboard");
  return { ok: true };
}
