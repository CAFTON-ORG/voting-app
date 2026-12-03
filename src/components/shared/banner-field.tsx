"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";

import { notify, type ActionResult } from "@/components/shared/form-feedback";
import { PhotoUpload } from "@/components/shared/photo-upload";
import { Button } from "@/components/ui/button";
import { publicMediaUrl } from "@/lib/storage";

/** A wide photo across the top of a public page. It saves as soon as it is picked. */
export function BannerField({
  label,
  path,
  hint,
  upload,
  remove,
}: {
  label: string;
  path: string;
  hint: string;
  upload: (data: FormData) => Promise<ActionResult>;
  remove: () => Promise<ActionResult>;
}) {
  const [pending, startTransition] = useTransition();
  const [broken, setBroken] = useState("");
  const photo = publicMediaUrl(path);
  return (
    <div className="grid gap-2">
      <p className="text-sm font-medium">{label}</p>
      {photo && broken !== photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photo}
          alt={`The current ${label.toLowerCase()}`}
          onError={() => setBroken(photo)}
          className="shadow-card aspect-[16/7] w-full rounded-xl object-cover"
        />
      )}
      <div className="flex flex-wrap items-center gap-2">
        <PhotoUpload
          label={path ? "Replace photo" : "Add a photo"}
          maxEdge={1600}
          crop="wide"
          disabled={pending}
          onUpload={async (file) => {
            const data = new FormData();
            data.set("photo", file);
            notify(await upload(data));
          }}
        />
        {path && (
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => startTransition(async () => notify(await remove()))}
          >
            <Trash2 aria-hidden="true" /> Remove
          </Button>
        )}
      </div>
      <p className="text-muted-foreground text-xs">{hint}</p>
    </div>
  );
}
