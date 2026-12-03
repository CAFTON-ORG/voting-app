-- Voting core: events, contests, options, the voter list, participation and sealed ballots.
--
-- The integrity rules live here, not only in the app:
--   * one participation per voter per event (unique key);
--   * ballots carry no voter and no time, and are re-written in random order when voting closes;
--   * cast_ballot() is the only way a ballot is written, and no public API role may run it;
--   * contests, options and eligibility cannot change once voting has opened.

CREATE TABLE events (
  organization_id     uuid NOT NULL REFERENCES organizations (id),
  id                  uuid NOT NULL DEFAULT gen_random_uuid(),
  slug                text NOT NULL,
  name                text NOT NULL,
  summary             text NOT NULL DEFAULT '',
  description         text NOT NULL DEFAULT '',
  template            text NOT NULL DEFAULT 'blank',
  state               text NOT NULL DEFAULT 'draft',
  opens_at            timestamptz,
  closes_at           timestamptz,
  access              text NOT NULL DEFAULT 'account',
  allowed_domains     text[] NOT NULL DEFAULT '{}',
  results_visibility  text NOT NULL DEFAULT 'private',
  show_turnout        boolean NOT NULL DEFAULT false,
  -- How the public voting page looks: color, headline, button wording.
  page                jsonb NOT NULL DEFAULT '{}',
  sealed_at           timestamptz,
  finalized_at        timestamptz,
  archived_at         timestamptz,
  created_by          uuid REFERENCES users (id),
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  deleted_at          timestamptz,
  PRIMARY KEY (organization_id, id),
  CONSTRAINT events_slug_shape CHECK (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$'),
  CONSTRAINT events_name_length CHECK (length(name) BETWEEN 2 AND 120),
  CONSTRAINT events_state_known CHECK (state IN ('draft', 'scheduled', 'open', 'paused', 'closed', 'finalized')),
  CONSTRAINT events_access_known CHECK (access IN ('account', 'domain', 'list', 'code')),
  CONSTRAINT events_domain_needs_domains CHECK (access <> 'domain' OR cardinality(allowed_domains) > 0),
  CONSTRAINT events_results_known CHECK (results_visibility IN ('private', 'voters', 'public')),
  CONSTRAINT events_window_order CHECK (opens_at IS NULL OR closes_at IS NULL OR closes_at > opens_at)
);
-- An event's address is unique across the platform, including deleted events, so an old link never
-- starts pointing at someone else's vote.
CREATE UNIQUE INDEX events_slug_key ON events (slug);
CREATE INDEX events_by_state ON events (organization_id, state) WHERE deleted_at IS NULL;

CREATE TABLE contests (
  organization_id  uuid NOT NULL,
  id               uuid NOT NULL DEFAULT gen_random_uuid(),
  event_id         uuid NOT NULL,
  title            text NOT NULL,
  description      text NOT NULL DEFAULT '',
  method           text NOT NULL DEFAULT 'single',
  min_choices      smallint NOT NULL DEFAULT 1,
  max_choices      smallint NOT NULL DEFAULT 1,
  max_score        smallint NOT NULL DEFAULT 5,
  allow_abstain    boolean NOT NULL DEFAULT false,
  position         integer NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  UNIQUE (organization_id, event_id, id),
  FOREIGN KEY (organization_id, event_id) REFERENCES events (organization_id, id) ON DELETE CASCADE,
  CONSTRAINT contests_title_length CHECK (length(title) BETWEEN 1 AND 160),
  CONSTRAINT contests_method_known CHECK (method IN ('single', 'multiple', 'yes_no', 'ranked', 'score')),
  CONSTRAINT contests_choices CHECK (min_choices >= 1 AND max_choices >= min_choices AND max_choices <= 100),
  CONSTRAINT contests_one_choice CHECK (method NOT IN ('single', 'yes_no') OR (min_choices = 1 AND max_choices = 1)),
  CONSTRAINT contests_score_range CHECK (max_score BETWEEN 2 AND 10)
);
CREATE INDEX contests_by_event ON contests (organization_id, event_id, position);

CREATE TABLE options (
  organization_id  uuid NOT NULL,
  id               uuid NOT NULL DEFAULT gen_random_uuid(),
  event_id         uuid NOT NULL,
  contest_id       uuid NOT NULL,
  name             text NOT NULL,
  subtitle         text NOT NULL DEFAULT '',
  description      text NOT NULL DEFAULT '',
  image_path       text,
  position         integer NOT NULL DEFAULT 0,
  withdrawn_at     timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  UNIQUE (organization_id, contest_id, id),
  FOREIGN KEY (organization_id, event_id, contest_id)
    REFERENCES contests (organization_id, event_id, id) ON DELETE CASCADE,
  CONSTRAINT options_name_length CHECK (length(name) BETWEEN 1 AND 160)
);
CREATE INDEX options_by_contest ON options (organization_id, contest_id, position);

-- The voter list, used by the 'list' and 'code' kinds of access. A code is stored only as a hash.
CREATE TABLE voters (
  organization_id  uuid NOT NULL,
  id               uuid NOT NULL DEFAULT gen_random_uuid(),
  event_id         uuid NOT NULL,
  name             text NOT NULL DEFAULT '',
  email            text,
  group_label      text NOT NULL DEFAULT '',
  code_hash        text,
  code_hint        text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  UNIQUE (organization_id, event_id, id),
  FOREIGN KEY (organization_id, event_id) REFERENCES events (organization_id, id) ON DELETE CASCADE,
  CONSTRAINT voters_identified CHECK (email IS NOT NULL OR code_hash IS NOT NULL),
  CONSTRAINT voters_email_lower CHECK (email IS NULL OR (email = lower(email) AND position('@' IN email) > 1))
);
CREATE UNIQUE INDEX voters_email_key ON voters (organization_id, event_id, email) WHERE email IS NOT NULL;
CREATE UNIQUE INDEX voters_code_key ON voters (organization_id, event_id, code_hash) WHERE code_hash IS NOT NULL;

-- Who has voted. Never refers to a ballot.
CREATE TABLE participations (
  organization_id  uuid NOT NULL,
  id               uuid NOT NULL DEFAULT gen_random_uuid(),
  event_id         uuid NOT NULL,
  voter_key        text NOT NULL,
  voter_id         uuid,
  user_id          uuid,
  email            text,
  voted_at         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, event_id) REFERENCES events (organization_id, id),
  FOREIGN KEY (organization_id, event_id, voter_id) REFERENCES voters (organization_id, event_id, id),
  -- The "one voter, one ballot" guarantee.
  CONSTRAINT participations_once UNIQUE (organization_id, event_id, voter_key)
);
CREATE INDEX participations_by_time ON participations (organization_id, event_id, voted_at);

-- No voter column and no timestamp, on purpose.
CREATE TABLE ballots (
  organization_id  uuid NOT NULL,
  id               uuid NOT NULL DEFAULT gen_random_uuid(),
  event_id         uuid NOT NULL,
  -- Hash of the receipt code shown to the voter, so they can check their ballot was kept.
  receipt_hash     text NOT NULL,
  PRIMARY KEY (organization_id, id),
  UNIQUE (organization_id, event_id, id),
  FOREIGN KEY (organization_id, event_id) REFERENCES events (organization_id, id),
  CONSTRAINT ballots_receipt_unique UNIQUE (organization_id, event_id, receipt_hash)
);

CREATE TABLE ballot_selections (
  organization_id  uuid NOT NULL,
  id               uuid NOT NULL DEFAULT gen_random_uuid(),
  event_id         uuid NOT NULL,
  ballot_id        uuid NOT NULL,
  contest_id       uuid NOT NULL,
  -- Null means the voter abstained from this contest.
  option_id        uuid,
  rank             smallint,
  score            smallint,
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, event_id, ballot_id) REFERENCES ballots (organization_id, event_id, id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id, event_id, contest_id) REFERENCES contests (organization_id, event_id, id),
  FOREIGN KEY (organization_id, contest_id, option_id) REFERENCES options (organization_id, contest_id, id)
);
CREATE UNIQUE INDEX ballot_selections_option_once ON ballot_selections (organization_id, ballot_id, option_id)
  WHERE option_id IS NOT NULL;
CREATE INDEX ballot_selections_by_contest ON ballot_selections (organization_id, event_id, contest_id, option_id);

-- ============================================================
-- Rules that hold however the row is written
-- ============================================================

CREATE FUNCTION events_guard() RETURNS trigger LANGUAGE plpgsql AS $$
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
  -- Who may vote, and what the vote is called, are fixed once voting has opened.
  IF OLD.state NOT IN ('draft', 'scheduled') AND (
       OLD.name <> NEW.name OR OLD.access <> NEW.access OR OLD.allowed_domains <> NEW.allowed_domains
       OR OLD.slug <> NEW.slug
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
CREATE TRIGGER events_guard BEFORE UPDATE ON events FOR EACH ROW EXECUTE FUNCTION events_guard();

-- Contests and options can be added, changed or removed only before voting opens. The one exception is
-- withdrawing an option, which keeps every ballot already cast for it.
CREATE FUNCTION ballot_structure_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_org uuid := coalesce(NEW.organization_id, OLD.organization_id);
  v_event uuid := coalesce(NEW.event_id, OLD.event_id);
  v_state text;
BEGIN
  SELECT state INTO v_state FROM events WHERE organization_id = v_org AND id = v_event;
  IF v_state IS NULL OR v_state IN ('draft', 'scheduled') THEN RETURN coalesce(NEW, OLD); END IF;
  IF TG_TABLE_NAME = 'options' AND TG_OP = 'UPDATE' AND v_state <> 'finalized'
     AND (to_jsonb(NEW) - 'withdrawn_at') = (to_jsonb(OLD) - 'withdrawn_at') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'The ballot is locked once voting has opened' USING ERRCODE = 'check_violation';
END
$$;
CREATE TRIGGER contests_locked BEFORE INSERT OR UPDATE OR DELETE ON contests
  FOR EACH ROW EXECUTE FUNCTION ballot_structure_guard();
CREATE TRIGGER options_locked BEFORE INSERT OR UPDATE OR DELETE ON options
  FOR EACH ROW EXECUTE FUNCTION ballot_structure_guard();

-- ============================================================
-- Row level security
-- ============================================================

ALTER TABLE events             ENABLE ROW LEVEL SECURITY;
ALTER TABLE contests           ENABLE ROW LEVEL SECURITY;
ALTER TABLE options            ENABLE ROW LEVEL SECURITY;
ALTER TABLE voters             ENABLE ROW LEVEL SECURITY;
ALTER TABLE participations     ENABLE ROW LEVEL SECURITY;
ALTER TABLE ballots            ENABLE ROW LEVEL SECURITY;
ALTER TABLE ballot_selections  ENABLE ROW LEVEL SECURITY;
ALTER TABLE events             FORCE ROW LEVEL SECURITY;
ALTER TABLE contests           FORCE ROW LEVEL SECURITY;
ALTER TABLE options            FORCE ROW LEVEL SECURITY;
ALTER TABLE voters             FORCE ROW LEVEL SECURITY;
ALTER TABLE participations     FORCE ROW LEVEL SECURITY;
ALTER TABLE ballots            FORCE ROW LEVEL SECURITY;
ALTER TABLE ballot_selections  FORCE ROW LEVEL SECURITY;

-- A public visitor may look up one event by its address, and then sees only that organization.
CREATE POLICY events_read ON events FOR SELECT USING (
  organization_id = app_organization_id()
  OR (slug = current_setting('app.public_slug', true) AND state <> 'draft' AND deleted_at IS NULL)
);
CREATE POLICY events_insert ON events FOR INSERT WITH CHECK (organization_id = app_organization_id());
CREATE POLICY events_update ON events FOR UPDATE
  USING (organization_id = app_organization_id()) WITH CHECK (organization_id = app_organization_id());

CREATE POLICY contests_all ON contests
  USING (organization_id = app_organization_id()) WITH CHECK (organization_id = app_organization_id());
CREATE POLICY options_all ON options
  USING (organization_id = app_organization_id()) WITH CHECK (organization_id = app_organization_id());
CREATE POLICY voters_all ON voters
  USING (organization_id = app_organization_id()) WITH CHECK (organization_id = app_organization_id());
CREATE POLICY participations_all ON participations
  USING (organization_id = app_organization_id()) WITH CHECK (organization_id = app_organization_id());
CREATE POLICY ballots_all ON ballots
  USING (organization_id = app_organization_id()) WITH CHECK (organization_id = app_organization_id());
CREATE POLICY ballot_selections_all ON ballot_selections
  USING (organization_id = app_organization_id()) WITH CHECK (organization_id = app_organization_id());

-- Events are soft deleted. Participations, ballots and selections are written once and never edited:
-- the application role may add and read them, nothing else.
GRANT SELECT, INSERT, UPDATE ON events TO voting_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON contests, options, voters TO voting_app;
GRANT SELECT, INSERT ON participations, ballots, ballot_selections TO voting_app;

-- ============================================================
-- Casting a ballot
-- ============================================================
-- Runs with the caller's rights, inside the organization's context. The caller passes who the person is
-- (already verified by the server); eligibility, completeness and the one-vote rule are decided here.
-- p_selections: [{"contestId": uuid, "optionId": uuid | null, "rank": int?, "score": int?}]
-- Returns: ok | not_found | not_open | sign_in | not_eligible | already_voted | invalid_ballot

CREATE FUNCTION cast_ballot(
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
-- Sealing
-- ============================================================
-- While voting is open, a participation and its ballot are written by the same transaction, which
-- someone with direct database access could match. Sealing deletes every ballot of a closed event and
-- writes it again, with new ids, in random order, in one transaction. Only the receipt hash and the
-- choices survive. Backups and database logs taken before sealing still hold the earlier link.

CREATE FUNCTION seal_event_rows(p_org uuid, p_event uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_all jsonb;
  v_item jsonb;
  v_ballot uuid;
  v_count integer := 0;
BEGIN
  PERFORM 1 FROM events
    WHERE organization_id = p_org AND id = p_event AND state = 'closed' AND sealed_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN -1; END IF;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'receipt', b.receipt_hash,
           'picks', (SELECT coalesce(jsonb_agg(jsonb_build_object(
                       'c', s.contest_id, 'o', s.option_id, 'r', s.rank, 's', s.score) ORDER BY random()), '[]'::jsonb)
                      FROM ballot_selections s
                     WHERE s.organization_id = p_org AND s.ballot_id = b.id)
         ) ORDER BY random()), '[]'::jsonb)
    INTO v_all
    FROM ballots b WHERE b.organization_id = p_org AND b.event_id = p_event;

  DELETE FROM ballot_selections WHERE organization_id = p_org AND event_id = p_event;
  DELETE FROM ballots WHERE organization_id = p_org AND event_id = p_event;

  FOR v_item IN SELECT * FROM jsonb_array_elements(v_all) LOOP
    v_ballot := gen_random_uuid();
    INSERT INTO ballots (organization_id, id, event_id, receipt_hash)
    VALUES (p_org, v_ballot, p_event, v_item ->> 'receipt');
    INSERT INTO ballot_selections (organization_id, event_id, ballot_id, contest_id, option_id, rank, score)
    SELECT p_org, p_event, v_ballot, (x ->> 'c')::uuid, (x ->> 'o')::uuid, (x ->> 'r')::smallint, (x ->> 's')::smallint
      FROM jsonb_array_elements(v_item -> 'picks') x;
    v_count := v_count + 1;
  END LOOP;

  UPDATE events SET sealed_at = now() WHERE organization_id = p_org AND id = p_event;
  INSERT INTO audit_events (organization_id, action, entity, entity_id, data)
  VALUES (p_org, 'event.sealed', 'event', p_event::text, jsonb_build_object('ballots', v_count));
  RETURN v_count;
END
$$;

-- For a signed-in officer or the system, inside the organization's context.
CREATE FUNCTION seal_event(p_event uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF app_organization_id() IS NULL THEN RETURN -1; END IF;
  RETURN seal_event_rows(app_organization_id(), p_event);
END
$$;

-- Opens and closes events whose time has come, and seals the closed ones. Called by the scheduled job
-- and, for one event, whenever its pages are visited. An event only opens when its ballot is complete.
CREATE FUNCTION advance_events(p_event uuid DEFAULT NULL) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  e record;
  v_changed integer := 0;
  v_before text := current_setting('app.organization_id', true);
BEGIN
  FOR e IN
    SELECT organization_id, id, state, opens_at, closes_at, sealed_at FROM events
     WHERE deleted_at IS NULL AND (p_event IS NULL OR id = p_event)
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

GRANT EXECUTE ON FUNCTION cast_ballot(uuid, uuid, text, text, text, jsonb), seal_event(uuid), advance_events(uuid)
  TO voting_app;

-- ============================================================
-- Platform admin console
-- ============================================================
-- Every query that crosses organizations is a named SECURITY DEFINER function, called only after the
-- platform-admin check. None of them returns a ballot or a voter.

CREATE FUNCTION admin_stats()
RETURNS TABLE (
  organizations integer, suspended integer, users integer, new_organizations_7d integer, new_users_7d integer,
  ballots_30d integer, active_organizations_30d integer, free_plan integer, starter_plan integer, pro_plan integer
)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT
    (SELECT count(*)::integer FROM organizations WHERE deleted_at IS NULL),
    (SELECT count(*)::integer FROM organizations WHERE deleted_at IS NULL AND suspended_at IS NOT NULL),
    (SELECT count(*)::integer FROM users),
    (SELECT count(*)::integer FROM organizations WHERE deleted_at IS NULL AND created_at > now() - interval '7 days'),
    (SELECT count(*)::integer FROM users WHERE created_at > now() - interval '7 days'),
    (SELECT count(*)::integer FROM participations WHERE voted_at > now() - interval '30 days'),
    (SELECT count(DISTINCT organization_id)::integer FROM participations WHERE voted_at > now() - interval '30 days'),
    (SELECT count(*)::integer FROM organizations WHERE deleted_at IS NULL AND plan = 'free'),
    (SELECT count(*)::integer FROM organizations WHERE deleted_at IS NULL AND plan = 'starter'),
    (SELECT count(*)::integer FROM organizations WHERE deleted_at IS NULL AND plan = 'pro')
$$;

CREATE FUNCTION admin_list_organizations()
RETURNS TABLE (
  id uuid, name text, slug text, plan text, created_at timestamptz, suspended_at timestamptz, suspended_reason text,
  time_zone text, members integer, events integer, ballots_this_month integer, logo_path text, logo_updated_at timestamptz
)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT o.id, o.name, o.slug, o.plan, o.created_at, o.suspended_at, o.suspended_reason, o.time_zone,
         (SELECT count(*)::integer FROM memberships m WHERE m.organization_id = o.id AND m.deleted_at IS NULL),
         (SELECT count(*)::integer FROM events e WHERE e.organization_id = o.id AND e.deleted_at IS NULL),
         (SELECT count(*)::integer FROM participations p
           WHERE p.organization_id = o.id AND p.voted_at >= date_trunc('month', now())),
         o.logo_path, o.logo_updated_at
    FROM organizations o
   WHERE o.deleted_at IS NULL
   ORDER BY o.created_at DESC
   LIMIT 1000
$$;

CREATE FUNCTION admin_list_users()
RETURNS TABLE (id uuid, email text, full_name text, created_at timestamptz, organizations jsonb, avatar_url text)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT u.id, u.email, u.full_name, u.created_at,
         coalesce((
           SELECT jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name, 'slug', o.slug, 'role', m.role) ORDER BY o.name)
             FROM memberships m JOIN organizations o ON o.id = m.organization_id
            WHERE m.user_id = u.id AND m.deleted_at IS NULL AND o.deleted_at IS NULL), '[]'::jsonb),
         u.avatar_url
    FROM users u
   ORDER BY u.created_at DESC
   LIMIT 2000
$$;

CREATE FUNCTION admin_org_members(p_org uuid)
RETURNS TABLE (user_id uuid, email text, full_name text, role text, joined_at timestamptz, avatar_url text)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT u.id, u.email, u.full_name, m.role, m.created_at, u.avatar_url
    FROM memberships m JOIN users u ON u.id = m.user_id
   WHERE m.organization_id = p_org AND m.deleted_at IS NULL
   ORDER BY m.created_at
$$;

CREATE FUNCTION admin_org_activity(p_org uuid, p_limit integer)
RETURNS TABLE (action text, entity text, created_at timestamptz)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT a.action, a.entity, a.created_at FROM audit_events a
   WHERE a.organization_id = p_org ORDER BY a.created_at DESC LIMIT least(greatest(p_limit, 1), 50)
$$;

CREATE FUNCTION admin_set_plan(p_org uuid, p_plan text, p_admin text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE old_plan text;
BEGIN
  IF p_plan NOT IN ('free', 'starter', 'pro') THEN RETURN false; END IF;
  SELECT plan INTO old_plan FROM organizations WHERE id = p_org AND deleted_at IS NULL;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE organizations SET plan = p_plan, plan_changed_at = now() WHERE id = p_org;
  INSERT INTO platform_audit (admin_email, action, organization_id, data)
    VALUES (lower(p_admin), 'plan.changed', p_org, jsonb_build_object('from', old_plan, 'to', p_plan));
  RETURN true;
END $$;

-- Suspending blocks the organization's dashboard and its public voting pages. Nothing is deleted.
CREATE FUNCTION admin_set_suspended(p_org uuid, p_suspended boolean, p_reason text, p_admin text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE organizations
     SET suspended_at = CASE WHEN p_suspended THEN now() ELSE NULL END,
         suspended_reason = CASE WHEN p_suspended THEN left(nullif(btrim(p_reason), ''), 300) ELSE NULL END
   WHERE id = p_org AND deleted_at IS NULL;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO platform_audit (admin_email, action, organization_id, data)
    VALUES (lower(p_admin), CASE WHEN p_suspended THEN 'organization.suspended' ELSE 'organization.unsuspended' END, p_org,
            jsonb_build_object('reason', CASE WHEN p_suspended THEN left(nullif(btrim(p_reason), ''), 300) END));
  RETURN true;
END $$;

CREATE FUNCTION admin_platform_audit(p_limit integer)
RETURNS TABLE (admin_email text, action text, organization_id uuid, organization_name text, data jsonb, created_at timestamptz)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT a.admin_email, a.action, a.organization_id, o.name, a.data, a.created_at
    FROM platform_audit a LEFT JOIN organizations o ON o.id = a.organization_id
   ORDER BY a.created_at DESC LIMIT least(greatest(p_limit, 1), 200)
$$;

GRANT EXECUTE ON FUNCTION admin_stats(), admin_list_organizations(), admin_list_users(), admin_org_members(uuid),
  admin_org_activity(uuid, integer), admin_set_plan(uuid, text, text), admin_set_suspended(uuid, boolean, text, text),
  admin_platform_audit(integer) TO voting_app;
