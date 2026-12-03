# Emails

- **Team invitations** are sent through Resend. Set `RESEND_API_KEY` and `MAIL_FROM` (for example
  `Cafton Voting <votes@yourdomain.com>`, on a verified domain). Without both, the app shows the invitation link to
  share by hand.
- **Sign-in emails** (only with `EMAIL_SIGN_IN=on`) use the three HTML templates in this folder. Paste them into
  Supabase under Authentication, Emails.

- **Voter invitations and reminders** use the same two settings. They are queued in `voter_messages` and sent in
  batches: right after the button is pressed, then by the scheduled job (150 per run, every five minutes). Check your
  provider's sending limits against the size of your largest voter list.
