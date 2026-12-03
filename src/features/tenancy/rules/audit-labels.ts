/** What an audit action means in plain words, for the activity feed. Unknown actions show as written. */
const LABELS: Record<string, string> = {
  "organization.created": "Organization created",
  "organization.settings_updated": "Settings changed",
  "organization.logo_removed": "Logo removed",
  "organization.logo_updated": "Logo changed",
  "member.invited": "Teammate invited",
  "member.joined": "Teammate joined",
  "member.role_changed": "Teammate role changed",
  "member.removed": "Teammate removed",
  "member.left": "Teammate left",
  "organization.closed": "Organization closed",
  "activity.exported": "Activity log downloaded",
  "invitation.revoked": "Invitation cancelled",
  "event.created": "Event created",
  "event.copied": "Event copied",
  "event.updated": "Event details changed",
  "event.scheduled": "Event scheduled",
  "event.unscheduled": "Schedule removed",
  "event.rescheduled": "Voting times changed",
  "event.opened": "Voting opened",
  "event.paused": "Voting paused",
  "event.resumed": "Voting resumed",
  "event.closed": "Voting closed",
  "event.reopened": "Voting reopened",
  "event.sealed": "Ballots sealed",
  "event.finalized": "Results finalized",
  "event.archived": "Event archived",
  "event.restored": "Event restored",
  "event.deleted": "Event deleted",
  "event.page_updated": "Voting page changed",
  "contest.created": "Question added",
  "contest.updated": "Question changed",
  "contest.removed": "Question removed",
  "option.created": "Choice added",
  "option.updated": "Choice changed",
  "option.removed": "Choice removed",
  "option.withdrawn": "Choice withdrawn",
  "option.restored": "Choice restored",
  "option.image_updated": "Choice photo changed",
  "nomination.opened": "Nominations opened",
  "nomination.closed": "Nominations switched off",
  "nomination.accepted": "Nomination accepted",
  "nomination.declined": "Nomination declined",
  "voters.added": "Voters added",
  "voter.removed": "Voter removed",
  "voter.updated": "Voter corrected",
  "voters.codes_issued": "Access codes issued",
  "voters.messaged": "Voters emailed",
  "voters.exported": "Voter list downloaded",
  "voters.details_erased": "Voter details erased",
  "report.exported": "Report downloaded",
  "plan.changed": "Plan changed",
  "organization.suspended": "Organization suspended",
  "organization.unsuspended": "Organization reinstated",
};

/**
 * History imported from the first voting app (scripts/legacy/import.sql) keeps its own action names under "legacy.",
 * shown in the same plain words with where they came from.
 */
const LEGACY: Record<string, string> = {
  admin_invited: "Teammate invited",
  admin_invitation_accepted: "Teammate joined",
  admin_role_changed: "Teammate role changed",
  admin_removed: "Teammate removed",
  admin_reactivated: "Teammate restored",
  event_created: "Event created",
  event_updated: "Event details changed",
  event_cover_updated: "Cover photo changed",
  event_scheduled: "Event scheduled",
  event_archived: "Event archived",
  event_deleted: "Event deleted",
  voting_opened: "Voting opened",
  voting_auto_closed: "Voting closed on time",
  results_finalized: "Results finalized",
  category_created: "Question added",
  category_updated: "Question changed",
  candidate_created: "Choice added",
  candidate_updated: "Choice changed",
  candidate_deleted: "Choice removed",
  candidate_photo_updated: "Choice photo changed",
  candidate_photo_removed: "Choice photo removed",
  ballots_cast: "Ballots cast",
};

LABELS["organization.imported"] = "Imported from the first voting app";

/** Plain words for an audit action. */
export function describeAudit(action: string): string {
  if (action.startsWith("legacy.")) {
    const words = LEGACY[action.slice("legacy.".length)];
    return words ? `${words} (first voting app)` : action;
  }
  return LABELS[action] ?? action;
}
