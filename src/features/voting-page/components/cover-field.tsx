"use client";

import { BannerField } from "@/components/shared/banner-field";
import { removeCoverAction, uploadCoverAction } from "@/features/events/actions/cover";

/** The voting page's cover photo, which is the banner of the event's pages. */
export function CoverField({ eventId, path }: { eventId: string; path: string }) {
  return (
    <BannerField
      label="Cover photo"
      path={path}
      hint="Optional. Fills the banner of the voting page, the ballot and the event card, with the name over it."
      upload={(data) => uploadCoverAction(eventId, data)}
      remove={() => removeCoverAction(eventId)}
    />
  );
}
