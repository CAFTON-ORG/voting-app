"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Building2 } from "lucide-react";

import { IconTile } from "@/components/shared/icon-tile";
import { publicSitePath } from "@/lib/public-url";

import { selectOrganizationAction } from "../actions/organizations";
import type { OrganizationView } from "../types/core";

/** Shown when a person belongs to several organizations and has not picked one yet. */
export function OrganizationPicker({ organizations }: { organizations: OrganizationView[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function choose(id: string) {
    startTransition(async () => {
      const result = await selectOrganizationAction(id);
      if (result.ok) router.replace("/dashboard");
    });
  }

  return (
    <ul className="grid gap-2">
      {organizations.map((org) => (
        <li key={org.id}>
          <button
            type="button"
            disabled={pending}
            onClick={() => choose(org.id)}
            className="hover:bg-muted/50 focus-visible:ring-ring flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
          >
            <IconTile icon={Building2} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{org.name}</span>
              <span className="text-muted-foreground block truncate text-xs">{publicSitePath(org.slug)}</span>
            </span>
            <ChevronRight className="text-muted-foreground size-4" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}
