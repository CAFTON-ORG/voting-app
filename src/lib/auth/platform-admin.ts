import "server-only";

import { notFound } from "next/navigation";

import { requireUser, type CurrentUser } from "./dal";
import { isPlatformAdmin } from "./is-platform-admin";

export { isPlatformAdmin };

/**
 * For the Cafton team's own screens. Anyone else gets a plain 404, so the page does not even confirm it exists.
 * Add or remove an admin with a row in platform_admins (a migration or the Supabase SQL editor).
 */
export async function requirePlatformAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!(await isPlatformAdmin(user.email))) notFound();
  return user;
}
