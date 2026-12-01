-- =============================================================================
-- SK TAPE BALL ACADEMY — MATCH IMAGES & ADMIN PROFILE NAME MIGRATION (UNEXECUTED)
-- =============================================================================
-- IMPORTANT:
--   - This SQL file has NOT been executed against any database.
--   - Run the read-only inspection queries in Section 1 first in your Supabase
--     SQL Editor, then review Section 2 and Section 3 before executing anything.
--   - Reuses the existing `academy-media` bucket and its admin-only storage RLS
--     policies from PROPOSED_SCHEMA_EXTENSIONS.sql (no bucket permissions changed).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. READ-ONLY INSPECTION QUERIES (run first to check live schema & policies)
-- -----------------------------------------------------------------------------
-- Check whether public.matches exists and list its current columns:
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'matches'
ORDER BY ordinal_position;

-- Check existing RLS policies on public.matches, public.profiles, and storage.objects:
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE (schemaname = 'public' AND tablename IN ('matches', 'profiles'))
   OR (schemaname = 'storage' AND tablename = 'objects' AND policyname LIKE 'academy_media%')
ORDER BY schemaname, tablename, policyname;

-- Verify the existing academy-media storage bucket:
SELECT id, name, public
FROM storage.buckets
WHERE id = 'academy-media';


-- -----------------------------------------------------------------------------
-- 2. MINIMAL MATCH IMAGE COLUMNS MIGRATION (public.matches)
--    PROPOSED_SCHEMA_EXTENSIONS.sql defined public.matches without any image
--    column, whereas coaches/programs/achievements use image_url + image_transform.
--    If public.matches does not exist yet in the live database, create it first
--    from PROPOSED_SCHEMA_EXTENSIONS.sql Section 4 (with matches_admin_all RLS).
-- -----------------------------------------------------------------------------
ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS image_url TEXT,
  ADD COLUMN IF NOT EXISTS image_transform JSONB
    DEFAULT '{"fit":"cover","posX":50,"posY":50,"scale":1}'::jsonb;


-- -----------------------------------------------------------------------------
-- 3. OPTIONAL REVIEW CHECK: Admin Self-Name Update on public.profiles
--    The Admin Settings profile tab updates ONLY public.profiles.full_name for
--    the signed-in admin (id = auth.uid() AND role = 'admin').
--    Check Section 1 pg_policies output on public.profiles first; apply this
--    narrowly scoped UPDATE policy only if public.profiles lacks an admin
--    self-update policy.
-- -----------------------------------------------------------------------------
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'profiles'
      AND policyname = 'profiles_admin_update_own_name'
  ) THEN
    CREATE POLICY profiles_admin_update_own_name ON public.profiles
      FOR UPDATE TO authenticated
      USING (id = auth.uid() AND role = 'admin')
      WITH CHECK (id = auth.uid() AND role = 'admin');
  END IF;
END $$;
