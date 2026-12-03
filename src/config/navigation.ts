import { NAV_ICONS, type NavIcon } from "@/components/shared/nav-icons";

import type { Permission } from "@/features/tenancy/rules/permissions";

/** A page in the sidebar. */
export type NavLeaf = {
  href: string;
  label: string;
  icon: NavIcon;
  /** Hidden from members whose role lacks it. Omit for pages every member may open. */
  permission?: Permission;
  /** Shown only to the Cafton platform team, whatever their role in this organization. */
  platformOnly?: boolean;
  /** Other paths this page also covers, so the menu keeps it lit (a page made of several screens). */
  alsoActiveOn?: string[];
  /** Extra words the command palette matches on. */
  keywords?: string[];
  /** A count shown beside the label when it is above zero. */
  badge?: "openEvents";
};

export type NavGroup = {
  /** A small heading over the group. Empty for the group at the top, which has none. */
  label: string;
  /** `menu`: not in the sidebar list but in the account menu at its foot (account, plan, members, activity). */
  placement?: "menu";
  items: NavLeaf[];
};

/**
 * The dashboard's navigation: the sidebar, the mobile drawer, the breadcrumbs and the command
 * palette all read this one list, and each hides what the signed-in role may not open. Add a page
 * here and it shows up everywhere.
 */
const allItemGroups: NavGroup[] = [
  {
    label: "",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: NAV_ICONS.dashboard, keywords: ["home", "overview", "today"] },
    ],
  },
  {
    // What happens day to day.
    label: "Run",
    items: [
      {
        href: "/events",
        label: "Events",
        icon: NAV_ICONS.events,
        permission: "events:read",
        badge: "openEvents",
        keywords: ["election", "poll", "voting", "contest", "award", "pageant", "resolution", "ballot", "nominees"],
      },
      {
        href: "/voters",
        label: "Voters",
        icon: NAV_ICONS.voters,
        permission: "voters:read",
        keywords: ["voter list", "members", "students", "codes", "eligibility", "email"],
      },
      {
        href: "/reports",
        label: "Reports",
        icon: NAV_ICONS.reports,
        permission: "reports:read",
        keywords: ["results", "turnout", "export", "csv", "statistics", "winners"],
      },
    ],
  },
  {
    // What voters and the public see.
    label: "Website",
    items: [
      {
        href: "/website",
        label: "Website",
        icon: NAV_ICONS.online,
        permission: "site:write",
        keywords: ["website", "site", "brand", "logo", "about", "contact", "color", "colour", "public", "share"],
      },
    ],
  },
  {
    // Who runs this organization, and the account itself.
    label: "Account",
    items: [
      {
        href: "/team",
        label: "Members",
        icon: NAV_ICONS.members,
        keywords: ["team", "officers", "people", "roles", "invite", "users", "access"],
      },
      {
        href: "/settings",
        label: "Settings",
        icon: NAV_ICONS.settings,
        keywords: ["organization", "name", "logo", "security", "two-step"],
      },
      {
        href: "/plans",
        label: "Plans",
        icon: NAV_ICONS.plans,
        keywords: ["upgrade", "pro", "starter", "limits", "features", "pricing"],
      },
      {
        href: "/activity",
        label: "Activity",
        icon: NAV_ICONS.activity,
        permission: "audit:read",
        keywords: ["log", "audit", "history", "changes"],
      },
    ],
  },
  {
    label: "Platform",
    items: [
      {
        href: "/admin",
        label: "Admin",
        icon: NAV_ICONS.admin,
        platformOnly: true,
        keywords: ["platform", "organizations", "users", "plans", "suspend"],
      },
    ],
  },
];

/**
 * How the pages are grouped for a person looking for one. The sidebar holds what is used every day; the pages about
 * the account itself (members, settings, plan, activity, the platform's admin) are in the account menu at the foot of
 * the sidebar, where people look for them. Every page is listed exactly once (a test checks it).
 */
const LAYOUT: { label: string; hrefs: string[]; placement?: "menu" }[] = [
  { label: "", hrefs: ["/dashboard"] },
  { label: "Run", hrefs: ["/events", "/voters", "/reports"] },
  { label: "Website", hrefs: ["/website"] },
  { label: "Account", hrefs: ["/team", "/settings", "/plans", "/activity"], placement: "menu" },
  { label: "Platform", hrefs: ["/admin"], placement: "menu" },
];

const byHref = new Map(allItemGroups.flatMap((g) => g.items).map((item) => [item.href, item]));

export const navGroups: NavGroup[] = LAYOUT.map(({ label, hrefs, placement }) => ({
  label,
  ...(placement ? { placement } : {}),
  items: hrefs.map((href) => byHref.get(href)).filter((item): item is NavLeaf => Boolean(item)),
}));

/** The groups a role may see, with empty groups dropped. */
export function visibleNavGroups(permissions: readonly Permission[], platformAdmin = false): NavGroup[] {
  return navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => (!item.permission || permissions.includes(item.permission)) && (!item.platformOnly || platformAdmin),
      ),
    }))
    .filter((group) => group.items.length > 0);
}

export const navItems = navGroups.flatMap((group) => group.items);

/** Labels for breadcrumb segments that are not a nav item of their own. */
export const segmentLabels: Record<string, string> = {
  new: "New",
  ballot: "Ballot",
  page: "Voting page",
  results: "Results",
  voters: "Voters",
  nominations: "Nominations",
  settings: "Settings",
};

export function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Whether a menu item is the page being looked at, counting the other screens it covers. */
export function isActiveLeaf(pathname: string, item: Pick<NavLeaf, "href" | "alsoActiveOn">) {
  return isActivePath(pathname, item.href) || (item.alsoActiveOn ?? []).some((href) => isActivePath(pathname, href));
}
