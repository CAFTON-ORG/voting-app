import { z } from "zod";

import type { Prisma, PrismaClient } from "@/generated/prisma/client";

/**
 * Tenant context (ADR 0009). Every query on tenant data runs inside a transaction that:
 *   1. drops to the voting_app role, which cannot bypass row level security, and
 *   2. sets app.user_id / app.organization_id for that transaction only.
 * The database policies read those settings, so a query that forgets to filter by organization
 * still sees only the active organization's rows, and one with no context sees nothing.
 */

export type Tx = Prisma.TransactionClient;

export interface TenantContext {
  userId: string;
  organizationId: string;
}

/** Who is acting inside an organization: a signed-in member, or null for a public visitor. */
export interface ActorContext {
  userId: string | null;
  organizationId: string;
}

const uuid = z.uuid();

/** Interactive transactions on a remote pooler take several round trips. */
const TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 } as const;

/** The user is not a live member of the organization they asked to work in. */
export class NotAMemberError extends Error {
  constructor() {
    super("You do not have access to this organization.");
    this.name = "NotAMemberError";
  }
}

/**
 * Contexts whose membership was already proven in this request (see requireTenant). Keyed by the object itself, so only
 * the very object the auth layer made is trusted; a copy, or a context built by hand, is checked again. This saves a
 * database round trip on every query of a page that has already shown the person belongs here.
 */
const verified = new WeakSet<object>();
export function markVerified<T extends object>(ctx: T): T {
  verified.add(ctx);
  return ctx;
}

export function makeTenantRunners(client: PrismaClient) {
  async function run<T>(
    userId: string,
    organizationId: string,
    fn: (tx: Tx) => Promise<T>,
    requireMembership: boolean,
    publicSlug = "",
  ) {
    return client.$transaction(async (tx) => {
      // One statement, not two: on a remote pooler every round trip is paid for. set_config('role', …, true) is the
      // same as SET LOCAL ROLE, and the three settings the policies read go in the same call.
      await tx.$executeRaw`SELECT set_config('role', 'voting_app', true), set_config('app.user_id', ${userId}, true), set_config('app.organization_id', ${organizationId}, true), set_config('app.public_slug', ${publicSlug}, true)`;
      if (requireMembership) {
        // The policies trust the settings, so the caller's membership is proven here, once.
        const member = await tx.membership.findFirst({
          where: { organizationId, userId, deletedAt: null },
          select: { role: true },
        });
        if (!member) throw new NotAMemberError();
      }
      return fn(tx);
    }, TX_OPTIONS);
  }

  return {
    /** Work inside one organization on behalf of one of its members. */
    async withTenant<T>(ctx: TenantContext, fn: (tx: Tx) => Promise<T>) {
      return run(uuid.parse(ctx.userId), uuid.parse(ctx.organizationId), fn, !verified.has(ctx));
    },
    /** Work as a signed-in user with no active organization, e.g. listing their organizations. */
    async withUser<T>(userId: string, fn: (tx: Tx) => Promise<T>) {
      return run(uuid.parse(userId), "", fn, false);
    },
    /**
     * Create an organization: the caller picks the new id so the row can be read back, and the
     * callback must add the creator as owner. Only for the sign-up flow.
     */
    /**
     * A public visitor looking up one organization by its web address. Sees only that organization row;
     * continue with `withPublic` using the id it returns.
     */
    async withPublicSlug<T>(slug: string, fn: (tx: Tx) => Promise<T>) {
      return run(
        "",
        "",
        fn,
        false,
        z
          .string()
          .regex(/^[a-z0-9-]{3,60}$/)
          .parse(slug),
      );
    },
    /** A public visitor acting inside one organization (no signed-in user). */
    async withPublic<T>(organizationId: string, fn: (tx: Tx) => Promise<T>) {
      return run("", uuid.parse(organizationId), fn, false);
    },
    /**
     * Background work with no organization or user (the email worker). The database role still has no
     * table access beyond what policies allow, so this can only call the SECURITY DEFINER functions
     * made for it. Never use it for request handling.
     */
    async withSystem<T>(fn: (tx: Tx) => Promise<T>) {
      return run("", "", fn, false);
    },
    /** Member or public visitor, depending on the actor. Members are membership-checked. */
    async withActor<T>(ctx: ActorContext, fn: (tx: Tx) => Promise<T>) {
      return ctx.userId
        ? run(uuid.parse(ctx.userId), uuid.parse(ctx.organizationId), fn, true)
        : run("", uuid.parse(ctx.organizationId), fn, false);
    },
    async withNewOrganization<T>(userId: string, organizationId: string, fn: (tx: Tx) => Promise<T>) {
      return run(uuid.parse(userId), uuid.parse(organizationId), fn, false);
    },
  };
}
