import "server-only";
import { publicMediaUrl } from "@/lib/storage";

import { planOf, type PlanId } from "@/features/plans/rules/plans";
import { paginate, type Page } from "@/lib/pagination";
import type { TableParams } from "@/lib/table-params";
import { withSystem } from "@/server/tenant";

/**
 * Everything here reads across organizations through SECURITY DEFINER functions (ADR 0011). Callers must have
 * passed requirePlatformAdmin() first; nothing in this file checks who is asking.
 */

export interface PlatformStats {
  organizations: number;
  suspended: number;
  users: number;
  newOrganizations7d: number;
  newUsers7d: number;
  ballots30d: number;
  activeOrganizations30d: number;
  plans: Record<PlanId, number>;
}

export async function getPlatformStats(): Promise<PlatformStats> {
  const rows = await withSystem(
    (tx) =>
      tx.$queryRaw<
        {
          organizations: number;
          suspended: number;
          users: number;
          new_organizations_7d: number;
          new_users_7d: number;
          ballots_30d: number;
          active_organizations_30d: number;
          free_plan: number;
          starter_plan: number;
          pro_plan: number;
        }[]
      >`SELECT * FROM admin_stats()`,
  );
  const r = rows[0];
  return {
    organizations: r?.organizations ?? 0,
    suspended: r?.suspended ?? 0,
    users: r?.users ?? 0,
    newOrganizations7d: r?.new_organizations_7d ?? 0,
    newUsers7d: r?.new_users_7d ?? 0,
    ballots30d: r?.ballots_30d ?? 0,
    activeOrganizations30d: r?.active_organizations_30d ?? 0,
    plans: { free: r?.free_plan ?? 0, starter: r?.starter_plan ?? 0, pro: r?.pro_plan ?? 0 },
  };
}

export interface AdminOrganization {
  id: string;
  name: string;
  slug: string;
  plan: PlanId;
  createdAt: Date;
  suspendedAt: Date | null;
  suspendedReason: string | null;
  timeZone: string;
  members: number;
  ballotsThisMonth: number;
  /** The organization logo, for its avatar in lists. */
  logoUrl: string | null;
}

async function loadOrganizations(): Promise<AdminOrganization[]> {
  const rows = await withSystem(
    (tx) =>
      tx.$queryRaw<
        {
          id: string;
          name: string;
          slug: string;
          plan: string;
          created_at: Date;
          suspended_at: Date | null;
          suspended_reason: string | null;
          time_zone: string;
          members: number;
          ballots_this_month: number;
          logo_path: string | null;
          logo_updated_at: Date | null;
        }[]
      >`SELECT * FROM admin_list_organizations()`,
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    plan: planOf(r.plan),
    createdAt: r.created_at,
    suspendedAt: r.suspended_at,
    suspendedReason: r.suspended_reason,
    timeZone: r.time_zone,
    members: r.members,
    ballotsThisMonth: r.ballots_this_month,
    logoUrl: publicMediaUrl(r.logo_path, r.logo_updated_at?.getTime()),
  }));
}

/** Searched, filtered, sorted and paged in memory: the function returns at most 1,000 organizations. */
export async function listOrganizationsPage(params: TableParams): Promise<Page<AdminOrganization>> {
  const needle = params.q.trim().toLowerCase();
  let rows = await loadOrganizations();
  if (needle) rows = rows.filter((r) => r.name.toLowerCase().includes(needle) || r.slug.includes(needle));
  if (params.filters.plan) rows = rows.filter((r) => r.plan === params.filters.plan);
  if (params.filters.status === "suspended") rows = rows.filter((r) => r.suspendedAt);
  if (params.filters.status === "active") rows = rows.filter((r) => !r.suspendedAt);
  const sign = params.dir === "asc" ? 1 : -1;
  const by: Record<string, (a: AdminOrganization, b: AdminOrganization) => number> = {
    name: (a, b) => a.name.localeCompare(b.name),
    created: (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
    members: (a, b) => a.members - b.members,
    ballots: (a, b) => a.ballotsThisMonth - b.ballotsThisMonth,
  };
  rows.sort((a, b) => sign * (by[params.sort] ?? by.created)(a, b));
  return paginate(rows, params.page, params.pageSize);
}

export async function getOrganization(id: string): Promise<AdminOrganization | null> {
  return (await loadOrganizations()).find((b) => b.id === id) ?? null;
}

export interface AdminMember {
  userId: string;
  email: string;
  fullName: string | null;
  role: string;
  joinedAt: Date;
  avatarUrl: string | null;
}

export async function listOrganizationMembers(organizationId: string): Promise<AdminMember[]> {
  const rows = await withSystem(
    (tx) =>
      tx.$queryRaw<
        {
          user_id: string;
          email: string;
          full_name: string | null;
          role: string;
          joined_at: Date;
          avatar_url: string | null;
        }[]
      >`
      SELECT * FROM admin_org_members(${organizationId}::uuid)`,
  );
  return rows.map((r) => ({
    userId: r.user_id,
    email: r.email,
    fullName: r.full_name,
    role: r.role,
    joinedAt: r.joined_at,
    avatarUrl: r.avatar_url,
  }));
}

export async function listOrganizationActivity(organizationId: string, limit = 15) {
  const rows = await withSystem(
    (tx) =>
      tx.$queryRaw<{ action: string; entity: string; created_at: Date }[]>`
      SELECT * FROM admin_org_activity(${organizationId}::uuid, ${limit}::int)`,
  );
  return rows.map((r) => ({ action: r.action, entity: r.entity, createdAt: r.created_at }));
}

export interface AdminUser {
  id: string;
  email: string;
  fullName: string | null;
  createdAt: Date;
  organizations: { id: string; name: string; slug: string; role: string }[];
  avatarUrl: string | null;
}

export async function listUsersPage(params: TableParams): Promise<Page<AdminUser>> {
  const needle = params.q.trim().toLowerCase();
  const rows = await withSystem(
    (tx) =>
      tx.$queryRaw<
        {
          id: string;
          email: string;
          full_name: string | null;
          created_at: Date;
          organizations: AdminUser["organizations"];
          avatar_url: string | null;
        }[]
      >`
      SELECT * FROM admin_list_users()`,
  );
  let users: AdminUser[] = rows.map((r) => ({
    id: r.id,
    email: r.email,
    fullName: r.full_name,
    createdAt: r.created_at,
    organizations: r.organizations ?? [],
    avatarUrl: r.avatar_url,
  }));
  if (needle)
    users = users.filter(
      (u) =>
        u.email.includes(needle) ||
        (u.fullName ?? "").toLowerCase().includes(needle) ||
        u.organizations.some((b) => b.name.toLowerCase().includes(needle)),
    );
  if (params.filters.role) users = users.filter((u) => u.organizations.some((b) => b.role === params.filters.role));
  if (params.filters.memberships === "none") users = users.filter((u) => u.organizations.length === 0);
  if (params.filters.memberships === "some") users = users.filter((u) => u.organizations.length > 0);
  const sign = params.dir === "asc" ? 1 : -1;
  users.sort((a, b) =>
    params.sort === "name"
      ? sign * (a.fullName ?? a.email).localeCompare(b.fullName ?? b.email)
      : sign * (a.createdAt.getTime() - b.createdAt.getTime()),
  );
  return paginate(users, params.page, params.pageSize);
}

export async function listPlatformAudit(limit = 100) {
  const rows = await withSystem(
    (tx) =>
      tx.$queryRaw<
        {
          admin_email: string;
          action: string;
          organization_id: string | null;
          organization_name: string | null;
          data: Record<string, unknown>;
          created_at: Date;
        }[]
      >`SELECT * FROM admin_platform_audit(${limit}::int)`,
  );
  // The admin's own name and photo, so the log shows who, not just an address.
  const people = await withSystem(
    (tx) =>
      tx.$queryRaw<{ email: string; full_name: string | null; avatar_url: string | null }[]>`
      SELECT email, full_name, avatar_url FROM admin_list_users()`,
  );
  const byEmail = new Map(people.map((p) => [p.email.toLowerCase(), p]));
  return rows.map((r) => {
    const who = byEmail.get(r.admin_email.toLowerCase());
    return {
      adminEmail: r.admin_email,
      adminName: who?.full_name ?? null,
      adminAvatarUrl: who?.avatar_url ?? null,
      action: r.action,
      organizationId: r.organization_id,
      organizationName: r.organization_name,
      data: r.data,
      createdAt: r.created_at,
    };
  });
}

export async function setOrganizationPlan(organizationId: string, plan: PlanId, adminEmail: string): Promise<boolean> {
  const rows = await withSystem(
    (tx) =>
      tx.$queryRaw<
        { admin_set_plan: boolean }[]
      >`SELECT admin_set_plan(${organizationId}::uuid, ${plan}, ${adminEmail})`,
  );
  return rows[0]?.admin_set_plan === true;
}

export async function setOrganizationSuspended(
  organizationId: string,
  suspended: boolean,
  reason: string,
  adminEmail: string,
): Promise<boolean> {
  const rows = await withSystem(
    (tx) =>
      tx.$queryRaw<{ admin_set_suspended: boolean }[]>`
      SELECT admin_set_suspended(${organizationId}::uuid, ${suspended}, ${reason}, ${adminEmail})`,
  );
  return rows[0]?.admin_set_suspended === true;
}

export type AuditRow = Awaited<ReturnType<typeof listPlatformAudit>>[number];

/** The platform log, searched, filtered and paged in memory (the function returns the latest few hundred). */
export async function listAuditPage(params: TableParams): Promise<Page<AuditRow>> {
  const needle = params.q.trim().toLowerCase();
  let rows = await listPlatformAudit(500);
  if (params.filters.action) rows = rows.filter((r) => r.action === params.filters.action);
  if (needle) {
    rows = rows.filter(
      (r) =>
        r.adminEmail.toLowerCase().includes(needle) ||
        (r.organizationName ?? "").toLowerCase().includes(needle) ||
        String(r.data.reason ?? "")
          .toLowerCase()
          .includes(needle),
    );
  }
  const sign = params.dir === "asc" ? 1 : -1;
  rows.sort((a, b) => sign * (a.createdAt.getTime() - b.createdAt.getTime()));
  return paginate(rows, params.page, params.pageSize);
}

/**
 * Organizations an admin may want to look at: the suspended ones, and the quiet ones (older than two weeks and no ballot
 * this month), which are the ones that signed up and never started.
 */
export async function listAttention(): Promise<{ suspended: AdminOrganization[]; quiet: AdminOrganization[] }> {
  const all = await loadOrganizations();
  const twoWeeks = Date.now() - 14 * 24 * 3_600_000;
  return {
    suspended: all.filter((b) => b.suspendedAt),
    quiet: all
      .filter((b) => !b.suspendedAt && b.createdAt.getTime() < twoWeeks && b.ballotsThisMonth === 0)
      .slice(0, 8),
  };
}

/** A period for the journey pages: the last 7, 30 or 90 days, or all time (null). */
export type JourneyDays = 7 | 30 | 90 | null;

export interface OrganizerStep {
  step: "created" | "built" | "opened" | "voted" | "finalized" | "paid";
  organizations: number;
}

/** Of the organizations created in the period, how many reached each step (each step includes the ones before). */
export async function getOrganizerFunnel(days: JourneyDays): Promise<OrganizerStep[]> {
  return withSystem(
    (tx) => tx.$queryRaw<OrganizerStep[]>`SELECT step, organizations FROM admin_organizer_funnel(${days}::integer)`,
  );
}

/** People who signed up in the period, and how many of them belong to an organization. */
export async function getSignupFunnel(days: JourneyDays): Promise<{ signedUp: number; joined: number }> {
  const rows = await withSystem(
    (tx) => tx.$queryRaw<{ signed_up: number; joined: number }[]>`SELECT * FROM admin_signup_funnel(${days}::integer)`,
  );
  return { signedUp: rows[0]?.signed_up ?? 0, joined: rows[0]?.joined ?? 0 };
}

export interface VoterFunnelRow {
  eventId: string | null;
  eventName: string | null;
  organizationName: string | null;
  pageViews: number;
  ballotViews: number;
  ballots: number;
}

/** The voter journey in the period: the platform total first, then the events with the most page views. */
export async function getVoterFunnel(
  days: JourneyDays,
  limit = 10,
): Promise<{ total: VoterFunnelRow; events: VoterFunnelRow[] }> {
  const rows = await withSystem(
    (tx) =>
      tx.$queryRaw<
        {
          event_id: string | null;
          event_name: string | null;
          organization_name: string | null;
          page_views: number;
          ballot_views: number;
          ballots: number;
        }[]
      >`SELECT * FROM admin_voter_funnel(${days}::integer, ${limit}::integer)`,
  );
  const mapped = rows.map((r) => ({
    eventId: r.event_id,
    eventName: r.event_name,
    organizationName: r.organization_name,
    pageViews: r.page_views,
    ballotViews: r.ballot_views,
    ballots: r.ballots,
  }));
  const empty = { eventId: null, eventName: null, organizationName: null, pageViews: 0, ballotViews: 0, ballots: 0 };
  return { total: mapped.find((r) => r.eventId === null) ?? empty, events: mapped.filter((r) => r.eventId !== null) };
}

/** New organizations, new people and ballots per day, oldest first. */
export async function getDailyGrowth(
  days: number,
): Promise<{ day: string; organizations: number; users: number; ballots: number }[]> {
  const rows = await withSystem(
    (tx) =>
      tx.$queryRaw<{ day: Date; organizations: number; users: number; ballots: number }[]>`
      SELECT * FROM admin_daily_growth(${days}::integer)`,
  );
  return rows.map((r) => ({ ...r, day: r.day.toISOString().slice(0, 10) }));
}

/** Organizations that received a ballot in the last `days` days, and in the same number of days before that. */
export async function getActiveOrganizations(days: number): Promise<{ current: number; previous: number }> {
  const rows = await withSystem(
    (tx) =>
      tx.$queryRaw<{ current_period: number; previous_period: number }[]>`
      SELECT * FROM admin_active_organizations(${days}::integer)`,
  );
  return { current: rows[0]?.current_period ?? 0, previous: rows[0]?.previous_period ?? 0 };
}
