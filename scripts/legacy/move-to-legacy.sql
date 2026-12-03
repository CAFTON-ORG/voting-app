-- Step 1 of reusing the first voting app's database: move its tables, types and function out of `public` into a
-- `legacy` schema, exactly as they are. Nothing is changed or deleted; rows, keys and policies move with their tables.
-- Afterwards `public` is free for this app's migrations, and the old rows are read from `legacy` by import.sql.
--
-- The old app stops working once this runs: turn it off first. To undo, move everything back with SET SCHEMA public.
-- Run with `node scripts/legacy/run.mjs move` (a dry run that rolls back) and then with `--commit`.

DO $$
BEGIN
  IF to_regnamespace('legacy') IS NOT NULL THEN
    RAISE EXCEPTION 'A "legacy" schema already exists: the move has been done before.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'events' AND column_name = 'eligibility_mode'
  ) THEN
    RAISE EXCEPTION 'public.events is not the first voting app''s table: this is not its database.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.events WHERE state::text IN ('OPEN', 'PAUSED')) THEN
    RAISE EXCEPTION 'An event is still open or paused in the old app. Close it there first.';
  END IF;
END
$$;

CREATE SCHEMA legacy;
COMMENT ON SCHEMA legacy IS 'The first voting app''s tables, kept as they were when this app took over the database.';

ALTER TABLE public._prisma_migrations SET SCHEMA legacy;
ALTER TABLE public.admin_users SET SCHEMA legacy;
ALTER TABLE public.admin_invitations SET SCHEMA legacy;
ALTER TABLE public.events SET SCHEMA legacy;
ALTER TABLE public.candidate_categories SET SCHEMA legacy;
ALTER TABLE public.candidates SET SCHEMA legacy;
ALTER TABLE public.voter_participations SET SCHEMA legacy;
ALTER TABLE public.ballots SET SCHEMA legacy;
ALTER TABLE public.ballot_selections SET SCHEMA legacy;
ALTER TABLE public.voting_access_codes SET SCHEMA legacy;
ALTER TABLE public.audit_logs SET SCHEMA legacy;

ALTER TYPE public.eligibility_mode SET SCHEMA legacy;
ALTER TYPE public.event_state SET SCHEMA legacy;
ALTER TYPE public.admin_role SET SCHEMA legacy;
ALTER TYPE public.invitation_status SET SCHEMA legacy;
ALTER TYPE public.access_code_status SET SCHEMA legacy;

-- The old voting function, so it is not mistaken for this app's cast_ballot (different arguments).
DO $$
DECLARE
  f regprocedure;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'cast_ballot'
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET SCHEMA legacy', f);
  END LOOP;
END
$$;

-- Supabase's browser API serves `public` only, so the old rows leave it. Taken away by name as well, in case the API
-- is ever pointed at more schemas. Only the database owner keeps access.
REVOKE ALL ON SCHEMA legacy FROM PUBLIC;
DO $$
DECLARE
  r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated', 'voting_app'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON SCHEMA legacy FROM %I', r);
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA legacy FROM %I', r);
      EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA legacy FROM %I', r);
    END IF;
  END LOOP;
END
$$;
