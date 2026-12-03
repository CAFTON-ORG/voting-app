"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { ArrowLeftRight, ChevronsUpDown, ExternalLink, LogOut, Monitor, Moon, Sun } from "lucide-react";

import { UserAvatar } from "@/components/shared/user-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { visibleNavGroups } from "@/config/navigation";
import { PlanBadge } from "@/features/plans/components/plan-badge";
import { signOutAction } from "@/features/session/actions/session";
import { cn } from "@/lib/utils";
import { publicSiteUrl } from "@/lib/public-url";

import { useShell } from "./shell-context";

/**
 * The signed-in person at the foot of the sidebar, and the menu it opens. The pages about the account itself live here
 * (members, settings, plan, activity, and the platform's admin for the team that runs it), then how the dashboard looks, the
 * public website, switching organization, and sign out: the same arrangement most products use for "your account".
 */
export function SidebarUserMenu({ collapsed }: { collapsed?: boolean }) {
  const {
    userName,
    userEmail,
    userAvatarUrl,
    organizationName,
    organizationSlug,
    role,
    plan,
    permissions,
    platformAdmin,
  } = useShell();
  const { theme = "system", setTheme } = useTheme();
  const [, startTransition] = useTransition();
  const accountPages = visibleNavGroups(permissions, platformAdmin)
    .filter((g) => g.placement === "menu")
    .flatMap((g) => g.items);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            // Expanded, the button's own text is its name; only the icon-only collapsed button needs one.
            aria-label={collapsed ? `Account menu for ${userName}` : undefined}
            className={cn(
              "hover:bg-sidebar-accent/60 focus-visible:ring-sidebar-ring flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none",
              collapsed && "mx-auto size-11 justify-center p-0",
            )}
          >
            <UserAvatar name={userName} email={userEmail} src={userAvatarUrl} className="shrink-0" />
            {!collapsed && (
              <>
                {/* The plan sits by the name, so a long organization name has the whole line, and two of them. */}
                <div className="grid min-w-0 flex-1 gap-0.5">
                  <p className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate text-sm font-medium">{userName}</span>
                    <PlanBadge plan={plan} onSidebar />
                  </p>
                  <p
                    className="text-sidebar-foreground/65 line-clamp-2 text-xs leading-snug break-words"
                    title={organizationName}
                  >
                    {organizationName}
                  </p>
                </div>
                <ChevronsUpDown className="text-sidebar-foreground/60 size-4 shrink-0" aria-hidden="true" />
              </>
            )}
          </button>
        }
      />
      {/* Fixed width: the content otherwise sizes itself to the (possibly icon-only) trigger. */}
      <DropdownMenuContent align="start" side={collapsed ? "right" : "top"} sideOffset={8} className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="grid gap-0.5 py-2">
            <span className="truncate text-sm font-medium">{userName}</span>
            <span className="text-muted-foreground truncate text-xs font-normal">{userEmail}</span>
            <span className="text-muted-foreground flex items-center gap-1.5 text-xs font-normal">
              <span>
                <span className="capitalize">{role}</span> at {organizationName}
              </span>
              <PlanBadge plan={plan} />
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuGroup>
          {accountPages.map((page) => (
            <DropdownMenuItem
              key={page.href}
              render={
                <Link href={page.href} className="flex items-center gap-2">
                  <page.icon className="size-4" aria-hidden="true" /> {page.label}
                </Link>
              }
            />
          ))}
        </DropdownMenuGroup>
        <DropdownMenuGroup>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <Sun className="size-4" /> Appearance
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuRadioGroup value={theme} onValueChange={(next) => setTheme(next)}>
                <DropdownMenuRadioItem value="light">
                  <Sun className="size-4" /> Light
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="dark">
                  <Moon className="size-4" /> Dark
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="system">
                  <Monitor className="size-4" /> Same as my device
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuItem
            render={
              <a
                href={publicSiteUrl(organizationSlug)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2"
              >
                <ExternalLink className="size-4" /> View website
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            }
          />
          <DropdownMenuItem
            render={
              <Link href="/select-organization" className="flex items-center gap-2">
                <ArrowLeftRight className="size-4" /> Switch organization
              </Link>
            }
          />
        </DropdownMenuGroup>
        {/* The one place a rule stays: signing out is set apart so it is never pressed by mistake. */}
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={() => startTransition(() => signOutAction())} variant="destructive">
            <LogOut className="size-4" /> Sign out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
