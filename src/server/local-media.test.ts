import { afterEach, describe, expect, it, vi } from "vitest";

import { readLocalMedia, removeLocalMedia, saveLocalMedia } from "./local-media";

const path = "00000000-0000-4000-8000-0000000000aa/option-test-photo.png";

afterEach(async () => {
  vi.unstubAllEnvs();
  await removeLocalMedia(path);
});

describe("local media", () => {
  it("keeps a photo while developing without file storage", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    expect(await saveLocalMedia(path, new Uint8Array([1, 2, 3]))).toBe(true);
    expect(await readLocalMedia(path)).toMatchObject({ type: "image/png" });
  });

  it("refuses any address outside its folder", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    for (const bad of ["../package.json", `${path}/../../.env`, "a/b.png", path.replace(".png", ".svg")]) {
      expect(await saveLocalMedia(bad, new Uint8Array([1])), bad).toBe(false);
      expect(await readLocalMedia(bad), bad).toBeNull();
    }
  });

  it("is switched off in production and when file storage is set up", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(await saveLocalMedia(path, new Uint8Array([1]))).toBe(false);
    vi.unstubAllEnvs();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    expect(await saveLocalMedia(path, new Uint8Array([1]))).toBe(false);
  });
});
