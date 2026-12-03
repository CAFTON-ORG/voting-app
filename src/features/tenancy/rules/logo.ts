export const LOGO_MAX_BYTES = 256 * 1024;
export type LogoType = "image/png" | "image/jpeg" | "image/webp";

export type LogoCheck = { ok: true; type: LogoType } | { ok: false; error: string };

/**
 * Whether bytes are a logo we will keep. The type comes from the file contents, never from the name or the type
 * the browser claims, because both are chosen by the sender. SVG is refused on purpose: it can carry script.
 */
export function checkLogo(bytes: Uint8Array): LogoCheck {
  if (bytes.byteLength === 0) return { ok: false, error: "Choose an image file." };
  if (bytes.byteLength > LOGO_MAX_BYTES)
    return { ok: false, error: `That image is too large. Use one under ${LOGO_MAX_BYTES / 1024} KB.` };
  const startsWith = (...sig: number[]) => sig.every((b, i) => bytes[i] === b);
  if (startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { ok: true, type: "image/png" };
  if (startsWith(0xff, 0xd8, 0xff)) return { ok: true, type: "image/jpeg" };
  // WebP is a RIFF container: "RIFF" ???? "WEBP".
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
