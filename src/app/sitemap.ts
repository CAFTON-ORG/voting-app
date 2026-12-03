import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { VOTING_TYPES } from "@/config/voting-types";

const PAGES = [
  "",
  "/pricing",
  "/security",
  ...VOTING_TYPES.map((type) => `/voting-types/${type.slug}`),
  "/privacy",
  "/terms",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((path) => ({
    url: `${siteConfig.url}${path}`,
    changeFrequency: path === "" ? "weekly" : "monthly",
    priority: path === "" ? 1 : path === "/privacy" || path === "/terms" ? 0.3 : 0.6,
  }));
}
