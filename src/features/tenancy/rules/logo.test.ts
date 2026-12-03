import { describe, expect, it } from "vitest";

import { checkLogo, LOGO_MAX_BYTES } from "./logo";

const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0];

describe("checkLogo", () => {
  it("accepts PNG, JPEG and WebP by their contents", () => {
    expect(checkLogo(new Uint8Array(png))).toEqual({ ok: true, type: "image/png" });
    expect(checkLogo(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toEqual({ ok: true, type: "image/jpeg" });
    const webp = [0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50];
    expect(checkLogo(new Uint8Array(webp))).toEqual({ ok: true, type: "image/webp" });
  });

  it("refuses SVG, text and empty files", () => {
    const svg = new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'></svg>");
    expect(checkLogo(svg).ok).toBe(false);
    expect(checkLogo(new Uint8Array(0)).ok).toBe(false);
  });

  it("refuses files over the limit", () => {
    const big = new Uint8Array(LOGO_MAX_BYTES + 1);
    big.set(png);
    expect(checkLogo(big).ok).toBe(false);
  });
});
