import "server-only";

import type { PhotoType } from "@/lib/images";
import { MEDIA_BUCKET } from "@/lib/storage";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

import { removeLocalMedia, saveLocalMedia } from "./local-media";

/** Where a choice photo goes: the media bucket, or the local folder when developing without one. */
export async function photoStore(): Promise<{
  save: (path: string, bytes: Uint8Array, type: PhotoType) => Promise<boolean>;
  remove: (path: string) => Promise<void>;
}> {
  if (!isSupabaseConfigured) return { save: saveLocalMedia, remove: removeLocalMedia };
  // The signed-in person's own client, so the bucket's policies decide what they may write.
  const supabase = await createClient();
  return {
    save: async (path, bytes, type) => {
      const { error } = await supabase.storage
        .from(MEDIA_BUCKET)
        .upload(path, bytes, { contentType: type, cacheControl: "31536000", upsert: false });
      return !error;
    },
    remove: async (path) => {
      await supabase.storage.from(MEDIA_BUCKET).remove([path]);
    },
  };
}
