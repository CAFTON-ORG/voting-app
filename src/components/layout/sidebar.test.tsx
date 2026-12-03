// @vitest-environment jsdom
import { screen } from "@testing-library/react";

import { renderInShell } from "../../../test/render-in-shell";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));
vi.mock("./sidebar-user-menu", () => ({ SidebarUserMenu: () => <div>user menu</div> }));

import { Sidebar } from "./sidebar";
import { SidebarProvider } from "./sidebar-context";
import { SidebarTrigger } from "./sidebar-trigger";

// The trigger lives in the app bar and the sidebar elsewhere; the provider links them.
function Shell() {
  return (
    <SidebarProvider>
      <SidebarTrigger />
      <Sidebar />
    </SidebarProvider>
  );
}

beforeEach(() => localStorage.clear());

describe("Sidebar + trigger", () => {
  it("starts expanded with group headings", () => {
    renderInShell(<Shell />);

    expect(screen.getByRole("button", { name: "Collapse sidebar" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Run")).toBeInTheDocument();
  });

  it("has no collapse button inside the sidebar itself", () => {
    renderInShell(<Shell />);

    const sidebar = screen.getByRole("complementary");
    expect(sidebar.querySelector('button[aria-label*="sidebar" i]')).toBeNull();
  });

  it("collapses to an icon rail: no headings, labels stay available to screen readers", async () => {
    const user = userEvent.setup();
    renderInShell(<Shell />);

    await user.click(screen.getByRole("button", { name: "Collapse sidebar" }));

    expect(screen.getByRole("button", { name: "Expand sidebar" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Run")).not.toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Run" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Events/ })[0]).toBeInTheDocument();
  });

  it("remembers the choice", async () => {
    const user = userEvent.setup();
    const { unmount } = renderInShell(<Shell />);
    await user.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    unmount();

    renderInShell(<Shell />);
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeInTheDocument();
  });

  it("toggles with Ctrl+B", async () => {
    const user = userEvent.setup();
    renderInShell(<Shell />);

    await user.keyboard("{Control>}b{/Control}");
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeInTheDocument();

    await user.keyboard("{Control>}b{/Control}");
    expect(screen.getByRole("button", { name: "Collapse sidebar" })).toBeInTheDocument();
  });
});
