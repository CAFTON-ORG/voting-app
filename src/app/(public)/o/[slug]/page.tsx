import { permanentRedirect } from "next/navigation";

import { publicSitePath } from "@/lib/public-url";

/** Websites moved from /o/<slug> to /<slug>. Links already shared keep working. */
export default async function OldOrganizationAddress({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  permanentRedirect(/^[a-z0-9-]{3,40}$/.test(slug) ? publicSitePath(slug) : "/");
}
