export const MEMBER_ROLES = ["owner", "manager", "officer", "auditor"] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];

import type { PlanId } from "@/features/plans/rules/plans";

export interface OrganizationView {
  id: string;
  slug: string;
  name: string;
  timeZone: string;
  /** The plan the organization is on, which decides its limits and features. */
  plan: PlanId;
  /** Set when the platform team has suspended the organization. */
  suspended: { reason: string | null } | null;
}

export interface MemberView {
  membershipId: string;
  userId: string;
  email: string;
  fullName: string | null;
  avatarUrl: string | null;
  role: MemberRole;
}

export interface AuditEventView {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  actorUserId: string | null;
  createdAt: Date;
}

export interface AuditEventInput {
  action: string;
  entity: string;
  entityId?: string;
  data?: Record<string, string | number | boolean | null>;
}
