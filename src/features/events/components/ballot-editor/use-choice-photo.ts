"use client";

import { useCallback, useState, type DragEvent } from "react";

import { notify } from "@/components/shared/form-feedback";
import { PHOTO_MAX_BYTES } from "@/lib/images";
import { shrinkImage } from "@/lib/shrink-image";

/** A choice's photo is cut to the card's shape and shrunk in the browser before it is sent. */
export async function preparePhoto(file: File): Promise<FormData> {
  const data = new FormData();
  data.set("photo", await shrinkImage(file, 1000, PHOTO_MAX_BYTES, "portrait"));
  return data;
}

/** "maria_santos-final.JPG" → "maria santos final", a starting name for a choice made from a picture. */
export const nameFromFile = (fileName: string) =>
  fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160) || "New choice";

const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes("Files");

/**
 * Makes an element take picture files dragged from the computer. `over` is true while they hover, for the highlight.
 * Dragging the editor's own cards is not a file drag, so the two never get in each other's way.
 */
export function usePhotoDrop(onFiles: ((files: File[]) => void) | null) {
  const [over, setOver] = useState(false);
  if (!onFiles) return { over: false, drop: {} };
  return {
    over,
    drop: {
      onDragOver: (event: DragEvent) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        event.stopPropagation();
        setOver(true);
      },
      onDragLeave: (event: DragEvent) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
      },
      onDrop: (event: DragEvent) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        event.stopPropagation();
        setOver(false);
        const images = [...event.dataTransfer.files].filter((file) => file.type.startsWith("image/"));
        if (images.length === 0) notify({ error: "Drop picture files: PNG, JPEG or WebP." });
        else onFiles(images);
      },
    },
  };
}

/** Runs one upload at a time for whatever holds it, with a busy flag and a toast for what went wrong. */
export function useBusy() {
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (work: () => Promise<{ error?: string; message?: string } | void>) => {
    setBusy(true);
    try {
      const result = await work();
      if (result) notify(result);
    } catch (error) {
      notify({ error: error instanceof Error ? error.message : "That photo could not be uploaded." });
    } finally {
      setBusy(false);
    }
  }, []);
  return [busy, run] as const;
}
