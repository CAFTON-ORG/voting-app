import "server-only";

import { randomUUID } from "node:crypto";

import { withNewOrganization, withUser } from "@/server/tenant";

import { recordAudit } from "../repository/audit";
import { nextSlug } from "../rules/slug";
import type { CreateOrganizationInput } from "../schemas/core";

export interface NewOrganizationOwner {
  id: string;
  email: string;
  fullName?: string | null;
}

export type CreateOrganizationResult =
  { ok: true; organizationId: string; slug: string } | { ok: false; slugTaken: true; suggestion: string };

/** Prisma's unique-constraint error code (matched by shape; the raw client is not imported here). */
const isUniqueViolation = (error: unknown) =>
  typeof error === "object" && error !== null && (error as { code?: unknown }).code === "P2002";

/**
 * Creates an organization with its creator as owner and records the audit event, all in one
 * transaction. The address (slug) is unique across the platform; a clash returns a suggestion
 * instead of an error so the form can offer it.
 */
export async function createOrganization(
  owner: NewOrganizationOwner,
  input: CreateOrganizationInput,
): Promise<CreateOrganizationResult> {
  await withUser(owner.id, (tx) =>
    tx.user.upsert({
      where: { id: owner.id },
      update: {},
      create: { id: owner.id, email: owner.email.toLowerCase(), fullName: owner.fullName ?? null },
    }),
  );

  const organizationId = randomUUID();
  try {
    await withNewOrganization(owner.id, organizationId, async (tx) => {
      await tx.organization.create({
        data: {
          id: organizationId,
          slug: input.slug,
          name: input.name,
          // The color picked during setup; the rest of the website settings start empty.
          ...(input.theme ? { site: { theme: input.theme } } : {}),
          ...(input.timeZone ? { timeZone: input.timeZone } : {}),
        },
      });
      await tx.membership.create({ data: { organizationId, userId: owner.id, role: "owner" } });
      await recordAudit(
        tx,
        { userId: owner.id, organizationId },
        { action: "organization.created", entity: "organization", entityId: organizationId },
      );
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { ok: false, slugTaken: true, suggestion: nextSlug(input.slug) };
    }
    throw error;
  }
  return { ok: true, organizationId, slug: input.slug };
}
