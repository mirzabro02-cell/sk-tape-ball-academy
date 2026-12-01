-- =============================================================================
-- SK TAPE BALL ACADEMY — PUBLIC.MATCHES TABLE & RLS MIGRATION (UNEXECUTED)
-- =============================================================================
-- IMPORTANT:
--   - This SQL file has NOT been executed against any database.
--   - Inspection of the project schema (TASK4_v15_DATABASE_DIAGNOSTICS.sql,
--     task4_migration_v15_reviewed_candidate.sql, PROPOSED_SCHEMA_EXTENSIONS.sql)
--     and app services confirms no equivalent match/fixture table exists under
--     another name in the baseline schema.
--   - Creates ONLY public.matches with the exact fields used by AdminMatch,
--     mapMatchRow, and upsertSupabaseMatch, plus public read & admin-only writes.
--   - Does NOT insert sample match rows, touch unrelated tables, or depend on
--     missing helper functions such as public.is_academy_admin().
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. OPTIONAL READ-ONLY CHECK: Verify no equivalent table exists in live DB
-- -----------------------------------------------------------------------------
SELECT table_schema, table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_type = 'BASE TABLE'
  AND table_name ~* '(match|fixture|event|game|tournament|league)'
ORDER BY table_name;


-- -----------------------------------------------------------------------------
-- 2. MINIMAL TABLE CREATION: public.matches
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  match_type TEXT NOT NULL CHECK (
    match_type IN ('Practice Match', 'Inter-Batch Challenge', 'Night Tape Ball Event')
  ),
  academy_team TEXT NOT NULL,
  opponent_team TEXT NOT NULL,
  event_date TEXT NOT NULL,
  location_label TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Upcoming' CHECK (
    status IN ('Upcoming', 'Completed', 'Postponed')
  ),
  academy_score TEXT NOT NULL DEFAULT '',
  opponent_score TEXT NOT NULL DEFAULT '',
  result_summary TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  image_transform JSONB DEFAULT '{"fit":"cover","posX":50,"posY":50,"scale":1}'::jsonb,
  published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ensure optional image & visibility columns exist if table was partially created
ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS image_url TEXT,
  ADD COLUMN IF NOT EXISTS image_transform JSONB
    DEFAULT '{"fit":"cover","posX":50,"posY":50,"scale":1}'::jsonb,
  ADD COLUMN IF NOT EXISTS published BOOLEAN NOT NULL DEFAULT TRUE;


-- -----------------------------------------------------------------------------
-- 3. LEAST-PRIVILEGE GRANTS & ROW LEVEL SECURITY (public read, admin-only write)
-- -----------------------------------------------------------------------------
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.matches FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.matches TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.matches TO authenticated;

DO $$ BEGIN
  -- Public Matches page & visitors: read published matches only
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'matches' AND policyname = 'matches_public_select'
  ) THEN
    CREATE POLICY matches_public_select ON public.matches
      FOR SELECT TO anon, authenticated
      USING (published = TRUE);
  END IF;

  -- Admins: read all matches (including hidden/unpublished records)
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'matches' AND policyname = 'matches_admin_select'
  ) THEN
    CREATE POLICY matches_admin_select ON public.matches
      FOR SELECT TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.profiles p
          WHERE p.id = auth.uid()
            AND p.role = 'admin'
        )
      );
  END IF;

  -- Admins: insert matches
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'matches' AND policyname = 'matches_admin_insert'
  ) THEN
    CREATE POLICY matches_admin_insert ON public.matches
      FOR INSERT TO authenticated
      WITH CHECK (
        EXISTS (
          SELECT 1
          FROM public.profiles p
          WHERE p.id = auth.uid()
            AND p.role = 'admin'
        )
      );
  END IF;

  -- Admins: update matches
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'matches' AND policyname = 'matches_admin_update'
  ) THEN
    CREATE POLICY matches_admin_update ON public.matches
      FOR UPDATE TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.profiles p
          WHERE p.id = auth.uid()
            AND p.role = 'admin'
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1
          FROM public.profiles p
          WHERE p.id = auth.uid()
            AND p.role = 'admin'
        )
      );
  END IF;

  -- Admins: delete matches
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'matches' AND policyname = 'matches_admin_delete'
  ) THEN
    CREATE POLICY matches_admin_delete ON public.matches
      FOR DELETE TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.profiles p
          WHERE p.id = auth.uid()
            AND p.role = 'admin'
        )
      );
  END IF;
END $$;
