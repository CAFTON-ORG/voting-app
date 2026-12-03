import "server-only";

import { prisma } from "@/lib/db";

import { makeTenantRunners } from "./tenant-context";

/** The runners bound to the app's database client. Repositories import these, never `prisma`. */
export const { withTenant, withUser, withNewOrganization, withPublicSlug, withPublic, withActor, withSystem } =
  makeTenantRunners(prisma);
