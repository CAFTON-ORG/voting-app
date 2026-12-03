// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";

import { renderInShell } from "../../../test/render-in-shell";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const theme = vi.hoisted(() => ({ setTheme: vi.fn() }));
vi.mock("next-themes", () => ({ useTheme: () => ({ resolvedTheme: "light", setTheme: theme.setTheme }) }));

const session = vi.hoisted(() => ({ signOut: vi.fn() }));
vi.mock("@/features/session/actions/session", () => ({ signOutAction: session.signOut }));

import { CommandPalette } from "./command-palette";

// jsdom lacks these; cmdk and the dialog call them.
beforeEach(() => {
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

describe("CommandPalette", () => {
  it("opens with the keyboard shortcut and lists pages and actions (regression: cmdk needs a <Command> root)", async () => {
    const user = userEvent.setup();
    renderInShell(<CommandPalette />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.keyboard("{Control>}k{/Control}");

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("option", { name: /Dashboard/ })).toBeInTheDocument();
    expect(within(dialog).getByRole("option", { name: /Members/ })).toBeInTheDocument();
    expect(within(dialog).getByRole("option", { name: /Toggle theme/ })).toBeInTheDocument();
  });

  it("navigates when a page is chosen", async () => {
    const user = userEvent.setup();
    renderInShell(<CommandPalette />);

    await user.click(screen.getByRole("button", { name: /^Search/ }));
    await user.click(await screen.findByRole("option", { name: /Settings/ }));

    expect(router.push).toHaveBeenCalledWith("/settings");
  });

  it("filters pages as you type", async () => {
    const user = userEvent.setup();
    renderInShell(<CommandPalette />);

    await user.click(screen.getByRole("button", { name: /^Search/ }));
    await user.type(await screen.findByRole("combobox"), "team");

    expect(screen.getByRole("option", { name: /Members/ })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Settings/ })).not.toBeInTheDocument();
  });

  it("switches theme and signs out from the actions group", async () => {
    const user = userEvent.setup();
    renderInShell(<CommandPalette />);

    await user.click(screen.getByRole("button", { name: /^Search/ }));
    await user.click(await screen.findByRole("option", { name: /Toggle theme/ }));
    expect(theme.setTheme).toHaveBeenCalledWith("dark");

    await user.click(screen.getByRole("button", { name: /^Search/ }));
    await user.click(await screen.findByRole("option", { name: /Sign out/ }));
    expect(session.signOut).toHaveBeenCalled();
  });
});
