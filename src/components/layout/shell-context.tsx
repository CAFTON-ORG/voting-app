"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { PlanId } from "@/features/plans/rules/plans";
import type { Permission } from "@/features/tenancy/rules/permissions";

export interface NavCounts {
  /** Events where voting is open right now. */
  openEvents: number;
}

export const NO_COUNTS: NavCounts = { openEvents: 0 };

export interface ShellInfo {
  userName: string;
  userEmail: string;
  /** The person's Google photo, or null (initials are shown instead). */
  userAvatarUrl: string | null;
  organizationName: string;
  /** The organization's public address, e.g. "sit-council" (opens /sit-council). */
  organizationSlug: string;
  role: string;
  /** What the role may do, so the UI can hide controls. The server still checks every action. */
  permissions: readonly Permission[];
  counts: NavCounts;
  /** The organization's plan, for the top-bar chip and for hiding what the plan does not include. */
  plan: PlanId;
  /** The signed-in person is on the Cafton platform team (sees the Admin link). */
  platformAdmin: boolean;
}

const ShellContext = createContext<ShellInfo | null>(null);

/** Who is signed in and which organization they are working in, set once by the dashboard layout. */
export function ShellProvider({ value, children }: { value: ShellInfo; children: ReactNode }) {
  return <ShellContext.Provider value={value}>{children}</ShellContext.Provider>;
}

export function useShell(): ShellInfo {
  const value = useContext(ShellContext);
  if (!value) throw new Error("useShell must be used inside the dashboard layout.");
  return value;
}

/** Whether the signed-in role holds a permission. A courtesy for hiding controls; the server decides. */
export function useCan(permission: Permission): boolean {
  return useShell().permissions.includes(permission);
}
