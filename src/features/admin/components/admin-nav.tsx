"use client";

import { usePathname } from "next/navigation";
import { Activity, Building2, Filter, LayoutDashboard, Users } from "lucide-react";

import { SegmentedNav } from "@/components/shared/segmented-nav";

/** The platform admin's sections. A client component only because it reads the current path. */
export function AdminNav() {
  const path = usePathname();
  const items = [
    { href: "/admin", label: "Overview", icon: LayoutDashboard, active: path === "/admin" },
    {
      href: "/admin/organizations",
      label: "Organizations",
      icon: Building2,
      active: path.startsWith("/admin/organizations"),
    },
    { href: "/admin/users", label: "Users", icon: Users, active: path.startsWith("/admin/users") },
    { href: "/admin/journeys", label: "Journeys", icon: Filter, active: path.startsWith("/admin/journeys") },
    { href: "/admin/activity", label: "Activity", icon: Activity, active: path.startsWith("/admin/activity") },
  ];
  return (
    <div className="mb-6">
      <SegmentedNav label="Platform admin" items={items} />
    </div>
  );
}
