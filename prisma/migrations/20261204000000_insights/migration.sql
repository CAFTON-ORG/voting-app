-- Journey funnels for the platform admin.
--
-- The voter journey needs two counts the app did not keep: how often an event's public page is opened, and how often
-- its ballot is. They are kept as totals per event per day, never per person or per visit, so they cannot be tied to
-- anyone, let alone to a ballot (ADR 0013). Ballots cast come from participations, as before.

CREATE TABLE funnel_counts (
  organization_id uuid    NOT NULL REFERENCES organizations (id),
  event_id        uuid    NOT NULL,
  step            text    NOT NULL,
  day             date    NOT NULL,
  count           integer NOT NULL DEFAULT 0,
  PRIMARY KEY (organization_id, event_id, step, day),
  FOREIGN KEY (organization_id, event_id) REFERENCES events (organization_id, id) ON DELETE CASCADE,
  CONSTRAINT funnel_counts_step_known CHECK (step IN ('page', 'ballot')),
  CONSTRAINT funnel_counts_positive CHECK (count >= 0)
);

ALTER TABLE funnel_counts ENABLE ROW LEVEL SECURITY;
ALTER TABLE funnel_counts FORCE ROW LEVEL SECURITY;
CREATE POLICY funnel_counts_read ON funnel_counts FOR SELECT USING (organization_id = app_organization_id());

-- Adds one to today's count for an event. The only way counts are written: public pages have no organization set, and
-- this needs none. A draft or deleted event, or an unknown step, is ignored.
CREATE FUNCTION count_funnel_step(p_event uuid, p_step text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO funnel_counts (organization_id, event_id, step, day, count)
  SELECT e.organization_id, e.id, p_step, (now() AT TIME ZONE 'UTC')::date, 1
    FROM events e
   WHERE e.id = p_event AND e.deleted_at IS NULL AND e.state <> 'draft' AND p_step IN ('page', 'ballot')
  ON CONFLICT (organization_id, event_id, step, day) DO UPDATE SET count = funnel_counts.count + 1;
$$;

-- The organizer journey: of the organizations created in the last p_days (all of them when NULL), how many went on to
-- each step. Each step counts organizations that also passed the steps before it, so the funnel only narrows.
CREATE FUNCTION admin_organizer_funnel(p_days integer)
RETURNS TABLE (step text, organizations integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH cohort AS (
    SELECT o.id, o.plan FROM organizations o
     WHERE o.deleted_at IS NULL AND (p_days IS NULL OR o.created_at > now() - make_interval(days => p_days))
  ), progress AS (
    SELECT c.id,
           EXISTS (SELECT 1 FROM events e WHERE e.organization_id = c.id AND e.deleted_at IS NULL) AS built,
           EXISTS (SELECT 1 FROM events e WHERE e.organization_id = c.id AND e.deleted_at IS NULL
                     AND e.state IN ('open', 'paused', 'closed', 'finalized')) AS opened,
           EXISTS (SELECT 1 FROM participations p WHERE p.organization_id = c.id) AS voted,
           EXISTS (SELECT 1 FROM events e WHERE e.organization_id = c.id AND e.deleted_at IS NULL
                     AND e.state = 'finalized') AS finalized,
           c.plan <> 'free' AS paid
      FROM cohort c
  )
  SELECT 'created', count(*)::integer FROM progress
  UNION ALL SELECT 'built', count(*) FILTER (WHERE built)::integer FROM progress
  UNION ALL SELECT 'opened', count(*) FILTER (WHERE built AND opened)::integer FROM progress
  UNION ALL SELECT 'voted', count(*) FILTER (WHERE built AND opened AND voted)::integer FROM progress
  UNION ALL SELECT 'finalized', count(*) FILTER (WHERE built AND opened AND voted AND finalized)::integer FROM progress
  UNION ALL SELECT 'paid', count(*) FILTER (WHERE built AND opened AND voted AND finalized AND paid)::integer FROM progress;
$$;

-- People who signed up in the window, and how many of them belong to an organization.
CREATE FUNCTION admin_signup_funnel(p_days integer)
RETURNS TABLE (signed_up integer, joined integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT count(*)::integer,
         count(*) FILTER (WHERE EXISTS (
           SELECT 1 FROM memberships m WHERE m.user_id = u.id AND m.deleted_at IS NULL))::integer
    FROM users u
   WHERE p_days IS NULL OR u.created_at > now() - make_interval(days => p_days);
$$;

-- The voter journey over the last p_days (all time when NULL): event page opened, ballot opened, ballot cast. Totals
-- across the platform, and per event for the events with the most page views.
CREATE FUNCTION admin_voter_funnel(p_days integer, p_limit integer DEFAULT 10)
RETURNS TABLE (
  event_id uuid, event_name text, organization_name text, page_views integer, ballot_views integer, ballots integer
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH since AS (
    SELECT CASE WHEN p_days IS NULL THEN '-infinity'::timestamptz ELSE now() - make_interval(days => p_days) END AS t
  ), counts AS (
    SELECT f.event_id,
           sum(f.count) FILTER (WHERE f.step = 'page')::integer AS page_views,
           sum(f.count) FILTER (WHERE f.step = 'ballot')::integer AS ballot_views
      FROM funnel_counts f, since
     WHERE f.day >= (since.t AT TIME ZONE 'UTC')::date
     GROUP BY f.event_id
  ), cast_ballots AS (
    SELECT p.event_id, count(*)::integer AS ballots
      FROM participations p, since
     WHERE p.voted_at >= since.t
     GROUP BY p.event_id
  ), joined AS (
    SELECT e.id, e.name, o.name AS organization_name,
           coalesce(c.page_views, 0) AS page_views, coalesce(c.ballot_views, 0) AS ballot_views,
           coalesce(b.ballots, 0) AS ballots
      FROM events e
      JOIN organizations o ON o.id = e.organization_id
      LEFT JOIN counts c ON c.event_id = e.id
      LEFT JOIN cast_ballots b ON b.event_id = e.id
     WHERE e.deleted_at IS NULL AND (c.event_id IS NOT NULL OR b.event_id IS NOT NULL)
  )
  -- First row: the platform total (no event). Then the busiest events.
  (SELECT NULL::uuid, NULL::text, NULL::text,
          coalesce(sum(page_views), 0)::integer, coalesce(sum(ballot_views), 0)::integer, coalesce(sum(ballots), 0)::integer
     FROM joined)
  UNION ALL
  (SELECT id, name, organization_name, page_views, ballot_views, ballots
     FROM joined ORDER BY page_views DESC, ballots DESC LIMIT p_limit);
$$;

-- Organizations and people per day over the last p_days, for the trend lines on the admin overview.
CREATE FUNCTION admin_daily_growth(p_days integer)
RETURNS TABLE (day date, organizations integer, users integer, ballots integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT d::date,
         (SELECT count(*)::integer FROM organizations o WHERE o.deleted_at IS NULL AND o.created_at::date = d::date),
         (SELECT count(*)::integer FROM users u WHERE u.created_at::date = d::date),
         (SELECT count(*)::integer FROM participations p WHERE p.voted_at::date = d::date)
    FROM generate_series((now() - make_interval(days => p_days - 1))::date, now()::date, interval '1 day') d
   ORDER BY 1;
$$;

GRANT SELECT ON funnel_counts TO voting_app;
GRANT EXECUTE ON FUNCTION count_funnel_step(uuid, text), admin_organizer_funnel(integer), admin_signup_funnel(integer),
  admin_voter_funnel(integer, integer), admin_daily_growth(integer) TO voting_app;
