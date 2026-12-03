"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocalStorageFlag } from "@/hooks/use-local-storage-flag";

type SidebarState = { collapsed: boolean; toggle: () => void };

const SidebarContext = createContext<SidebarState | null>(null);

/**
 * Owns the desktop sidebar's collapsed state so the sidebar and the trigger in the
 * app bar (a different part of the tree) stay in sync. The choice is remembered
 * across visits, and ⌘/Ctrl+B toggles it from anywhere.
 */
export function SidebarProvider({ children, demo = false }: { children: ReactNode; demo?: boolean }) {
  const [stored, setStored] = useLocalStorageFlag("sidebar-collapsed");
  // A sample sidebar on the marketing site keeps its own state: it never reads or writes the real choice, and it leaves
  // the keyboard shortcut to the page it sits on.
  const [local, setLocal] = useState(false);
  const collapsed = demo ? local : stored;
  const setCollapsed = demo ? setLocal : setStored;
  const toggle = useCallback(() => setCollapsed(!collapsed), [collapsed, setCollapsed]);

  useEffect(() => {
    if (demo) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key?.toLowerCase() === "b" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        toggle();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [toggle, demo]);

  const value = useMemo(() => ({ collapsed, toggle }), [collapsed, toggle]);
  return <SidebarContext value={value}>{children}</SidebarContext>;
}

export function useSidebar() {
  const context = useContext(SidebarContext);
  if (!context) throw new Error("useSidebar must be used inside <SidebarProvider>.");
  return context;
}
