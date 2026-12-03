-- Names and Google photos for the "Who voted" list. A person's profile row is only readable to themselves and to the
-- members of organizations they belong to, so an organization could not see who its voters are by name. This returns
-- the name and photo of the given people, and only of those who voted in the active organization's events. Never what
-- they chose: participations are not linked to ballots (ADR 0013).
CREATE FUNCTION voter_profiles(p_users uuid[])
RETURNS TABLE (id uuid, full_name text, avatar_url text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT u.id, u.full_name, u.avatar_url
    FROM users u
   WHERE u.id = ANY (p_users)
     AND EXISTS (
       SELECT 1 FROM participations p
        WHERE p.user_id = u.id AND p.organization_id = app_organization_id()
     );
$$;

GRANT EXECUTE ON FUNCTION voter_profiles(uuid[]) TO voting_app;
