/** What the browser sends after shrinking a photo. The bucket also refuses anything over 1 MB. */
export const PHOTO_MAX_BYTES = 900 * 1024;

export type PhotoType = "image/png" | "image/jpeg" | "image/webp";
export type PhotoCheck = { ok: true; type: PhotoType } | { ok: false; error: string };

export const PHOTO_EXTENSION = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" } as const;

/**
 * Whether bytes are a photo we will keep. The type comes from the contents, never from the name or what the browser
 * claims. SVG is refused on purpose: it can carry script.
 */
export function checkPhoto(bytes: Uint8Array): PhotoCheck {
  if (bytes.byteLength === 0) return { ok: false, error: "Choose an image file." };
  if (bytes.byteLength > PHOTO_MAX_BYTES)
    return { ok: false, error: `That photo is too large. Use one under ${Math.round(PHOTO_MAX_BYTES / 1024)} KB.` };
  const startsWith = (...sig: number[]) => sig.every((b, i) => bytes[i] === b);
  if (startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { ok: true, type: "image/png" };
  if (startsWith(0xff, 0xd8, 0xff)) return { ok: true, type: "image/jpeg" };
  if (
    startsWith(0x52, 0x49, 0x46, 0x46) &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  )
    return { ok: true, type: "image/webp" };
  return { ok: false, error: "Use a PNG, JPEG or WebP image." };
}
