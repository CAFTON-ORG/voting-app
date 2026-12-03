import { cn } from "@/lib/utils";

/**
 * Progress with no known end: a bar that slides while something loads. It replaces spinners everywhere, because a
 * moving bar reads as "working on it" without the dizzy loop, and a screen that shows its own shape (skeletons)
 * feels faster than a wheel. Respects reduced motion by showing a still, half-filled bar.
 */
export function IndeterminateBar({ className, label = "Loading" }: { className?: string; label?: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-busy="true"
      className={cn("bg-muted relative h-1 w-44 overflow-hidden rounded-full", className)}
    >
      <span className="bg-primary absolute inset-y-0 w-1/3 animate-[indeterminate_1.3s_ease-in-out_infinite] rounded-full motion-reduce:left-1/3 motion-reduce:animate-none" />
    </div>
  );
}
