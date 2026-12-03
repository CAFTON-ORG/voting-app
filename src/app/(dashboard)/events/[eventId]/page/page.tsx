import { redirect } from "next/navigation";

export default async function VotingPageRedirect({ params }: { params: Promise<{ eventId: string }> }) {
  redirect(`/events/${(await params).eventId}/builder?tab=page`);
}
