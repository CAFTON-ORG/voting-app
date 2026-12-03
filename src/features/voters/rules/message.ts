/** The words of the emails a listed voter can get. None says anything about how anyone voted. */
export const MESSAGE_KINDS = ["invite", "reminder", "results"] as const;
export type MessageKind = (typeof MESSAGE_KINDS)[number];

export const isMessageKind = (value: string): value is MessageKind =>
  (MESSAGE_KINDS as readonly string[]).includes(value);

/** How long after one reminder the next may go to the same person. */
export const REMINDER_GAP_HOURS = 12;

export function voterMessage(input: {
  kind: MessageKind;
  organizationName: string;
  eventName: string;
  voterName: string;
  email: string;
  link: string;
  /** Whether voting has opened yet. */
  open: boolean;
  /** Already written in the organization's time zone, or null when not set. */
  opens: string | null;
  closes: string | null;
}): { subject: string; text: string } {
  const { kind, organizationName, eventName, voterName, email, link, open, opens, closes } = input;
  if (kind === "results")
    return {
      subject: `Results: ${eventName}`,
      text: `Hello${voterName ? ` ${voterName}` : ""},

${organizationName} has published the results of ${eventName}.

See the results: ${link}

If you are asked to sign in, use the Google account for ${email}.`,
    };
  const subject = kind === "reminder" ? `Reminder: vote in ${eventName}` : `Your vote in ${eventName}`;
  const when = open
    ? closes
      ? `Voting is open until ${closes}.`
      : "Voting is open now."
    : opens
      ? `Voting opens ${opens}${closes ? ` and closes ${closes}` : ""}.`
      : "Voting opens soon.";
  const opening =
    kind === "reminder"
      ? `Our records show that you have not voted yet in ${eventName}.`
      : `${organizationName} has listed you as a voter in ${eventName}.`;
  const text = `Hello${voterName ? ` ${voterName}` : ""},

${opening} ${when}

Open your ballot: ${link}

Sign in with the Google account for ${email}. You can vote once. Your ballot is stored without your name.`;
  return { subject, text };
}
