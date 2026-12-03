import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/page-header";
import { siteConfig } from "@/config/site";
import { can } from "@/features/tenancy/rules/permissions";
import { SiteEditor } from "@/features/org-site/components/site-editor";
import { getPublicSite, getSiteSettings } from "@/features/org-site/repository/site";
import { getLogoState } from "@/features/tenancy/repository/organizations";
import { requireTenant } from "@/lib/auth/dal";
import { publicSitePath } from "@/lib/public-url";
import { publicMediaUrl } from "@/lib/storage";

export const metadata: Metadata = { title: "Website" };

export default async function WebsitePage() {
  const access = await requireTenant("site:write");
  const { organization } = access;
  const [site, logo, published] = await Promise.all([
    getSiteSettings(access),
    getLogoState(access),
    getPublicSite(organization.slug),
  ]);
  return (
    <>
      <PageHeader title="Website" description="Your organization's public page, where voters find every open vote." />
      <SiteEditor
        url={`${siteConfig.url}${publicSitePath(organization.slug)}`}
        canEditLogo={can(access.role, "organization:manage")}
        organization={{
          name: organization.name,
          slug: organization.slug,
          logoUrl: publicMediaUrl(logo.path, logo.version),
          poweredBy: published?.poweredBy ?? true,
        }}
        data={{
          name: organization.name,
          logoUrl: publicMediaUrl(logo.path, logo.version),
          timeZone: organization.timeZone,
          readAt: published?.readAt ?? 0,
          site,
          events: published?.events ?? [],
        }}
      />
    </>
  );
}
