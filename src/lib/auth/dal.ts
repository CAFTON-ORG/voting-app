import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { after } from "next/server";
import { redirect } from "next/navigation";

import { chooseOrganization } from "@/features/tenancy/rules/active-organization";
import { can, type Permission } from "@/features/tenancy/rules/permissions";
import { listMyAccess, saveUserAvatar } from "@/features/tenancy/repository/organizations";
import type { MemberRole, OrganizationView } from "@/features/tenancy/types/core";
import { ForbiddenError } from "@/lib/errors";
import { isPlatformAdmin } from "./is-platform-admin";
import { isGoogleAccount } from "./provider";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { markVerified } from "@/server/tenant-context";

export interface CurrentUser {
  id: string;
  email: string;
  name: string;
  /** The Google profile photo, when the person signed in with Google. */
  avatarUrl: string | null;
}

export interface TenantAccess {
  userId: string;
  organizationId: string;
  organization: OrganizationView;
  role: MemberRole;
}

/** Remembers the last organization a person worked in. A preference only: membership is re-checked every request. */
export const ACTIVE_ORGANIZATION_COOKIE = "voting_org";

/** Used only outside production when Supabase is not configured, so the app can be run locally. */
const DEV_USER: CurrentUser = {
  id: "00000000-0000-4000-8000-0000000000d1",
  email: "dev@voting.local",
  name: "Dev Preview",
  avatarUrl: null,
};

/**
 * The signed-in user, or null. `getClaims` verifies the token's signature (against the project's cached
 * signing keys, falling back to the auth server for older projects), so a forged or expired cookie never
 * counts, without a network round trip on every request. Memoised per request.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  if (!isSupabaseConfigured) return process.env.NODE_ENV === "production" ? null : DEV_USER;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub || typeof claims.email !== "string" || claims.email === "") return null;
  // An address only proves who someone is when Google vouches for it: an email-and-password account could be made
  // with anyone's address, and a vote is tied to that address. EMAIL_SIGN_IN=on is the deliberate exception.
  if (process.env.EMAIL_SIGN_IN !== "on" && !isGoogleAccount(claims.app_metadata, claims.amr)) return null;

  const meta = (claims.user_metadata ?? {}) as Record<string, unknown>;
  const name = [meta.full_name, meta.name].find((v): v is string => typeof v === "string" && v !== "");
  // Google sends the photo as avatar_url or picture. Only https links are shown.
  const photo = [meta.avatar_url, meta.picture].find(
    (v): v is string => typeof v === "string" && v.startsWith("https://"),
  );
  return { id: claims.sub, email: claims.email, name: name ?? claims.email, avatarUrl: photo ?? null };
});

/**
 * Whether this session has passed the second step. `next` is "aal2" once a person has set up an
 * authenticator app; `current` becomes "aal2" after they enter a code. Read from the session, per request.
 */
export const getAssurance = cache(async () => {
  if (!isSupabaseConfigured) return { current: "aal1", next: "aal1" };
  const supabase = await createClient();
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return { current: data?.currentLevel ?? "aal1", next: data?.nextLevel ?? "aal1" };
});

/**
 * Call at the top of every protected page and Server Action. A person who turned on two-step sign-in is
 * sent to enter their code before anything else, so a stolen password alone gets nobody in.
 */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  const assurance = await getAssurance();
  if (assurance.next === "aal2" && assurance.current !== "aal2") redirect("/mfa");
  return user;
}

/**
 * The signed-in user inside their active organization, with their role. Redirects to
 * organization setup when they have none, and to the picker when they have several and no
 * remembered choice. Pass a permission to also require it (throws ForbiddenError).
 */
export async function requireTenant(permission?: Permission): Promise<TenantAccess> {
  const access = await resolveTenant();
  if (permission && !can(access.role, permission)) throw new ForbiddenError();
  return access;
}

/** The lookups behind requireTenant, done once per request: the layout and the page share one answer. */
const resolveTenant = cache(async (): Promise<TenantAccess> => {
  const user = await requireUser();
  const access = await listMyAccess(user.id);
  if (access.length === 0) redirect("/onboarding");

  const remembered = (await cookies()).get(ACTIVE_ORGANIZATION_COOKIE)?.value;
  const chosen = chooseOrganization(
    access.map((a) => a.organization),
    remembered,
  );
  if (!chosen) redirect("/select-organization");
  const organization = chosen;
  // A suspended organization is closed to its own team. The platform team can still open it to look.
  if (organization.suspended && !(await isPlatformAdmin(user.email))) redirect("/suspended");

  // The role came with the same query that proved membership, so nothing more is asked of the database here, and the
  // queries that follow skip their own membership check for this very object.
  const mine = access.find((a) => a.organization.id === organization.id)!;
  const role = mine.role;
  // Keep the sign-in photo on the user row, so lists of people can show it. Only written when it changed, after the
  // response, so it never slows a page down.
  if (user.avatarUrl && user.avatarUrl !== mine.avatarUrl) {
    after(() => saveUserAvatar(user.id, user.avatarUrl).catch(() => undefined));
  }
  return markVerified({ userId: user.id, organizationId: organization.id, organization, role });
});
