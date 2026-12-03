"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { LogOut, Moon, Search, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { visibleNavGroups, type NavLeaf } from "@/config/navigation";
import { signOutAction } from "@/features/session/actions/session";

import { useShell } from "./shell-context";

/** Pages whose label or keywords contain the query; all pages for an empty query. */
export function searchPages(pages: readonly NavLeaf[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return pages;
  return pages.filter(({ label, keywords = [] }) =>
    [label, ...keywords].some((word) => word.toLowerCase().includes(needle)),
  );
}

/** ⌘K / Ctrl+K command palette: jump to a page, switch theme or sign out, keyboard only. */
export function CommandPalette() {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const { permissions, platformAdmin } = useShell();
  const allowed = visibleNavGroups(permissions, platformAdmin).flatMap((group) => group.items);
  const pages = searchPages(allowed, query);
  const trimmed = query.trim();

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key?.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((current) => !current);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const close = useCallback((next: boolean) => {
    setOpen(next);
    if (!next) setQuery("");
  }, []);

  const go = (href: string) => {
    close(false);
    router.push(href);
  };

  const showActions = !trimmed || "theme dark light sign out log out".includes(trimmed.toLowerCase());

  return (
    <>
      <Button
        variant="outline"
        className="text-muted-foreground h-9 justify-start gap-2 px-3 font-normal max-sm:w-9 max-sm:justify-center max-sm:px-0 sm:w-56 lg:w-72"
        onClick={() => setOpen(true)}
        aria-keyshortcuts="Control+K Meta+K"
      >
        <Search aria-hidden="true" />
        <span className="max-sm:sr-only">Search</span>
        <kbd className="bg-background text-foreground ml-auto rounded border px-1.5 py-0.5 font-mono text-[0.75rem] max-lg:hidden">
          ⌘K
        </kbd>
      </Button>

      <CommandDialog
        open={open}
        onOpenChange={close}
        title="Search and commands"
        description="Jump to a page or action."
      >
        <Command shouldFilter={false}>
          <CommandInput value={query} onValueChange={setQuery} placeholder="Type a page or command…" />
          <CommandList>
            <CommandEmpty>No results.</CommandEmpty>

            {pages.length > 0 && (
              <CommandGroup heading="Pages">
                {pages.map(({ href, label, icon: Icon }) => (
                  <CommandItem key={href} value={`page-${href}`} onSelect={() => go(href)}>
                    <Icon aria-hidden="true" /> {label}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {showActions && (
              <>
                <CommandSeparator />
                <CommandGroup heading="Actions">
                  <CommandItem
                    value="action-theme"
                    onSelect={() => {
                      setTheme(resolvedTheme === "dark" ? "light" : "dark");
                      close(false);
                    }}
                  >
                    {resolvedTheme === "dark" ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />} Toggle theme
                  </CommandItem>
                  <CommandItem
                    value="action-signout"
                    onSelect={() => {
                      close(false);
                      startTransition(() => signOutAction());
                    }}
                  >
                    <LogOut aria-hidden="true" /> Sign out
                  </CommandItem>
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
