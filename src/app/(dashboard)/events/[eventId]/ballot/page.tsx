import { redirect } from "next/navigation";

/** The ballot is built in the full-screen editor; this keeps the shorter address working. */
export default async function BallotPage({ params }: { params: Promise<{ eventId: string }> }) {
  redirect(`/events/${(await params).eventId}/builder`);
}
