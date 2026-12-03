import type { SVGProps } from "react";

/** The Cafton mark. Replace this path (and `app/favicon.ico`, `app/apple-icon.png`,
 * `public/icon-*.png`) to use a different brand. Single-color, so it follows the
 * text color (`currentColor`) in light and dark themes. */
export const LOGO_PATH_D =
  "M22.5958 21.4575L12.1834 27.5428L12.1835 27.5487L0.181268 34.571L0.0366773 7.15345L12.1123 14.0489L12.1123 14.0547L22.5883 20.0298L23.8264 20.7372L22.5958 21.4575ZM0.682804 8.19498L12.0305 20.5787L0.816368 33.5218L22.5921 20.7437L0.682804 8.19498ZM23.8293 20.7372L22.5883 20.0298L12.1123 14.0489L12.0388 0.125217L35.8549 13.7088L23.8293 20.7372ZM12.2569 41.4723L12.1835 27.5487L22.5958 21.4575L23.8293 20.7372L35.9284 27.6383L12.2569 41.4723Z";

export const LOGO_VIEWBOX = { width: 36, height: 42 };

export function Logo({ size = 24, ...props }: SVGProps<SVGSVGElement> & { size?: number }) {
  // Keep the artwork's 36:42 proportions; `size` is the height.
  const width = Math.round((size * LOGO_VIEWBOX.width) / LOGO_VIEWBOX.height);
  return (
    <svg
      width={width}
      height={size}
      viewBox={`0 0 ${LOGO_VIEWBOX.width} ${LOGO_VIEWBOX.height}`}
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path d={LOGO_PATH_D} fill="currentColor" />
    </svg>
  );
}
