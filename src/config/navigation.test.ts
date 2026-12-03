import { describe, expect, it } from "vitest";

import { navGroups, navItems, visibleNavGroups } from "./navigation";

describe("navigation layout", () => {
  it("lists every page exactly once", () => {
    const hrefs = navItems.map((i) => i.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    // Every page the app has a nav entry for is placed in a group (none is dropped by the layout).
    expect([...hrefs].sort()).toEqual([
      "/activity",
      "/admin",
      "/dashboard",
      "/events",
      "/plans",
      "/reports",
      "/settings",
      "/team",
      "/voters",
      "/website",
    ]);
  });

  it("keeps the account's own pages in the menu, and the sidebar to what is used every day", () => {
    const sidebar = navGroups.filter((g) => g.placement !== "menu").flatMap((g) => g.items.map((i) => i.href));
    const menu = navGroups.filter((g) => g.placement === "menu").flatMap((g) => g.items.map((i) => i.href));
    expect(menu.sort()).toEqual(["/activity", "/admin", "/plans", "/settings", "/team"]);
    expect(sidebar).toHaveLength(5);
  });

  it("hides a group when the role may open nothing in it, and the platform admin page from everyone else", () => {
    const none = visibleNavGroups([], false);
    expect(none.some((g) => g.label === "Run")).toBe(false);
    expect(visibleNavGroups(["events:read"], false).some((g) => g.items.some((i) => i.href === "/admin"))).toBe(false);
    expect(visibleNavGroups([], true).some((g) => g.items.some((i) => i.href === "/admin"))).toBe(true);
  });
});
