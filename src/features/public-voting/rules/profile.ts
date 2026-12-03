import type { OptionView } from "@/features/events/types/core";

/**
 * Whether there is more to read about a choice than its card shows. It lives here, not beside the profile panel,
 * because server pages ask it too and cannot call into a client module.
 */
export const hasProfile = (option: Pick<OptionView, "description" | "imagePath">) =>
  Boolean(option.description || option.imagePath);
