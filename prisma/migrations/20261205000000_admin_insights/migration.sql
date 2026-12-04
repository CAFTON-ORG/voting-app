-- Platform admin insights: how many organizations received a ballot in a period and in the period before it, so the
-- overview can show the change. Counts only, read across organizations like the other admin_* functions (ADR 0011).

CREATE FUNCTION admin_active_organizations(p_days integer)
RETURNS TABLE (current_period integer, previous_period integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    (SELECT count(DISTINCT organization_id)::integer FROM participations
      WHERE voted_at > now() - make_interval(days => p_days)),
    (SELECT count(DISTINCT organization_id)::integer FROM participations
      WHERE voted_at > now() - make_interval(days => p_days * 2)
        AND voted_at <= now() - make_interval(days => p_days));
$$;

REVOKE ALL ON FUNCTION admin_active_organizations(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION admin_active_organizations(integer) TO voting_app;
