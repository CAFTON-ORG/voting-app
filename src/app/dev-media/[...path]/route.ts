import { NextResponse } from "next/server";

import { readLocalMedia } from "@/server/local-media";

/** Serves locally stored photos during development. Anywhere else it answers "not found". */
export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const file = await readLocalMedia((await params).path.join("/"));
  if (!file) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(new Uint8Array(file.bytes), {
    headers: { "Content-Type": file.type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}
