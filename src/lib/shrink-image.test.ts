import { describe, expect, it } from "vitest";

import { cropArea } from "./shrink-image";

describe("photo cropping", () => {
  it("keeps everything when no shape is asked for", () => {
    expect(cropArea(300, 200, "none")).toEqual({ x: 0, y: 0, w: 300, h: 200 });
  });

  it("centres a square", () => {
    expect(cropArea(300, 200, "square")).toEqual({ x: 50, y: 0, w: 200, h: 200 });
  });

  it("cuts a wide picture to 4:5 from the middle", () => {
    expect(cropArea(1000, 500, "portrait")).toEqual({ x: 300, y: 0, w: 400, h: 500 });
  });

  it("keeps more of the top of a tall picture", () => {
    expect(cropArea(400, 900, "portrait")).toEqual({ x: 0, y: 100, w: 400, h: 500 });
  });
});
