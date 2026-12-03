export const MEDIA_BUCKET = "voting-media";

/**
 * The public address of a file in the media bucket, or null when there is nowhere to read it from. Files are only ever
 * read through this address; writes go through the signed-in user (see the logo action) and the bucket policies.
 * In development without Supabase, choice photos are kept in a local folder and served by `/dev-media`.
 */
export function publicMediaUrl(path: string | null | undefined, version?: number | null): string | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!path) return null;
  if (!base) return process.env.NODE_ENV === "development" ? `/dev-media/${path}` : null;
  return `${base.replace(/\/$/, "")}/storage/v1/object/public/${MEDIA_BUCKET}/${path}${version ? `?v=${version}` : ""}`;
}
