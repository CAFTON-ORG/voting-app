import "server-only";

import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

/**
 * Photo files on your own computer, for `pnpm dev:local` where there is no file storage service. Never used in
 * production: it needs both a development server and no Supabase.
 */
export const isLocalMediaEnabled = () => process.env.NODE_ENV !== "production" && !process.env.NEXT_PUBLIC_SUPABASE_URL;

const FOLDER = ".local-media";

/** Only the addresses the upload actions make: `<organization>/<name>.<photo type>`. Nothing can step outside. */
const PATH = /^[0-9a-f-]{36}\/[a-z0-9-]{1,120}\.(png|jpg|webp)$/;

const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

const fileOf = (path: string) => (PATH.test(path) ? join(process.cwd(), FOLDER, path) : null);

export async function saveLocalMedia(path: string, bytes: Uint8Array): Promise<boolean> {
  const file = fileOf(path);
  if (!file || !isLocalMediaEnabled()) return false;
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, bytes);
  return true;
}

export async function readLocalMedia(path: string): Promise<{ bytes: Buffer; type: string } | null> {
  const file = fileOf(path);
  if (!file || !isLocalMediaEnabled()) return null;
  try {
    return { bytes: await readFile(file), type: TYPES[path.split(".").pop()!] };
  } catch {
    return null;
  }
}

export async function removeLocalMedia(path: string): Promise<void> {
  const file = fileOf(path);
  if (file && isLocalMediaEnabled()) await rm(file, { force: true });
}
