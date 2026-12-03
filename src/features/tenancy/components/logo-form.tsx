"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { notify } from "@/components/shared/form-feedback";
import { Button } from "@/components/ui/button";
import { PhotoUpload } from "@/components/shared/photo-upload";
import { getInitials } from "@/lib/format";

import { removeLogoAction, uploadLogoAction } from "../actions/logo";
import { LOGO_MAX_BYTES } from "../rules/logo";

/**
 * Upload, replace or remove the organization logo. It is shown in a circle everywhere (your voting pages, the
 * emails' header), so whatever shape the owner picks is cut to a centred square first, here in the browser, and the preview
 * is the circle they will get. No more squeezed or letterboxed logos.
 */
export function LogoForm({ organizationName, logoUrl }: { organizationName: string; logoUrl: string | null }) {
  const [removing, setRemoving] = useState(false);
  const [removePending, startRemove] = useTransition();

  return (
    <div className="flex flex-wrap items-center gap-5">
      <span className="bg-muted text-muted-foreground flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-full border text-2xl font-semibold">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- the logo served by this app
          <img src={logoUrl} alt={`${organizationName} logo`} className="size-full object-cover" />
        ) : (
          getInitials(organizationName)
        )}
      </span>
      <div className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <PhotoUpload
            label={logoUrl ? "Replace logo" : "Upload logo"}
            crop="square"
            maxEdge={512}
            maxBytes={LOGO_MAX_BYTES}
            onUpload={async (file) => {
              const form = new FormData();
              form.set("logo", file);
              notify(await uploadLogoAction({}, form));
            }}
          />
          {logoUrl && (
            <Button type="button" variant="outline" className="text-destructive" onClick={() => setRemoving(true)}>
              <Trash2 aria-hidden="true" /> Remove
            </Button>
          )}
        </div>
        <p className="text-muted-foreground max-w-sm text-xs">
          PNG, JPEG or WebP. Any shape works: it is cut to a square and shown as a circle on your website and voting
          pages.
        </p>
      </div>
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        title="Remove your logo?"
        description="Your voting pages go back to showing your organization's initials."
        confirmLabel="Remove logo"
        destructive
        pending={removePending}
        onConfirm={() =>
          startRemove(async () => {
            notify(await removeLogoAction());
            setRemoving(false);
          })
        }
      />
    </div>
  );
}
