import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getPublicSite } from "@/features/org-site/repository/site";
import { SiteView } from "@/features/org-site/components/site-view";
import { contactOf } from "@/features/org-site/rules/site";
import { PublicShell } from "@/features/public-voting/components/public-shell";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getPublicSite((await params).slug);
  return data
    ? { title: { absolute: data.name }, description: data.site.about.slice(0, 160) || `Votes run by ${data.name}.` }
    : { title: "Not found" };
}

export default async function OrganizationSitePage({ params }: Props) {
  const data = await getPublicSite((await params).slug);
  if (!data) notFound();
  return (
    <PublicShell organization={{ ...data, contact: contactOf(data.site) }} theme={data.site.theme} siteHome>
      <SiteView data={data} />
    </PublicShell>
  );
}
