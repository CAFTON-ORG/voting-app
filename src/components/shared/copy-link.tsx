"use client";

import { Check, Copy, ExternalLink } from "lucide-react";
import { useState } from "react";

import { notify } from "@/components/shared/form-feedback";
import { Button } from "@/components/ui/button";

/** A public address with Copy and Open beside it. */
export function CopyLink({ url, label }: { url: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="grid gap-2">
      <code className="bg-muted block truncate rounded-lg border px-3 py-2 text-xs">{url}</code>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              setCopied(true);
            } catch {
              notify({ error: "Your browser blocked copying. Select the address and copy it." });
            }
          }}
        >
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {copied ? "Copied" : "Copy link"}
        </Button>
        <Button
          variant="ghost"
          render={
            <a href={url} target="_blank" rel="noopener noreferrer">
              <ExternalLink aria-hidden="true" /> {label}
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          }
        />
      </div>
    </div>
  );
}
