-- Nominations: before a ballot is fixed, eligible people put names forward and the organizer decides which of them
-- become choices. The rules of who may file, and when, live here with the other rules of a vote.

ALTER TABLE events ADD COLUMN nominations_open boolean NOT NULL DEFAULT false;
-- Empty means until the organizer switches nominations off, or the event leaves draft.
ALTER TABLE events ADD COLUMN nominations_close_at timestamptz;

CREATE TABLE nominations (
  organization_id    uuid NOT NULL,
  id                 uuid NOT NULL DEFAULT gen_random_uuid(),
  event_id           uuid NOT NULL,
  contest_id         uuid NOT NULL,
  name               text NOT NULL,
  subtitle           text NOT NULL DEFAULT '',
  statement          text NOT NULL DEFAULT '',
  -- Who filed it, so the organizer can ask them. Erased with the other personal details after the count.
  nominator_user_id  uuid,
  nominator_email    text,
  status             text NOT NULL DEFAULT 'pending',
  -- The choice it became, if it was accepted and that choice is still on the ballot.
  option_id          uuid,
  decided_by         uuid REFERENCES users (id),
  decided_at         timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, event_id, contest_id)
    REFERENCES contests (organization_id, event_id, id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id, contest_id, option_id)
    REFERENCES options (organization_id, contest_id, id) ON DELETE SET NULL (option_id),
  CONSTRAINT nominations_name_length CHECK (length(name) BETWEEN 1 AND 160),
  CONSTRAINT nominations_subtitle_length CHECK (length(subtitle) <= 120),
  CONSTRAINT nominations_statement_length CHECK (length(statement) <= 2000),
  CONSTRAINT nominations_status_known CHECK (status IN ('pending', 'accepted', 'declined'))
);
CREATE INDEX nominations_by_event ON nominations (organization_id, event_id, status, created_at);
-- One person cannot file the same name for the same question twice.
CREATE UNIQUE INDEX nominations_once ON nominations (organization_id, contest_id, nominator_user_id, lower(name))
  WHERE nominator_user_id IS NOT NULL;

ALTER TABLE nominations ENABLE ROW LEVEL SECURITY;
ALTER TABLE nominations FORCE ROW LEVEL SECURITY;
CREATE POLICY nominations_all ON nominations
  USING (organization_id = app_organization_id()) WITH CHECK (organization_id = app_organization_id());
-- The application reads them and records the organizer's decision. Only file_nomination() adds one, and nobody
-- rewrites what a person filed.
GRANT SELECT ON nominations TO voting_app;
GRANT UPDATE (status, option_id, decided_by, decided_at) ON nominations TO voting_app;

-- The one thing a visitor may learn about a draft: that the event at this address is taking nominations.
CREATE FUNCTION nomination_event(p_slug text)
RETURNS TABLE (organization_id uuid, event_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT e.organization_id, e.id
    FROM events e JOIN organizations o ON o.id = e.organization_id
   WHERE e.slug = p_slug AND e.state = 'draft' AND e.deleted_at IS NULL AND e.nominations_open
     AND e.access <> 'code' AND o.deleted_at IS NULL AND o.suspended_at IS NULL
$$;

-- Returns: ok | not_found | closed | sign_in | not_eligible | invalid | duplicate | limit | full
-- At most 5 from one person and 500 in all, so a public form cannot bury the organizer.
CREATE FUNCTION file_nomination(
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

  -- One person's submissions are counted one at a time.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_event::text || ':' || p_user::text, 0));
  IF (SELECT count(*) FROM nominations
       WHERE organization_id = v_org AND event_id = p_event AND nominator_user_id = p_user) >= 5 THEN
    RETURN 'limit';
  END IF;
  IF (SELECT count(*) FROM nominations WHERE organization_id = v_org AND event_id = p_event) >= 500 THEN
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

GRANT EXECUTE ON FUNCTION nomination_event(text), file_nomination(uuid, uuid, uuid, text, text, text, text)
  TO voting_app;

-- Erasing voter details after the count takes the nominators' details too.
CREATE OR REPLACE FUNCTION erase_voter_details(p_event uuid) RETURNS integer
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
  UPDATE nominations SET nominator_user_id = NULL, nominator_email = NULL
   WHERE organization_id = v_org AND event_id = p_event;
  UPDATE events SET voters_erased_at = now() WHERE organization_id = v_org AND id = p_event;
  RETURN v_count;
END
$$;
