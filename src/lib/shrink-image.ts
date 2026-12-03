export type CropShape = "none" | "square" | "portrait" | "wide";

const RATIO = { square: 1, portrait: 4 / 5, wide: 16 / 7 } as const;

/** The rectangle of a `width` by `height` picture that a crop shape keeps. Pure, so it is tested. */
export function cropArea(width: number, height: number, crop: CropShape) {
  if (crop === "none") return { x: 0, y: 0, w: width, h: height };
  const ratio = RATIO[crop];
  const w = Math.min(width, height * ratio);
  const h = Math.min(height, width / ratio);
  // A tall picture loses more from the bottom than the top.
  return { x: (width - w) / 2, y: (height - h) * (crop === "portrait" ? 0.25 : 0.5), w, h };
}

/**
 * Shrinks a photo in the browser before it is uploaded, so an owner can pick a 6 MB phone photo and the server only
 * ever receives a web-sized one. Draws the image to a canvas no larger than `maxEdge` on its longest side and keeps
 * lowering the quality (then the size) until it is under `maxBytes`. The server checks the bytes again; this is for
 * the owner's convenience, not a control.
 *
 * With `crop: "square"` the picture is first cut to the largest centred square, which is what a circular logo or avatar
 * needs: whatever shape the owner picked, it fills the circle instead of being squeezed or leaving gaps. With
 * `"portrait"` it is cut to 4:5, the shape of a candidate's card, keeping more of the top, where a face usually is.
 * `"wide"` cuts the band across the top of a voting page.
 */
export async function shrinkImage(
  file: File,
  maxEdge: number,
  maxBytes: number,
  crop: CropShape = "none",
): Promise<File> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("That image could not be read. Try a PNG, JPEG or WebP.");
  }
  // The part of the picture that is kept.
  const source = cropArea(bitmap.width, bitmap.height, crop);

  let edge = maxEdge;
  for (let attempt = 0; attempt < 5; attempt++) {
    const scale = Math.min(1, edge / Math.max(source.w, source.h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(source.w * scale));
    canvas.height = Math.max(1, Math.round(source.h * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser cannot prepare this photo.");
    context.drawImage(bitmap, source.x, source.y, source.w, source.h, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.86, 0.74, 0.62, 0.5]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
      if (blob && blob.size <= maxBytes) {
        bitmap.close();
        return new File([blob], "photo.webp", { type: "image/webp" });
      }
    }
    edge = Math.round(edge * 0.75);
  }
  bitmap.close();
  throw new Error("That photo is too detailed to shrink enough. Try a smaller one.");
}
