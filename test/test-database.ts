import { randomUUID } from "node:crypto";
import { createServer } from "node:net";

import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/generated/prisma/client";
import { makeTenantRunners } from "@/server/tenant-context";

import { createDatabase } from "../scripts/pglite-setup.mjs";

/** A free local port, so test files can run in parallel without clashing. */
function freePort() {
  return new Promise<number>((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => resolve(port));
    });
  });
}

/**
 * An in-memory Postgres built from the real migrations and reached through Prisma, the way the
 * app reaches Supabase. Call `stop()` in afterAll.
 */
export async function startTestDatabase() {
  const db = await createDatabase();
  const port = await freePort();
  const server = new PGLiteSocketServer({ db, port, host: "127.0.0.1", maxConnections: 5 });
  await server.start();
  const adapter = new PrismaPg({
    connectionString: `postgresql://postgres:postgres@127.0.0.1:${port}/postgres`,
    max: 1,
  });
  const client = new PrismaClient({ adapter });
  const runners = makeTenantRunners(client);

  return {
    client,
    ...runners,
    async stop() {
      await client.$disconnect();
      await server.stop();
      await db.close();
    },
  };
}

export type TestDatabase = Awaited<ReturnType<typeof startTestDatabase>>;

export interface TestTenant {
  userId: string;
  organizationId: string;
  slug: string;
}

/** Creates a user plus an organization they own, the way sign-up will. */
export async function createTestTenant(
  testDb: TestDatabase,
  slug: string,
  /** Tests exercise features, not plan limits, so a test organization is on the unlimited plan unless a test says otherwise. */
  plan: "free" | "starter" | "pro" = "pro",
): Promise<TestTenant> {
  const userId = randomUUID();
  const organizationId = randomUUID();
  await testDb.withUser(userId, (tx) => tx.user.create({ data: { id: userId, email: `${slug}@example.com` } }));
  await testDb.withNewOrganization(userId, organizationId, async (tx) => {
    await tx.organization.create({ data: { id: organizationId, slug, name: slug.toUpperCase(), plan } });
    await tx.membership.create({ data: { organizationId, userId, role: "owner" } });
  });
  return { userId, organizationId, slug };
}
