import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/dashboard", "/events", "/voters", "/reports", "/settings", "/admin"],
    },
    sitemap: `${siteConfig.url}/sitemap.xml`,
  };
}
