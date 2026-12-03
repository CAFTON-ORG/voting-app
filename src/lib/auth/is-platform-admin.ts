import "server-only";

import { cache } from "react";

import { withSystem } from "@/server/tenant";

/**
 * Whether this signed-in email is in the platform_admins table. The table is only readable through a
 * database function, so the app can ask the question but never list the answers. Memoised per request.
 * Kept apart from platform-admin.ts so the auth layer can use it without importing itself.
 */
export const isPlatformAdmin = cache(async (email: string): Promise<boolean> => {
  const rows = await withSystem(
    (tx) => tx.$queryRaw<{ is_platform_admin: boolean }[]>`SELECT is_platform_admin(${email})`,
  );
  return rows[0]?.is_platform_admin === true;
});
