-- Three rules the screens already imply, now held by the database, and one new kind of email:
--   * a scheduled vote with a voter list opens by itself only when somebody on it can vote;
--   * a choice cannot be withdrawn during voting if that would leave its question unanswerable;
--   * listed voters can be told that results are out.

-- ============================================================
-- Opening by itself
-- ============================================================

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
    SELECT organization_id, id, state, access, opens_at, closes_at, sealed_at FROM events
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
         )
         -- With a list, someone must hold what they need to vote: an address, or a code.
         AND (e.access NOT IN ('list', 'code') OR EXISTS (
           SELECT 1 FROM voters v WHERE v.organization_id = e.organization_id AND v.event_id = e.id
             AND CASE WHEN e.access = 'list' THEN v.email IS NOT NULL ELSE v.code_hash IS NOT NULL END
         )) THEN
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
-- Withdrawing during voting
-- ============================================================
-- A withdrawal while ballots are arriving must leave every voter able to answer. A motion keeps both its answers.

CREATE FUNCTION option_withdrawal_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_state text;
  v_contest contests%ROWTYPE;
  v_standing integer;
BEGIN
  IF NEW.withdrawn_at IS NULL OR OLD.withdrawn_at IS NOT NULL THEN RETURN NEW; END IF;
  SELECT state INTO v_state FROM events WHERE organization_id = NEW.organization_id AND id = NEW.event_id;
  IF v_state IS NULL OR v_state NOT IN ('open', 'paused') THEN RETURN NEW; END IF;
  -- Locked, so two withdrawals at the same moment are counted one after the other.
  SELECT * INTO v_contest FROM contests
   WHERE organization_id = NEW.organization_id AND id = NEW.contest_id FOR UPDATE;
  IF v_contest.method = 'yes_no' THEN
    RAISE EXCEPTION 'A yes-or-no question keeps both answers' USING ERRCODE = 'check_violation';
  END IF;
  SELECT count(*) INTO v_standing FROM options
   WHERE organization_id = NEW.organization_id AND contest_id = NEW.contest_id AND withdrawn_at IS NULL AND id <> NEW.id;
  IF v_standing < greatest(v_contest.min_choices, 1) THEN
    RAISE EXCEPTION 'Withdrawing this choice would leave the question unanswerable' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER options_withdrawal BEFORE UPDATE ON options
  FOR EACH ROW EXECUTE FUNCTION option_withdrawal_guard();

-- ============================================================
-- Telling voters the results are out
-- ============================================================

ALTER TABLE voter_messages DROP CONSTRAINT voter_messages_kind_known;
ALTER TABLE voter_messages ADD CONSTRAINT voter_messages_kind_known CHECK (kind IN ('invite', 'reminder', 'results'));

CREATE OR REPLACE FUNCTION claim_voter_messages(p_limit integer)
RETURNS TABLE (
  message_id uuid, org_id uuid, message_kind text, email text, voter_name text, organization_name text,
  time_zone text, event_name text, event_slug text, event_state text, opens_at timestamptz, closes_at timestamptz
)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  -- Drop what no longer makes sense. An invitation or reminder is over once voting has ended or the person has
  -- voted; a results notice only makes sense while final results are published.
  UPDATE voter_messages m SET status = 'failed', error = 'No longer needed.', claimed_at = NULL
   WHERE m.status = 'queued' AND (app_organization_id() IS NULL OR m.organization_id = app_organization_id())
     AND (EXISTS (SELECT 1 FROM events e WHERE e.organization_id = m.organization_id AND e.id = m.event_id
                    AND (e.deleted_at IS NOT NULL
                      OR CASE WHEN m.kind = 'results'
                              THEN e.state <> 'finalized' OR e.results_visibility = 'private'
                              ELSE e.state NOT IN ('scheduled', 'open', 'paused') END))
       OR (m.kind <> 'results' AND EXISTS (SELECT 1 FROM participations p WHERE p.organization_id = m.organization_id
                    AND p.event_id = m.event_id AND p.voter_id = m.voter_id)));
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
