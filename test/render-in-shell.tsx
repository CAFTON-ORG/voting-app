import type { ReactElement } from "react";
import { render } from "@testing-library/react";

import { ShellProvider, type ShellInfo } from "@/components/layout/shell-context";
import { PERMISSIONS } from "@/features/tenancy/rules/permissions";

/** An owner of an organization, which can open every page. Override fields to test a narrower role. */
export const OWNER_SHELL: ShellInfo = {
  userName: "Test Owner",
  userAvatarUrl: null,
  userEmail: "owner@example.com",
  organizationName: "Test Club",
  organizationSlug: "test-club",
  role: "owner",
  permissions: PERMISSIONS,
  counts: { openEvents: 0 },
  plan: "free",
  platformAdmin: false,
};

/** Renders inside the dashboard shell's context, as the real layout provides it. */
export function renderInShell(ui: ReactElement, shell: Partial<ShellInfo> = {}) {
  return render(<ShellProvider value={{ ...OWNER_SHELL, ...shell }}>{ui}</ShellProvider>);
}
