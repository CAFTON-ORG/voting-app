import { cn } from "@/lib/utils";

/**
 * The light a footer is lit by (the fine grid shows on a dark footer only): a soft pool of light from the top, a bright hairline along its edge, and the
 * name set very large and faint at the bottom, cut by the edge of the page. The footer must be a size container (`@container`). Decorative only, behind the footer's
 * content, which sits above it (`relative`). `tint` colors the light, an organization's own theme on its pages.
 */
export function FooterLight({
  name,
  tint = "currentColor",
  className,
}: {
  name?: string;
  tint?: string;
  className?: string;
}) {
  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <div
        // Softer on a light footer, where a dark theme color would read as a shadow.
        className="absolute inset-x-0 top-0 h-[28rem] opacity-60 dark:opacity-100"
        style={{
          background: `radial-gradient(60% 100% at 50% 0%, color-mix(in oklch, ${tint} 22%, transparent), transparent 70%)`,
        }}
      />
      <div
        className="absolute inset-x-0 top-0 h-px"
        style={{
          background: `linear-gradient(90deg, transparent, color-mix(in oklch, ${tint} 60%, transparent), transparent)`,
        }}
      />
      <div className="absolute inset-0 [background-image:linear-gradient(to_right,color-mix(in_oklch,currentColor_6%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_oklch,currentColor_6%,transparent)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_70%_90%_at_30%_0%,black,transparent_75%)] [background-size:4rem_4rem] opacity-0 dark:opacity-100" />
      {name && (
        <p className="absolute inset-x-0 -bottom-[0.22em] text-center text-[clamp(3rem,16cqw,13rem)] leading-none font-semibold tracking-[-0.06em] whitespace-nowrap text-current opacity-[0.045] select-none">
          {name}
        </p>
      )}
    </div>
  );
}
