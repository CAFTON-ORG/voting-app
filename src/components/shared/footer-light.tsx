import { cn } from "@/lib/utils";

/**
 * The light a dark footer is lit by: a soft pool of light from the top, a bright hairline along its edge, and the
 * name set very large and faint at the bottom, cut by the edge of the page. The footer must be a size container (`@container`). Decorative only, behind the footer's
 * content, which sits above it (`relative`). `tint` colors the light, an organization's own theme on its pages.
 */
export function FooterLight({ name, tint = "white", className }: { name?: string; tint?: string; className?: string }) {
  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <div
        className="absolute inset-x-0 top-0 h-[28rem]"
        style={{
          background: `radial-gradient(60% 100% at 50% 0%, color-mix(in oklch, ${tint} 22%, transparent), transparent 70%)`,
        }}
      />
      <div
        className="absolute inset-x-0 top-0 h-px"
        style={{
          background: `linear-gradient(90deg, transparent, color-mix(in oklch, ${tint} 55%, white 20%), transparent)`,
        }}
      />
      <div className="absolute inset-0 [background-image:linear-gradient(to_right,oklch(1_0_0/0.045)_1px,transparent_1px),linear-gradient(to_bottom,oklch(1_0_0/0.045)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_70%_90%_at_30%_0%,black,transparent_75%)] [background-size:4rem_4rem]" />
      {name && (
        <p className="absolute inset-x-0 -bottom-[0.22em] text-center text-[clamp(3rem,16cqw,13rem)] leading-none font-semibold tracking-[-0.06em] whitespace-nowrap text-white/[0.045] select-none">
          {name}
        </p>
      )}
    </div>
  );
}
