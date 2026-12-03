-- Logos and choice photos, kept in Supabase Storage (bucket "voting-media"). The database only remembers where
-- they are. Files live under "<organization id>/", the bucket is public for reading (a voting page must show them
-- to anyone), and only people who edit that organization may add, replace or delete files in its folder. The app
-- also checks the file type and size before uploading; the bucket enforces the same limits again.

ALTER TABLE organizations ADD CONSTRAINT organizations_logo_path_shape CHECK (
  logo_path IS NULL OR logo_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[A-Za-z0-9._-]{1,100}$'
);
ALTER TABLE options ADD CONSTRAINT options_image_path_shape CHECK (
  image_path IS NULL OR image_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[A-Za-z0-9._-]{1,100}$'
);

-- The storage part only runs where Supabase's "storage" and "auth" schemas exist, so the same migrations still
-- apply to a plain Postgres (local tests, CI).
DO $migration$
BEGIN
  IF to_regnamespace('storage') IS NULL OR to_regnamespace('auth') IS NULL THEN
    RAISE NOTICE 'Supabase storage is not available here; skipping the voting-media bucket.';
    RETURN;
  END IF;

  INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  VALUES ('voting-media', 'voting-media', true, 1048576, ARRAY['image/png', 'image/jpeg', 'image/webp'])
  ON CONFLICT (id) DO UPDATE
    SET public = EXCLUDED.public, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

  -- Whether the signed-in Supabase user edits the organization whose id is the first folder of a storage path. A
  -- function (not a subquery in the policy) because the storage role cannot read our tables directly.
  EXECUTE $f$
    CREATE FUNCTION is_organization_editor(org text) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $body$
      SELECT EXISTS (
        SELECT 1 FROM memberships m
         WHERE m.user_id = auth.uid() AND m.organization_id::text = org
           AND m.role IN ('owner', 'manager', 'officer') AND m.deleted_at IS NULL
      )
    $body$
  $f$;
  REVOKE ALL ON FUNCTION is_organization_editor(text) FROM PUBLIC;
  GRANT EXECUTE ON FUNCTION is_organization_editor(text) TO authenticated;

  CREATE POLICY voting_media_insert ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'voting-media' AND is_organization_editor((storage.foldername(name))[1]));
  CREATE POLICY voting_media_update ON storage.objects FOR UPDATE TO authenticated
    USING (bucket_id = 'voting-media' AND is_organization_editor((storage.foldername(name))[1]))
    WITH CHECK (bucket_id = 'voting-media' AND is_organization_editor((storage.foldername(name))[1]));
  CREATE POLICY voting_media_delete ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id = 'voting-media' AND is_organization_editor((storage.foldername(name))[1]));
END
$migration$;
