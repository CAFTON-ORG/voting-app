-- Quorum and pass thresholds, emails to voters, erasing voter details after the count, and two fixes:
-- a page view now advances only its own organization's events, and a plan's size limit also holds for
-- events that have no voter list.

-- ============================================================
-- Quorum and pass thresholds
-- ============================================================

-- What a motion needs to pass, counted over its Yes and No votes only: abstentions are in neither.
ALTER TABLE contests ADD COLUMN pass_rule text NOT NULL DEFAULT 'none';
ALTER TABLE contests ADD CONSTRAINT contests_pass_rule_known
  CHECK (pass_rule IN ('none', 'majority', 'two_thirds', 'three_quarters'));
ALTER TABLE contests ADD CONSTRAINT contests_pass_rule_motion CHECK (pass_rule = 'none' OR method = 'yes_no');

-- The number of ballots an event needs before any of its motions can pass. Null means no quorum.
ALTER TABLE events ADD COLUMN quorum integer;
ALTER TABLE events ADD CONSTRAINT events_quorum_range CHECK (quorum IS NULL OR quorum BETWEEN 1 AND 1000000);
ALTER TABLE events ADD COLUMN voters_erased_at timestamptz;

-- The quorum is part of the rules of a vote, so it is locked with the rest once voting has opened.
CREATE OR REPLACE FUNCTION events_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.state <> NEW.state AND NOT (
       (OLD.state = 'draft'     AND NEW.state IN ('scheduled', 'open'))
    OR (OLD.state = 'scheduled' AND NEW.state IN ('draft', 'open'))
    OR (OLD.state = 'open'      AND NEW.state IN ('paused', 'closed'))
    OR (OLD.state = 'paused'    AND NEW.state IN ('open', 'closed'))
    OR (OLD.state = 'closed'    AND NEW.state IN ('open', 'finalized'))
  ) THEN
    RAISE EXCEPTION 'An event cannot go from % to %', OLD.state, NEW.state USING ERRCODE = 'check_violation';
  END IF;
  -- Who may vote, how many must, and what the vote is called, are fixed once voting has opened.
  IF OLD.state NOT IN ('draft', 'scheduled') AND (
       OLD.name <> NEW.name OR OLD.access <> NEW.access OR OLD.allowed_domains <> NEW.allowed_domains
       OR OLD.slug <> NEW.slug OR OLD.quorum IS DISTINCT FROM NEW.quorum
  ) THEN
    RAISE EXCEPTION 'These details are locked once voting has opened' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.state <> 'draft' AND OLD.state <> 'scheduled' AND NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL
     AND EXISTS (SELECT 1 FROM participations p WHERE p.organization_id = OLD.organization_id AND p.event_id = OLD.id)
  THEN
    RAISE EXCEPTION 'An event with votes cannot be deleted' USING ERRCODE = 'check_violation';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END
$$;

-- ============================================================
-- Plan size limit
-- ============================================================

-- The same numbers as src/features/plans/rules/plans.ts; a test keeps the two in step. An unknown plan gets the strictest.
CREATE FUNCTION plan_voter_limit(p_plan text) RETURNS integer LANGUAGE sql IMMUTABLE AS
  $$ SELECT CASE p_plan WHEN 'pro' THEN NULL WHEN 'starter' THEN 1000 ELSE 100 END $$;

-- Returns: ok | not_found | not_open | sign_in | not_eligible | already_voted | full | invalid_ballot
CREATE OR REPLACE FUNCTION cast_ballot(
  p_event uuid, p_user uuid, p_email text, p_code_hash text, p_receipt_hash text, p_selections jsonb
) RETURNS text
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_org uuid := app_organization_id();
  v_event events%ROWTYPE;
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_voter uuid;
  v_key text;
  v_ballot uuid;
  v_inserted integer;
  v_limit integer;
  c contests%ROWTYPE;
  v_rows integer;
  v_abstain integer;
  v_distinct integer;
BEGIN
  -- A shared lock: voters do not queue behind each other, but closing the event waits for them.
  SELECT * INTO v_event FROM events
   WHERE organization_id = v_org AND id = p_event AND deleted_at IS NULL FOR SHARE;
  IF NOT FOUND THEN RETURN 'not_found'; END IF;
  IF v_event.state <> 'open'
     OR (v_event.opens_at IS NOT NULL AND clock_timestamp() < v_event.opens_at)
     OR (v_event.closes_at IS NOT NULL AND clock_timestamp() >= v_event.closes_at) THEN
    RETURN 'not_open';
  END IF;

  IF v_event.access = 'code' THEN
    SELECT id INTO v_voter FROM voters
     WHERE organization_id = v_org AND event_id = p_event AND code_hash = p_code_hash;
    IF v_voter IS NULL THEN RETURN 'not_eligible'; END IF;
    v_key := 'voter:' || v_voter;
  ELSE
    IF p_user IS NULL OR v_email = '' THEN RETURN 'sign_in'; END IF;
    IF v_event.access = 'list' THEN
      SELECT id INTO v_voter FROM voters
       WHERE organization_id = v_org AND event_id = p_event AND email = v_email;
      IF v_voter IS NULL THEN RETURN 'not_eligible'; END IF;
      v_key := 'voter:' || v_voter;
    ELSE
      IF v_event.access = 'domain' AND NOT EXISTS (
        SELECT 1 FROM unnest(v_event.allowed_domains) d WHERE split_part(v_email, '@', 2) = lower(d)
      ) THEN
        RETURN 'not_eligible';
      END IF;
      v_key := 'user:' || p_user;
    END IF;
  END IF;

  -- A voter list is limited when people are added to it. Without one, the limit is on ballots. Votes arriving in the
  -- same instant may pass it by a few: it is a plan limit, not a rule of the vote.
  IF v_event.access IN ('account', 'domain') THEN
    SELECT plan_voter_limit(o.plan) INTO v_limit FROM organizations o WHERE o.id = v_org;
    IF v_limit IS NOT NULL
       AND NOT EXISTS (
         SELECT 1 FROM participations p
          WHERE p.organization_id = v_org AND p.event_id = p_event AND p.voter_key = v_key)
       AND (SELECT count(*) FROM participations p
             WHERE p.organization_id = v_org AND p.event_id = p_event) >= v_limit THEN
      RETURN 'full';
    END IF;
  END IF;

  IF p_receipt_hash IS NULL OR jsonb_typeof(p_selections) IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_selections) > 1000 THEN
    RETURN 'invalid_ballot';
  END IF;
  -- Every entry belongs to a contest of this event.
  IF EXISTS (
    SELECT 1 FROM jsonb_to_recordset(p_selections) AS s("contestId" uuid)
     WHERE NOT EXISTS (
       SELECT 1 FROM contests k WHERE k.organization_id = v_org AND k.event_id = p_event AND k.id = s."contestId")
  ) THEN
    RETURN 'invalid_ballot';
  END IF;

  FOR c IN SELECT * FROM contests WHERE organization_id = v_org AND event_id = p_event LOOP
    SELECT count(*), count(*) FILTER (WHERE s."optionId" IS NULL), count(DISTINCT s."optionId")
      INTO v_rows, v_abstain, v_distinct
      FROM jsonb_to_recordset(p_selections) AS s("contestId" uuid, "optionId" uuid)
     WHERE s."contestId" = c.id;

    IF v_abstain > 0 THEN
      IF NOT c.allow_abstain OR v_rows <> 1 THEN RETURN 'invalid_ballot'; END IF;
      CONTINUE;
    END IF;
    IF v_rows <> v_distinct OR v_rows < c.min_choices THEN RETURN 'invalid_ballot'; END IF;
    -- A score ballot may rate every option; the others stop at max_choices.
    IF c.method <> 'score' AND v_rows > c.max_choices THEN RETURN 'invalid_ballot'; END IF;
    -- Each option is on this contest and still standing.
    IF EXISTS (
      SELECT 1 FROM jsonb_to_recordset(p_selections) AS s("contestId" uuid, "optionId" uuid)
       WHERE s."contestId" = c.id AND NOT EXISTS (
         SELECT 1 FROM options o
          WHERE o.organization_id = v_org AND o.contest_id = c.id AND o.id = s."optionId" AND o.withdrawn_at IS NULL)
    ) THEN
      RETURN 'invalid_ballot';
    END IF;
    IF c.method = 'ranked' AND (
      SELECT coalesce(array_agg(s.rank ORDER BY s.rank), '{}')
        FROM jsonb_to_recordset(p_selections) AS s("contestId" uuid, rank integer)
       WHERE s."contestId" = c.id
    ) IS DISTINCT FROM (SELECT array_agg(n) FROM generate_series(1, v_rows) n) THEN
      RETURN 'invalid_ballot';
    END IF;
    IF c.method = 'score' AND EXISTS (
      SELECT 1 FROM jsonb_to_recordset(p_selections) AS s("contestId" uuid, score integer)
       WHERE s."contestId" = c.id AND (s.score IS NULL OR s.score < 1 OR s.score > c.max_score)
    ) THEN
      RETURN 'invalid_ballot';
    END IF;
  END LOOP;

  -- The unique key, not an earlier look, is what makes two requests from one voter safe.
  INSERT INTO participations (organization_id, event_id, voter_key, voter_id, user_id, email)
  VALUES (v_org, p_event, v_key, v_voter,
          CASE WHEN v_event.access = 'code' THEN NULL ELSE p_user END,
          CASE WHEN v_event.access = 'code' THEN NULL ELSE v_email END)
  ON CONFLICT ON CONSTRAINT participations_once DO NOTHING;
  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  IF v_inserted = 0 THEN RETURN 'already_voted'; END IF;

  v_ballot := gen_random_uuid();
  INSERT INTO ballots (organization_id, id, event_id, receipt_hash)
  VALUES (v_org, v_ballot, p_event, p_receipt_hash);
  INSERT INTO ballot_selections (organization_id, event_id, ballot_id, contest_id, option_id, rank, score)
  SELECT v_org, p_event, v_ballot, s."contestId", s."optionId",
         CASE WHEN k.method = 'ranked' AND s."optionId" IS NOT NULL THEN s.rank END,
         CASE WHEN k.method = 'score' AND s."optionId" IS NOT NULL THEN s.score END
    FROM jsonb_to_recordset(p_selections) AS s("contestId" uuid, "optionId" uuid, rank integer, score integer)
    JOIN contests k ON k.organization_id = v_org AND k.id = s."contestId";

  RETURN 'ok';
END
$$;

-- ============================================================
-- Advancing events
-- ============================================================
-- With an organization in context (a page being viewed) only that organization's events move. The scheduled job runs
-- with none and moves everyone's.

CREATE OR REPLACE FUNCTION advance_events(p_event uuid DEFAULT NULL) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  e record;
  v_changed integer := 0;
  v_before text := current_setting('app.organization_id', true);
  -- Read once: the loop below changes the setting as it goes.
  v_scope uuid := app_organization_id();
BEGIN
  FOR e IN
    SELECT organization_id, id, state, opens_at, closes_at, sealed_at FROM events
     WHERE deleted_at IS NULL AND (p_event IS NULL OR id = p_event)
       AND (v_scope IS NULL OR organization_id = v_scope)
       AND ((state = 'scheduled' AND opens_at <= clock_timestamp())
         OR (state IN ('open', 'paused') AND closes_at <= clock_timestamp())
         OR (state = 'closed' AND sealed_at IS NULL))
     ORDER BY organization_id, id
     FOR UPDATE SKIP LOCKED
  LOOP
    PERFORM set_config('app.organization_id', e.organization_id::text, true);
    IF e.state = 'scheduled' THEN
      IF (e.closes_at IS NULL OR e.closes_at > clock_timestamp())
         AND EXISTS (SELECT 1 FROM contests c WHERE c.organization_id = e.organization_id AND c.event_id = e.id)
         AND NOT EXISTS (
           SELECT 1 FROM contests c WHERE c.organization_id = e.organization_id AND c.event_id = e.id
             AND (SELECT count(*) FROM options o WHERE o.organization_id = c.organization_id AND o.contest_id = c.id
                    AND o.withdrawn_at IS NULL) < greatest(c.min_choices, CASE WHEN c.method IN ('single', 'multiple') THEN 1 ELSE 2 END)
         ) THEN
        UPDATE events SET state = 'open' WHERE organization_id = e.organization_id AND id = e.id;
        INSERT INTO audit_events (organization_id, action, entity, entity_id)
        VALUES (e.organization_id, 'event.opened', 'event', e.id::text);
        v_changed := v_changed + 1;
      END IF;
    ELSE
      IF e.state IN ('open', 'paused') THEN
        UPDATE events SET state = 'closed' WHERE organization_id = e.organization_id AND id = e.id;
        INSERT INTO audit_events (organization_id, action, entity, entity_id)
        VALUES (e.organization_id, 'event.closed', 'event', e.id::text);
        v_changed := v_changed + 1;
      END IF;
      PERFORM seal_event_rows(e.organization_id, e.id);
    END IF;
  END LOOP;
  PERFORM set_config('app.organization_id', coalesce(v_before, ''), true);
  RETURN v_changed;
END
$$;

-- ============================================================
-- Emails to voters
-- ============================================================
-- A queue. The application adds rows; only the two functions below change them, so a message cannot be quietly
-- rewritten into "sent". A message never says or implies how anyone voted.

CREATE TABLE voter_messages (
  organization_id  uuid NOT NULL,
  id               uuid NOT NULL DEFAULT gen_random_uuid(),
  event_id         uuid NOT NULL,
  voter_id         uuid NOT NULL,
  kind             text NOT NULL,
  status           text NOT NULL DEFAULT 'queued',
  attempts         smallint NOT NULL DEFAULT 0,
  error            text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  claimed_at       timestamptz,
  sent_at          timestamptz,
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, event_id, voter_id)
    REFERENCES voters (organization_id, event_id, id) ON DELETE CASCADE,
  CONSTRAINT voter_messages_kind_known CHECK (kind IN ('invite', 'reminder')),
  CONSTRAINT voter_messages_status_known CHECK (status IN ('queued', 'sending', 'sent', 'failed'))
);
-- Pressing the button twice must not email anyone twice.
CREATE UNIQUE INDEX voter_messages_one_pending ON voter_messages (organization_id, voter_id, kind)
  WHERE status IN ('queued', 'sending');
CREATE INDEX voter_messages_queue ON voter_messages (created_at) WHERE status IN ('queued', 'sending');
CREATE INDEX voter_messages_by_event ON voter_messages (organization_id, event_id, kind);

ALTER TABLE voter_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE voter_messages FORCE ROW LEVEL SECURITY;
CREATE POLICY voter_messages_all ON voter_messages
  USING (organization_id = app_organization_id()) WITH CHECK (organization_id = app_organization_id());
GRANT SELECT, INSERT ON voter_messages TO voting_app;

-- Takes the next messages to send. Without an organization in context (the scheduled job) it takes anyone's.
CREATE FUNCTION claim_voter_messages(p_limit integer)
RETURNS TABLE (
  message_id uuid, org_id uuid, message_kind text, email text, voter_name text, organization_name text,
  time_zone text, event_name text, event_slug text, event_state text, opens_at timestamptz, closes_at timestamptz
)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  -- Drop what no longer makes sense: voting has ended, or the person has voted since.
  UPDATE voter_messages m SET status = 'failed', error = 'No longer needed.', claimed_at = NULL
   WHERE m.status = 'queued' AND (app_organization_id() IS NULL OR m.organization_id = app_organization_id())
     AND (EXISTS (SELECT 1 FROM events e WHERE e.organization_id = m.organization_id AND e.id = m.event_id
                    AND (e.deleted_at IS NOT NULL OR e.state NOT IN ('scheduled', 'open', 'paused')))
       OR EXISTS (SELECT 1 FROM participations p WHERE p.organization_id = m.organization_id
                    AND p.event_id = m.event_id AND p.voter_id = m.voter_id));
  -- A message claimed long ago by a run that died, and out of attempts, is over.
  UPDATE voter_messages m SET status = 'failed', error = 'Sending was interrupted.', claimed_at = NULL
   WHERE m.status = 'sending' AND m.attempts >= 3 AND m.claimed_at < now() - interval '10 minutes'
     AND (app_organization_id() IS NULL OR m.organization_id = app_organization_id());
  WITH picked AS (
    SELECT m.organization_id, m.id
      FROM voter_messages m
      JOIN organizations o ON o.id = m.organization_id AND o.deleted_at IS NULL AND o.suspended_at IS NULL
     WHERE (m.status = 'queued' OR (m.status = 'sending' AND m.claimed_at < now() - interval '10 minutes'))
       AND m.attempts < 3
       AND (app_organization_id() IS NULL OR m.organization_id = app_organization_id())
     ORDER BY m.created_at, m.id
     LIMIT least(greatest(p_limit, 1), 200)
     FOR UPDATE OF m SKIP LOCKED
  ), claimed AS (
    UPDATE voter_messages m SET status = 'sending', claimed_at = now(), attempts = m.attempts + 1
      FROM picked p WHERE m.organization_id = p.organization_id AND m.id = p.id
    RETURNING m.*
  )
  SELECT c.id, c.organization_id, c.kind, v.email, v.name, o.name, o.time_zone,
         e.name, e.slug, e.state, e.opens_at, e.closes_at
    FROM claimed c
    JOIN voters v ON v.organization_id = c.organization_id AND v.id = c.voter_id
    JOIN events e ON e.organization_id = c.organization_id AND e.id = c.event_id
    JOIN organizations o ON o.id = c.organization_id
   WHERE v.email IS NOT NULL
$$;

CREATE FUNCTION finish_voter_message(p_org uuid, p_id uuid, p_sent boolean, p_retry boolean, p_error text)
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE voter_messages SET
    status = CASE WHEN p_sent THEN 'sent' WHEN p_retry AND attempts < 3 THEN 'queued' ELSE 'failed' END,
    sent_at = CASE WHEN p_sent THEN now() END,
    error = CASE WHEN p_sent THEN NULL ELSE left(p_error, 300) END,
    claimed_at = NULL
  WHERE organization_id = p_org AND id = p_id AND status = 'sending'
    AND (app_organization_id() IS NULL OR p_org = app_organization_id())
$$;

-- ============================================================
-- Erasing voter details
-- ============================================================
-- Once results are final, names and email addresses have done their job. What stays: that each ballot slot was used,
-- group labels for turnout, and the sealed ballots. This cannot be undone.

CREATE FUNCTION erase_voter_details(p_event uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_org uuid := app_organization_id();
  v_count integer;
BEGIN
  IF v_org IS NULL THEN RETURN -1; END IF;
  PERFORM 1 FROM events
   WHERE organization_id = v_org AND id = p_event AND state = 'finalized' AND voters_erased_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN -1; END IF;
  DELETE FROM voter_messages WHERE organization_id = v_org AND event_id = p_event;
  UPDATE participations SET voter_key = 'erased:' || id, user_id = NULL, email = NULL
   WHERE organization_id = v_org AND event_id = p_event;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  -- A voter row needs an address or a code, so one without a code keeps a placeholder that reaches nobody.
  UPDATE voters SET name = '', code_hint = NULL,
         email = CASE WHEN code_hash IS NULL THEN 'erased-' || id || '@erased.invalid' END
   WHERE organization_id = v_org AND event_id = p_event;
  UPDATE events SET voters_erased_at = now() WHERE organization_id = v_org AND id = p_event;
  RETURN v_count;
END
$$;

GRANT EXECUTE ON FUNCTION plan_voter_limit(text), claim_voter_messages(integer),
  finish_voter_message(uuid, uuid, boolean, boolean, text), erase_voter_details(uuid)
  TO voting_app;
