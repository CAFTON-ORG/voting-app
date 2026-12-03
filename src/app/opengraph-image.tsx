import { ImageResponse } from "next/og";
import { LOGO_PATH_D, LOGO_VIEWBOX } from "@/components/shared/logo";
import { siteConfig } from "@/config/site";

// The link-preview image for the whole site (Open Graph + Twitter), generated at
// build time from `siteConfig` and the logo path, so a rebrand updates it. Replace
// with a designed PNG at `app/opengraph-image.png` when you have one.
export const alt = siteConfig.name;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  const logoHeight = 72;
  const logoWidth = Math.round((logoHeight * LOGO_VIEWBOX.width) / LOGO_VIEWBOX.height);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 96,
        background: "#0a0a0a",
        color: "#f4fbfb",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
        <svg width={logoWidth} height={logoHeight} viewBox={`0 0 ${LOGO_VIEWBOX.width} ${LOGO_VIEWBOX.height}`}>
          <path d={LOGO_PATH_D} fill="#f4fbfb" />
        </svg>
        <div style={{ fontSize: 56, fontWeight: 700 }}>{siteConfig.name}</div>
      </div>
      <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.1, marginTop: 48, maxWidth: 900 }}>
        {siteConfig.description}
      </div>
    </div>,
    size,
  );
}
