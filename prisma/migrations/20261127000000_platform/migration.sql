-- Platform foundation: organizations, members, invitations, activity and the platform admin console.
--
-- Every tenant table carries organization_id, has row level security that follows the
-- transaction-local setting app.organization_id, and is reached by the application only through the
-- voting_app role, which cannot bypass row level security.
--
-- Settings the application sets inside each transaction (see src/server/tenant-context.ts):
--   app.user_id           the signed-in user (uuid), '' when anonymous
--   app.organization_id   the active organization (uuid), '' when none
--   app.public_slug       the event address a public visitor is looking up, '' otherwise
-- An unset or empty setting matches no rows, so a forgotten setting fails closed.

-- Nothing here is reachable through a public API role. Postgres lets everyone execute a new function by
-- default, and Supabase grants its public roles access to new objects; take both away before creating any.
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
DO $$
DECLARE
  v_role text;
BEGIN
  FOREACH v_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = v_role) THEN
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', v_role);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', v_role);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM %I', v_role);
    END IF;
  END LOOP;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'voting_app') THEN
    CREATE ROLE voting_app NOLOGIN NOBYPASSRLS;
  END IF;
END
$$;

CREATE FUNCTION app_user_id() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;

CREATE FUNCTION app_organization_id() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT nullif(current_setting('app.organization_id', true), '')::uuid $$;

-- Platform table: one row per person, id = the auth provider's user id.
CREATE TABLE users (
  id          uuid PRIMARY KEY,
  email       text NOT NULL,
  full_name   text,
  avatar_url  text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT users_email_lower CHECK (email = lower(email)),
  CONSTRAINT users_avatar_https CHECK (avatar_url IS NULL OR (avatar_url LIKE 'https://%' AND length(avatar_url) <= 600))
);
CREATE UNIQUE INDEX users_email_key ON users (email);

CREATE TABLE organizations (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug              text NOT NULL,
  name              text NOT NULL,
  time_zone         text NOT NULL DEFAULT 'Asia/Manila',
  -- The organization's public website settings.
  site              jsonb NOT NULL DEFAULT '{}',
  logo_path         text,
  logo_updated_at   timestamptz,
  plan              text NOT NULL DEFAULT 'free',
  plan_changed_at   timestamptz,
  suspended_at      timestamptz,
  suspended_reason  text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz,
  CONSTRAINT organizations_slug_shape CHECK (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$'),
  CONSTRAINT organizations_plan_known CHECK (plan IN ('free', 'starter', 'pro')),
  CONSTRAINT organizations_suspended_reason_length CHECK (suspended_reason IS NULL OR length(suspended_reason) <= 300)
);
CREATE UNIQUE INDEX organizations_slug_key ON organizations (slug);

CREATE TABLE memberships (
  organization_id  uuid NOT NULL REFERENCES organizations (id),
  id               uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES users (id),
  role             text NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz,
  PRIMARY KEY (organization_id, id),
  CONSTRAINT memberships_role_known CHECK (role IN ('owner', 'manager', 'officer', 'auditor'))
);
-- One live membership per person per organization.
CREATE UNIQUE INDEX memberships_user_key ON memberships (organization_id, user_id) WHERE deleted_at IS NULL;
CREATE INDEX memberships_by_user ON memberships (user_id);

-- Append-only: the application role gets INSERT and SELECT only.
CREATE TABLE audit_events (
  organization_id  uuid NOT NULL REFERENCES organizations (id),
  id               uuid NOT NULL DEFAULT gen_random_uuid(),
  actor_user_id    uuid REFERENCES users (id),
  action           text NOT NULL,
  entity           text NOT NULL,
  entity_id        text,
  data             jsonb NOT NULL DEFAULT '{}',
  created_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id)
);
CREATE INDEX audit_events_by_time ON audit_events (organization_id, created_at DESC);
CREATE INDEX audit_events_by_entity ON audit_events (organization_id, entity, entity_id, created_at DESC);

-- Invitations. Only a SHA-256 hash of the token is stored. RLS is enabled but not forced: the invitee,
-- who belongs to no organization yet, goes through the SECURITY DEFINER functions below.
CREATE TABLE invitations (
  organization_id uuid NOT NULL REFERENCES organizations (id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  email           text NOT NULL,
  role            text NOT NULL,
  token_hash      text NOT NULL,
  invited_by      uuid REFERENCES users (id),
  expires_at      timestamptz NOT NULL,
  accepted_at     timestamptz,
  revoked_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, id),
  CONSTRAINT invitations_token_unique UNIQUE (token_hash),
  CONSTRAINT invitations_role_known CHECK (role IN ('owner', 'manager', 'officer', 'auditor')),
  CONSTRAINT invitations_email_shape CHECK (email = lower(email) AND length(email) BETWEEN 3 AND 254 AND position('@' IN email) > 1)
);
CREATE UNIQUE INDEX invitations_open ON invitations (organization_id, email)
  WHERE accepted_at IS NULL AND revoked_at IS NULL;

ALTER TABLE users          ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations  ENABLE ROW LEVEL SECURITY;
ALTER TABLE memberships    ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events   ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitations    ENABLE ROW LEVEL SECURITY;
ALTER TABLE users          FORCE ROW LEVEL SECURITY;
ALTER TABLE organizations  FORCE ROW LEVEL SECURITY;
ALTER TABLE memberships    FORCE ROW LEVEL SECURITY;
ALTER TABLE audit_events   FORCE ROW LEVEL SECURITY;

-- A person sees themselves, and the members of the active organization.
CREATE POLICY users_read ON users FOR SELECT
  USING (
    id = app_user_id()
    OR id IN (SELECT user_id FROM memberships WHERE organization_id = app_organization_id())
  );
CREATE POLICY users_create ON users FOR INSERT WITH CHECK (id = app_user_id());
CREATE POLICY users_update ON users FOR UPDATE USING (id = app_user_id()) WITH CHECK (id = app_user_id());

-- Organizations: visible when active or when the person is a member (for the organization switcher).
CREATE POLICY organizations_read ON organizations FOR SELECT
  USING (
    id = app_organization_id()
    OR id IN (SELECT organization_id FROM memberships WHERE user_id = app_user_id() AND deleted_at IS NULL)
    -- A public visitor looking up an organization's website by its address.
    OR slug = current_setting('app.public_slug', true)
  );
CREATE POLICY organizations_create ON organizations FOR INSERT WITH CHECK (app_user_id() IS NOT NULL);
CREATE POLICY organizations_update ON organizations FOR UPDATE
  USING (id = app_organization_id()) WITH CHECK (id = app_organization_id());

CREATE POLICY memberships_read ON memberships FOR SELECT
  USING (organization_id = app_organization_id() OR user_id = app_user_id());
CREATE POLICY memberships_write ON memberships FOR INSERT
  WITH CHECK (organization_id = app_organization_id());
CREATE POLICY memberships_update ON memberships FOR UPDATE
  USING (organization_id = app_organization_id()) WITH CHECK (organization_id = app_organization_id());

CREATE POLICY audit_events_read ON audit_events FOR SELECT USING (organization_id = app_organization_id());
CREATE POLICY audit_events_write ON audit_events FOR INSERT WITH CHECK (organization_id = app_organization_id());

CREATE POLICY invitations_read ON invitations FOR SELECT USING (organization_id = app_organization_id());
CREATE POLICY invitations_write ON invitations FOR INSERT WITH CHECK (organization_id = app_organization_id());
CREATE POLICY invitations_update ON invitations FOR UPDATE
  USING (organization_id = app_organization_id()) WITH CHECK (organization_id = app_organization_id());

GRANT USAGE ON SCHEMA public TO voting_app;
GRANT SELECT, INSERT, UPDATE ON users, organizations, memberships, invitations TO voting_app;
GRANT SELECT, INSERT ON audit_events TO voting_app;
GRANT EXECUTE ON FUNCTION app_user_id(), app_organization_id() TO voting_app;

-- What the invitation page shows before anyone is signed in or has accepted.
CREATE FUNCTION invitation_preview(p_hash text)
RETURNS TABLE (organization_name text, email text, role text, status text)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT o.name, i.email, i.role,
         CASE WHEN i.accepted_at IS NOT NULL THEN 'accepted'
              WHEN i.revoked_at IS NOT NULL THEN 'revoked'
              WHEN i.expires_at <= now() THEN 'expired'
              ELSE 'pending' END
    FROM invitations i JOIN organizations o ON o.id = i.organization_id
   WHERE i.token_hash = p_hash AND o.deleted_at IS NULL
$$;

-- Accepts for the signed-in person. Their verified email must equal the invited one.
CREATE FUNCTION invitation_accept(p_hash text, p_user uuid, p_email text, p_name text)
RETURNS TABLE (outcome text, organization_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
DECLARE
  inv invitations%ROWTYPE;
BEGIN
  SELECT * INTO inv FROM invitations WHERE token_hash = p_hash FOR UPDATE;
  IF NOT FOUND THEN RETURN QUERY SELECT 'not_found'::text, NULL::uuid; RETURN; END IF;
  IF inv.accepted_at IS NOT NULL OR inv.revoked_at IS NOT NULL THEN
    RETURN QUERY SELECT 'used'::text, NULL::uuid; RETURN;
  END IF;
  IF inv.expires_at <= now() THEN RETURN QUERY SELECT 'expired'::text, NULL::uuid; RETURN; END IF;
  IF lower(p_email) <> inv.email THEN RETURN QUERY SELECT 'wrong_email'::text, NULL::uuid; RETURN; END IF;

  INSERT INTO users (id, email, full_name) VALUES (p_user, lower(p_email), nullif(p_name, ''))
    ON CONFLICT DO NOTHING;
  IF NOT EXISTS (
    SELECT 1 FROM memberships m
     WHERE m.organization_id = inv.organization_id AND m.user_id = p_user AND m.deleted_at IS NULL
  ) THEN
    INSERT INTO memberships (organization_id, user_id, role) VALUES (inv.organization_id, p_user, inv.role);
  END IF;
  UPDATE invitations SET accepted_at = now()
   WHERE invitations.organization_id = inv.organization_id AND invitations.id = inv.id;
  INSERT INTO audit_events (organization_id, actor_user_id, action, entity, entity_id, data)
    VALUES (inv.organization_id, p_user, 'member.joined', 'member', p_user::text, jsonb_build_object('role', inv.role));
  RETURN QUERY SELECT 'ok'::text, inv.organization_id;
END
$$;

-- Open invitations for a signed-in person's verified email, so the app can offer to join.
CREATE FUNCTION invitations_pending_for(p_email text)
RETURNS TABLE (token_hash text, organization_name text, role text, expires_at timestamptz)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT i.token_hash, o.name, i.role, i.expires_at
    FROM invitations i JOIN organizations o ON o.id = i.organization_id
   WHERE i.email = lower(p_email)
     AND i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires_at > now()
     AND o.deleted_at IS NULL
   ORDER BY i.created_at DESC
$$;

-- A person may only set their own photo, and only through this function.
CREATE FUNCTION user_set_avatar(p_user uuid, p_url text)
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE users SET avatar_url = nullif(p_url, '')
   WHERE id = p_user AND avatar_url IS DISTINCT FROM nullif(p_url, '')
$$;

-- Who may open the platform admin screen (/admin) is data in the database. The app role cannot read the
-- table; it can only ask whether an email is on it. Add the first admin by hand, once:
--   INSERT INTO platform_admins (email) VALUES ('you@example.com');
CREATE TABLE platform_admins (
  email      text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT platform_admins_email_lower CHECK (email = lower(email) AND position('@' IN email) > 1)
);
ALTER TABLE platform_admins ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION is_platform_admin(p_email text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM platform_admins WHERE email = lower(p_email))
$$;

-- What platform admins did, newest first. Append-only; nothing in the app role can touch it.
CREATE TABLE platform_audit (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_email     text NOT NULL,
  action          text NOT NULL,
  organization_id uuid REFERENCES organizations (id),
  data            jsonb NOT NULL DEFAULT '{}',
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX platform_audit_by_time ON platform_audit (created_at DESC);
ALTER TABLE platform_audit ENABLE ROW LEVEL SECURITY;

GRANT EXECUTE ON FUNCTION
  invitation_preview(text), invitation_accept(text, uuid, text, text), invitations_pending_for(text),
  user_set_avatar(uuid, text), is_platform_admin(text)
TO voting_app;
