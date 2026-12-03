# 11. Database functions: who may run them

Status: **Accepted** (2026-11-27).

The app runs as `voting_app` inside one organization's context. Anything that has to step outside that is a named
`SECURITY DEFINER` function:

| Function                                                             | Exposes                                             |
| -------------------------------------------------------------------- | --------------------------------------------------- |
| `invitation_preview`, `invitation_accept`, `invitations_pending_for` | one invitation, by token hash or the verified email |
| `user_set_avatar`                                                    | a person's own photo                                |
| `is_platform_admin`                                                  | whether an email is a platform admin                |
| `admin_*`                                                            | the platform console; never a ballot or a voter     |
| `advance_events`                                                     | opens and closes due events and seals them          |
| `seal_event` (and its helper `seal_event_rows`)                      | rewrites the ballots of one closed event            |
| `is_organization_editor`                                             | storage policy only                                 |
| `claim_voter_messages`, `finish_voter_message`                       | the email queue; the only way a queued row changes  |
| `erase_voter_details`                                                | removes names and emails of one finalized event     |

`cast_ballot` is deliberately **not** a definer function: it runs with the caller's rights inside the organization.

With an organization in context, `advance_events` and the queue functions touch only that organization. Only the
scheduled job, which has none, reaches across them.

Rules:

1. Migrations revoke the default `PUBLIC` execute (and Supabase's `anon` and `authenticated` grants) before creating
   anything. Grant each function to `voting_app` by name. A test asserts that a role with no grants can run nothing and
   read nothing.
2. `SET search_path = public` on every definer function.
3. These functions assume the migration owner bypasses row level security (true for Supabase's `postgres` and for the
   test database). Verify this on any other host before relying on it.
