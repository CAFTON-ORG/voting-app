import { MEMBER_ROLES, type MemberRole } from "../types/core";

/**
 * What each role may do. Pure, so the server checks it on every action and the UI can hide what a role
 * cannot do. Hiding a button is a courtesy; the server check is the control.
 */
export const PERMISSIONS = [
  "organization:manage",
  "members:manage",
  /** The organization's public website and voting-page design. */
  "site:write",
  "events:read",
  /** Create events, build the ballot, set who may vote. */
  "events:write",
  /** Open, pause, resume and close voting. */
  "events:run",
  /** Reopen closed voting and finalize results: the exceptional and irreversible steps. */
  "events:finalize",
  "voters:read",
  "voters:write",
  "results:read",
  "reports:read",
  "audit:read",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const BY_ROLE: Record<MemberRole, readonly Permission[]> = {
  owner: PERMISSIONS,
  manager: PERMISSIONS.filter((permission) => permission !== "organization:manage" && permission !== "events:finalize"),
  officer: ["events:read", "events:write", "events:run", "voters:read", "voters:write", "results:read", "reports:read"],
  auditor: ["events:read", "results:read", "reports:read", "audit:read"],
};

export const permissionsFor = (role: MemberRole): readonly Permission[] => BY_ROLE[role];

export function can(role: MemberRole, permission: Permission): boolean {
  return BY_ROLE[role].includes(permission);
}

export const isMemberRole = (value: string): value is MemberRole => (MEMBER_ROLES as readonly string[]).includes(value);
