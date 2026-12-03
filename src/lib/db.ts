import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  // DATABASE_URL is the pooled (Supavisor, port 6543) connection string. The login role it uses
  // must be a member of voting_app; tenant-context.ts switches to that role per transaction.
  const max = Number(process.env.DATABASE_POOL_MAX);
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL ?? "",
    ...(Number.isInteger(max) && max > 0 ? { max } : {}),
  });
  return new PrismaClient({ adapter });
}

/** Single shared client; reused across hot reloads in development. */
export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
