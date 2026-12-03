import dotenv from "dotenv";
import { defineConfig } from "prisma/config";

// The same files, in the same order, as Next.js and scripts/check-database.mjs (.env.local first), so the safety
// check before `pnpm db:deploy` and the migration itself always see the same database.
dotenv.config({ path: [".env.local", ".env"], quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    // Migrations need the direct (non-pooled) connection.
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
