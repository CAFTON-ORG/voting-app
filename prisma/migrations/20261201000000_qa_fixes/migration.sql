-- Fixes from the quality review of 1 December 2026:
--   * a scheduled event whose whole window passed without opening goes back to draft instead of staying "scheduled";
--   * the nomination page of a draft disappears once nominations have closed;
--   * the nomination limits hold when people file at the same moment, and declined names do not count toward 500;
--   * during voting, a ranked, score or Yes or No question keeps the two choices it needs.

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
      ELSIF e.closes_at IS NOT NULL AND e.closes_at <= clock_timestamp() THEN
        -- Its whole window passed without it being able to open: back to draft, so it is not stuck as "scheduled"
        -- with dates in the past. Nothing was cast, so nothing is lost.
        UPDATE events SET state = 'draft' WHERE organization_id = e.organization_id AND id = e.id;
        INSERT INTO audit_events (organization_id, action, entity, entity_id, data)
        VALUES (e.organization_id, 'event.unscheduled', 'event', e.id::text,
                jsonb_build_object('reason', 'Its voting window passed before it could open.'));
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

CREATE OR REPLACE FUNCTION nomination_event(p_slug text)
RETURNS TABLE (organization_id uuid, event_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT e.organization_id, e.id
    FROM events e JOIN organizations o ON o.id = e.organization_id
   WHERE e.slug = p_slug AND e.state = 'draft' AND e.deleted_at IS NULL AND e.nominations_open
     AND e.access <> 'code'
     AND (e.nominations_close_at IS NULL OR e.nominations_close_at > clock_timestamp()) AND o.deleted_at IS NULL AND o.suspended_at IS NULL
$$;

CREATE OR REPLACE FUNCTION file_nomination(
  p_event uuid, p_contest uuid, p_user uuid, p_email text, p_name text, p_subtitle text, p_statement text
) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_org uuid := app_organization_id();
  v_event events%ROWTYPE;
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_name text := btrim(coalesce(p_name, ''));
BEGIN
  -- A shared lock: opening the event waits for a nomination being written, and the other way round.
  SELECT * INTO v_event FROM events
   WHERE organization_id = v_org AND id = p_event AND deleted_at IS NULL FOR SHARE;
  IF NOT FOUND THEN RETURN 'not_found'; END IF;
  IF v_event.state <> 'draft' OR NOT v_event.nominations_open OR v_event.access = 'code'
     OR (v_event.nominations_close_at IS NOT NULL AND clock_timestamp() >= v_event.nominations_close_at)
     OR EXISTS (SELECT 1 FROM organizations o WHERE o.id = v_org AND (o.deleted_at IS NOT NULL OR o.suspended_at IS NOT NULL)) THEN
    RETURN 'closed';
  END IF;

  -- Who may vote may file.
  IF p_user IS NULL OR v_email = '' THEN RETURN 'sign_in'; END IF;
  IF v_event.access = 'list' AND NOT EXISTS (
    SELECT 1 FROM voters WHERE organization_id = v_org AND event_id = p_event AND email = v_email
  ) THEN
    RETURN 'not_eligible';
  END IF;
  IF v_event.access = 'domain' AND NOT EXISTS (
    SELECT 1 FROM unnest(v_event.allowed_domains) d WHERE split_part(v_email, '@', 2) = lower(d)
  ) THEN
    RETURN 'not_eligible';
  END IF;

  IF v_name = '' OR length(v_name) > 160 OR length(coalesce(p_subtitle, '')) > 120
     OR length(coalesce(p_statement, '')) > 2000
     OR NOT EXISTS (
       SELECT 1 FROM contests c WHERE c.organization_id = v_org AND c.event_id = p_event AND c.id = p_contest
          AND c.method <> 'yes_no') THEN
    RETURN 'invalid';
  END IF;

  -- One event's nominations are counted one at a time, so neither limit can be passed by filing at the same moment.
  PERFORM pg_advisory_xact_lock(hashtextextended('nominations:' || p_event::text, 0));
  IF (SELECT count(*) FROM nominations
       WHERE organization_id = v_org AND event_id = p_event AND nominator_user_id = p_user) >= 5 THEN
    RETURN 'limit';
  END IF;
  -- Names the organizer declined make room, so a flood of nonsense cannot shut out real nominations.
  IF (SELECT count(*) FROM nominations
       WHERE organization_id = v_org AND event_id = p_event AND status <> 'declined') >= 500 THEN
    RETURN 'full';
  END IF;

  INSERT INTO nominations (organization_id, event_id, contest_id, name, subtitle, statement,
                           nominator_user_id, nominator_email)
  VALUES (v_org, p_event, p_contest, v_name, btrim(coalesce(p_subtitle, '')), btrim(coalesce(p_statement, '')),
          p_user, v_email)
  ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN 'duplicate'; END IF;
  RETURN 'ok';
END
$$;

CREATE OR REPLACE FUNCTION option_withdrawal_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_state text;
  v_contest contests%ROWTYPE;
  v_standing integer;
BEGIN
  IF NEW.withdrawn_at IS NULL OR OLD.withdrawn_at IS NOT NULL THEN RETURN NEW; END IF;
  SELECT state INTO v_state FROM events WHERE organization_id = NEW.organization_id AND id = NEW.event_id;
  IF v_state IS NULL OR v_state NOT IN ('open', 'paused') THEN RETURN NEW; END IF;
  SELECT * INTO v_contest FROM contests
   WHERE organization_id = NEW.organization_id AND id = NEW.contest_id FOR UPDATE;
  IF v_contest.method = 'yes_no' THEN
    RAISE EXCEPTION 'A yes-or-no question keeps both answers' USING ERRCODE = 'check_violation';
  END IF;
  SELECT count(*) INTO v_standing FROM options
   WHERE organization_id = NEW.organization_id AND contest_id = NEW.contest_id AND withdrawn_at IS NULL AND id <> NEW.id;
  -- The same minimum opening needs: one for pick one or several, two for ranking or scoring.
  IF v_standing < greatest(v_contest.min_choices, CASE WHEN v_contest.method IN ('single', 'multiple') THEN 1 ELSE 2 END) THEN
    RAISE EXCEPTION 'Withdrawing this choice would leave the question unanswerable' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$;
