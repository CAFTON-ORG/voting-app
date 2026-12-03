import { siteConfig } from "@/config/site";

/**
 * Every public address the app shows, copies or prints comes from here, so moving to a subdomain per organization
 * later changes them all at once.
 */
export const publicSitePath = (organizationSlug: string) => `/${organizationSlug}`;
export const publicEventPath = (eventSlug: string) => `/vote/${eventSlug}`;

export const publicSiteUrl = publicSitePath;
export const publicEventUrl = (eventSlug: string) => `${siteConfig.url}${publicEventPath(eventSlug)}`;
