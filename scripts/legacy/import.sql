-- Step 3 of reusing the first voting app's database (after move-to-legacy.sql and `pnpm db:deploy`): copy its rows
-- into this app as one organization. The `legacy` rows are only read, never changed.
--
-- - Organization "School of Information Technology" (sit), on the Pro plan.
-- - Its two events, Mr. & Ms. Cafton's Choice and Game Expo 2026, with every category, candidate, participation,
--   ballot and choice. The old "test" event stays in `legacy` only.
-- - The old admins as members: ADMIN -> owner, MODERATOR -> officer, AUDITOR -> auditor; removed admins stay removed.
-- - The old audit log, marked as imported. The per-ballot lines are summed into one line per event: this app never
--   logs single ballots, whose times could be matched with who voted when.
--
-- Old ids are kept, so every link carries over. Ballots get new ids in random order, no time, and a random receipt that
-- can never be checked (the old app gave none). Before it ends, the import compares every candidate's count, and every
-- event's ballots and participations, with `legacy`; one difference and the whole import is rolled back.
--
-- Row level security stays on: the import sets the organization and user the way the app does. Only the two
-- "ballot is locked" triggers are paused, by run.mjs, inside this same transaction.
-- Run with `node scripts/legacy/run.mjs import` (a dry run that rolls back) and then with `--commit`.

DO $$
DECLARE
  c_slug  CONSTANT text   := 'sit';
  c_name  CONSTANT text   := 'School of Information Technology';
  c_plan  CONSTANT text   := 'pro';
  c_events CONSTANT text[] := ARRAY['mr-ms-cafton-s-choice', 'game-expo-2026-press-start'];
  v_org   uuid := gen_random_uuid();
  v_owner uuid;
  v_bad   integer;
  r       record;
BEGIN
  IF to_regclass('legacy.events') IS NULL THEN
    RAISE EXCEPTION 'No legacy tables: run move-to-legacy.sql first.';
  END IF;
  IF to_regclass('public.organizations') IS NULL THEN
    RAISE EXCEPTION 'This app''s tables are missing: run pnpm db:deploy first.';
  END IF;
  IF EXISTS (SELECT 1 FROM organizations WHERE slug = c_slug) THEN
    RAISE EXCEPTION 'An organization with the address "%" already exists: the import has run before.', c_slug;
  END IF;
  IF (SELECT count(*) FROM legacy.events WHERE slug = ANY (c_events)) <> cardinality(c_events) THEN
    RAISE EXCEPTION 'Not every event to import is in legacy.events.';
  END IF;

  -- People: every old admin, with the name and photo from their Google account. Voters need no row here: this app
  -- adds one when they first sign in, under the same account id.
  FOR r IN
    SELECT DISTINCT a.auth_user_id AS id,
           lower(u.email) AS email,
           nullif(coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'), '') AS full_name,
           CASE WHEN u.raw_user_meta_data ->> 'avatar_url' LIKE 'https://%'
                 AND length(u.raw_user_meta_data ->> 'avatar_url') <= 600
                THEN u.raw_user_meta_data ->> 'avatar_url' END AS avatar
      FROM legacy.admin_users a JOIN auth.users u ON u.id = a.auth_user_id
  LOOP
    PERFORM set_config('app.user_id', r.id::text, true);
    IF NOT EXISTS (SELECT 1 FROM users WHERE id = r.id) THEN
      INSERT INTO users (id, email, full_name, avatar_url) VALUES (r.id, r.email, r.full_name, r.avatar);
    END IF;
  END LOOP;

  -- The organization, created by the first admin.
  SELECT auth_user_id INTO v_owner
    FROM legacy.admin_users WHERE role::text = 'ADMIN' AND active ORDER BY created_at LIMIT 1;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'The old app has no active admin to own the organization.'; END IF;
  PERFORM set_config('app.user_id', v_owner::text, true);
  INSERT INTO organizations (id, slug, name, plan, plan_changed_at, time_zone)
  VALUES (v_org, c_slug, c_name, c_plan, now(), 'Asia/Manila');
  PERFORM set_config('app.organization_id', v_org::text, true);

  INSERT INTO memberships (organization_id, user_id, role, created_at, deleted_at)
  SELECT v_org, a.auth_user_id,
         CASE a.role::text WHEN 'ADMIN' THEN 'owner' WHEN 'MODERATOR' THEN 'officer' ELSE 'auditor' END,
         a.created_at,
         CASE WHEN a.active THEN NULL ELSE now() END
    FROM legacy.admin_users a;

  -- Events, finished as they were. Sealed: old ballots were never linked to voters.
  INSERT INTO events (organization_id, id, slug, name, state, opens_at, closes_at, access, allowed_domains,
                      results_visibility, show_turnout, sealed_at, finalized_at, archived_at, created_by,
                      created_at, updated_at)
  SELECT v_org, e.id, e.slug, e.name, lower(e.state::text), e.voting_opens_at, e.voting_closes_at,
         'domain', e.allowed_domains, 'private', e.show_public_ballot_count, now(), e.finalized_at, e.archived_at,
         creator.auth_user_id, e.created_at, e.updated_at
    FROM legacy.events e
    LEFT JOIN legacy.admin_users creator ON creator.id = e.created_by_id
   WHERE e.slug = ANY (c_events);

  -- Categories as single-choice questions, candidates as choices numbered as before (No. = position + 1).
  INSERT INTO contests (organization_id, id, event_id, title, description, method, min_choices, max_choices, position)
  SELECT v_org, k.id, k.event_id, k.name, coalesce(k.description, ''), 'single', 1, 1, k.display_order
    FROM legacy.candidate_categories k JOIN legacy.events e ON e.id = k.event_id
   WHERE e.slug = ANY (c_events);

  INSERT INTO options (organization_id, id, event_id, contest_id, name, subtitle, description, position,
                       withdrawn_at, created_at)
  SELECT v_org, c.id, c.event_id, c.category_id, c.full_name, coalesce(c.program_year, ''),
         concat_ws(E'\n\n', nullif(c.tagline, ''), nullif(c.bio, '')),
         c.candidate_number - 1, CASE WHEN c.is_active THEN NULL ELSE now() END, c.created_at
    FROM legacy.candidates c JOIN legacy.events e ON e.id = c.event_id
   WHERE e.slug = ANY (c_events);

  -- Who voted, keyed by account as this app's cast_ballot does, so nobody can vote again in these events.
  INSERT INTO participations (organization_id, event_id, voter_key, user_id, email, voted_at)
  SELECT v_org, p.event_id, 'user:' || p.voter_auth_user_id, p.voter_auth_user_id, lower(u.email), p.voted_at
    FROM legacy.voter_participations p
    JOIN legacy.events e ON e.id = p.event_id
    LEFT JOIN auth.users u ON u.id = p.voter_auth_user_id
   WHERE e.slug = ANY (c_events);

  -- Ballots: new ids, random order, no time, an uncheckable receipt. Each choice keeps its question and candidate.
  CREATE TEMP TABLE legacy_ballot_map ON COMMIT DROP AS
  SELECT b.id AS old_id, b.event_id, gen_random_uuid() AS new_id, random() AS shuffle
    FROM legacy.ballots b JOIN legacy.events e ON e.id = b.event_id
   WHERE e.slug = ANY (c_events);

  INSERT INTO ballots (organization_id, id, event_id, receipt_hash)
  SELECT v_org, m.new_id, m.event_id,
         encode(sha256(convert_to('legacy:' || gen_random_uuid()::text || ':' || random()::text, 'UTF8')), 'hex')
    FROM legacy_ballot_map m ORDER BY m.shuffle;

  INSERT INTO ballot_selections (organization_id, event_id, ballot_id, contest_id, option_id)
  SELECT v_org, m.event_id, m.new_id, s.category_id, s.candidate_id
    FROM legacy.ballot_selections s JOIN legacy_ballot_map m ON m.old_id = s.ballot_id;

  -- The old history, marked as imported. Per-ballot lines become one total per event.
  INSERT INTO audit_events (organization_id, actor_user_id, action, entity, entity_id, data, created_at)
  SELECT v_org, actor.auth_user_id, 'legacy.' || lower(a.action),
         CASE WHEN a.event_id IS NULL THEN 'organization' ELSE 'event' END,
         coalesce(a.event_id::text, v_org::text),
         coalesce(a.metadata, '{}'::jsonb) || jsonb_build_object('imported', true),
         a.created_at
    FROM legacy.audit_logs a
    LEFT JOIN legacy.admin_users actor ON actor.id = a.actor_admin_id
    LEFT JOIN legacy.events e ON e.id = a.event_id
   WHERE a.action <> 'BALLOT_CAST' AND (a.event_id IS NULL OR e.slug = ANY (c_events));

  INSERT INTO audit_events (organization_id, action, entity, entity_id, data, created_at)
  SELECT v_org, 'legacy.ballots_cast', 'event', e.id::text,
         jsonb_build_object('ballots', count(b.id), 'imported', true), coalesce(e.voting_closes_at, now())
    FROM legacy.events e LEFT JOIN legacy.ballots b ON b.event_id = e.id
   WHERE e.slug = ANY (c_events)
   GROUP BY e.id, e.voting_closes_at;

  INSERT INTO audit_events (organization_id, actor_user_id, action, entity, entity_id, data)
  VALUES (v_org, v_owner, 'organization.imported', 'organization', v_org::text,
          jsonb_build_object('from', 'first voting app', 'events', to_jsonb(c_events)));

  -- The check: every candidate's count, and every event's ballots and voters, exactly as in legacy.
  SELECT count(*) INTO v_bad FROM (
    SELECT c.id,
           (SELECT count(*) FROM legacy.ballot_selections s WHERE s.candidate_id = c.id) AS before,
           (SELECT count(*) FROM ballot_selections s WHERE s.organization_id = v_org AND s.option_id = c.id) AS after
      FROM legacy.candidates c JOIN legacy.events e ON e.id = c.event_id
     WHERE e.slug = ANY (c_events)
  ) x WHERE before <> after;
  IF v_bad > 0 THEN RAISE EXCEPTION 'Count check failed for % candidate(s). Nothing was imported.', v_bad; END IF;

  SELECT count(*) INTO v_bad FROM legacy.events e
   WHERE e.slug = ANY (c_events)
     AND (   (SELECT count(*) FROM legacy.ballots b WHERE b.event_id = e.id)
          <> (SELECT count(*) FROM ballots b WHERE b.organization_id = v_org AND b.event_id = e.id)
          OR (SELECT count(*) FROM legacy.voter_participations p WHERE p.event_id = e.id)
          <> (SELECT count(*) FROM participations p WHERE p.organization_id = v_org AND p.event_id = e.id)
          OR (SELECT count(*) FROM legacy.ballot_selections s JOIN legacy.ballots b ON b.id = s.ballot_id WHERE b.event_id = e.id)
          <> (SELECT count(*) FROM ballot_selections s WHERE s.organization_id = v_org AND s.event_id = e.id));
  IF v_bad > 0 THEN RAISE EXCEPTION 'Total check failed for % event(s). Nothing was imported.', v_bad; END IF;

  RAISE NOTICE 'Imported into organization % (%).', c_name, v_org;
END
$$;
