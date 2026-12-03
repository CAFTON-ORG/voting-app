// @vitest-environment jsdom
import { screen } from "@testing-library/react";

import { renderInShell } from "../../../test/render-in-shell";
import { beforeEach, describe, expect, it, vi } from "vitest";

const navigation = vi.hoisted(() => ({ pathname: "/dashboard" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname }));

import { NavLinks } from "./nav-links";

beforeEach(() => {
  navigation.pathname = "/dashboard";
});

describe("NavLinks", () => {
  it("is a labelled landmark and marks the current page", () => {
    renderInShell(<NavLinks />);

    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
  });

  it("does not mark other routes as current", () => {
    navigation.pathname = "/somewhere-else";
    renderInShell(<NavLinks />);

    expect(screen.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
  });

  it("keeps an accessible name when collapsed to icons", () => {
    renderInShell(<NavLinks collapsed />);

    // Text is visually hidden but still present for screen readers.
    expect(screen.getByRole("link", { name: "Dashboard" })).toBeInTheDocument();
  });

  it("groups links under headings", () => {
    renderInShell(<NavLinks />);
    expect(screen.getByRole("group", { name: "Run" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Website" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Events" })).toBeInTheDocument();
    // The pages about the account itself are in the account menu, not in this list.
    expect(screen.queryByRole("link", { name: "Members" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Settings" })).not.toBeInTheDocument();
  });

  it("shows each role only the pages it may open", () => {
    renderInShell(<NavLinks />, { role: "auditor", permissions: ["events:read", "reports:read"] });
    expect(screen.getByRole("link", { name: "Reports" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Voters" })).not.toBeInTheDocument(); // needs voters:read
  });

  it("hides pages and whole groups the role has no permission for", () => {
    renderInShell(<NavLinks />, { role: "auditor", permissions: [] });
    expect(screen.queryByRole("link", { name: "Events" })).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Run" })).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Website" })).not.toBeInTheDocument();
  });

  it("shows how many events are open, readable by screen readers", () => {
    renderInShell(<NavLinks />, { counts: { openEvents: 3 } });
    expect(screen.getByRole("link", { name: /Events.*3 open/ })).toBeInTheDocument();
  });

  it("shows no count when nothing is open", () => {
    renderInShell(<NavLinks />);
    expect(screen.getByRole("link", { name: "Events" })).toBeInTheDocument();
  });
});
